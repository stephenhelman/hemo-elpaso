/**
 * Personal links issued before a given moment that still work: adult-confirmation links (/confirm/<token>) and
 * change-of-email links (/portal/confirm-email/<token>). Written for the 2026-11 fix that stopped these addresses
 * reaching web analytics; scripts/expire-old-links.ts is the command line for it. IDs and dates only, never a name,
 * an email, a token or a hash.
 */
import type { PrismaClient } from "@prisma/client";
import { CONFIRM_TOKEN_DAYS } from "./households/constants";

const DAY = 24 * 60 * 60 * 1000;

export type OldLink = {
  kind: "confirm" | "confirm-email";
  /** household_members.id for "confirm", email_change_requests.id for "confirm-email". */
  id: string;
  patientId: string;
  issuedAt: Date;
  expiresAt: Date;
};

/** A confirm link stores no issue date: it is always issued to expire CONFIRM_TOKEN_DAYS later. */
const confirmExpiryCutoff = (before: Date) => new Date(before.getTime() + CONFIRM_TOKEN_DAYS * DAY);

export async function listOldLinks(db: PrismaClient, before: Date, now = new Date()): Promise<OldLink[]> {
  const members = await db.householdMember.findMany({
    where: { status: "pending", confirmTokenHash: { not: null }, confirmTokenExpiresAt: { gt: now, lt: confirmExpiryCutoff(before) } },
    select: { id: true, patientId: true, confirmTokenExpiresAt: true },
    orderBy: { confirmTokenExpiresAt: "asc" },
  });
  const requests = await db.emailChangeRequest.findMany({
    where: { usedAt: null, expiresAt: { gt: now }, createdAt: { lt: before } },
    select: { id: true, patientId: true, createdAt: true, expiresAt: true },
    orderBy: { createdAt: "asc" },
  });
  return [
    ...members.map((m) => ({
      kind: "confirm" as const, id: m.id, patientId: m.patientId,
      issuedAt: new Date(m.confirmTokenExpiresAt!.getTime() - CONFIRM_TOKEN_DAYS * DAY), expiresAt: m.confirmTokenExpiresAt!,
    })),
    ...requests.map((r) => ({ kind: "confirm-email" as const, id: r.id, patientId: r.patientId, issuedAt: r.createdAt, expiresAt: r.expiresAt })),
  ];
}

/**
 * Stops the listed links from working. Each update repeats the conditions, so a link re-sent between listing and
 * expiring is left alone.
 *
 *  - confirm: only the token hash is cleared. `confirmTokenExpiresAt` is deliberately KEPT: the daily job deletes a
 *    pending adult's details once that date passes, so moving it earlier would delete their data. The person stays
 *    pending until the original date, and the board can send a new link ("resend") before then.
 *  - confirm-email: the request is expired (the daily job removes it later). The person can ask again.
 */
export async function expireOldLinks(db: PrismaClient, links: OldLink[], before: Date, now = new Date()) {
  const ids = (kind: OldLink["kind"]) => links.filter((l) => l.kind === kind).map((l) => l.id);
  const [confirm, email] = await db.$transaction([
    db.householdMember.updateMany({
      where: { id: { in: ids("confirm") }, status: "pending", confirmTokenHash: { not: null }, confirmTokenExpiresAt: { lt: confirmExpiryCutoff(before) } },
      data: { confirmTokenHash: null },
    }),
    db.emailChangeRequest.updateMany({
      where: { id: { in: ids("confirm-email") }, usedAt: null, createdAt: { lt: before } },
      data: { expiresAt: now },
    }),
  ]);
  return { confirm: confirm.count, confirmEmail: email.count };
}

/** A full date and time with its zone, not in the future. Null for anything else. */
export function parseBefore(raw: string | undefined, now = new Date()): Date | null {
  if (!raw || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(raw)) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) || d.getTime() > now.getTime() ? null : d;
}

export const describeLink = (l: OldLink) =>
  `${l.kind.padEnd(13)}  ${l.kind === "confirm" ? "member " : "request"} ${l.id}  household ${l.patientId}  issued ${l.issuedAt.toISOString()}  expires ${l.expiresAt.toISOString()}`;
