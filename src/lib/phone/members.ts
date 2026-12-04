/**
 * A board member's OWN phone line settings: languages, the "available for calls" switch, hours, which of their verified
 * numbers to ring. Each person changes only their own (the actor id is the record changed; nothing takes another's id).
 * Numbers are added and verified by admin@ (./service.ts) and leave the server masked.
 *
 * Also here: what happens to all of it when a record's organization email changes, and when two records are merged.
 */
import { AuditAction, Prisma } from "@prisma/client";
import { PLEDGE_VERSION } from "@/content/legal/pledge";
import { auditData, type ActorType } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { emailDomain } from "@/lib/site";
import { hoepNumber } from "@/lib/twilio/config";
import { maskNumber } from "@/lib/twilio/mode";
import { checkHours, type Routing } from "./definitions";
import { NO_SETTINGS, orgEmailChanged, ringGaps, ringNumber, type Gap, type MemberFacts, type MemberSettings } from "./eligibility";
import { releaseCallbacksOf } from "./callback-release";
import { notifyEligibilityCleared } from "./notify";
import { boardPeople, readRouting, unverifyNumbersOf } from "./store";

type Db = Prisma.TransactionClient | typeof prisma;
type Row = { speaksEn: boolean; speaksEs: boolean; available: boolean; hours: Prisma.JsonValue | null; ringNumberId: string | null };

/** The stored row, trusting nothing: unreadable hours must not turn into "any time", so the person counts as off. */
export function readSettings(row: Row | null): MemberSettings {
  if (!row) return NO_SETTINGS;
  const hours = checkHours(row.hours ?? null);
  return {
    speaksEn: row.speaksEn, speaksEs: row.speaksEs, available: hours.ok && row.available,
    hours: hours.ok ? hours.hours : null, ringNumberId: row.ringNumberId,
  };
}

/** One person's settings and what the line may know about them, read fresh. */
export async function memberFacts(userId: string, db: Db = prisma) {
  const [row, pledge, routing, people] = await Promise.all([
    db.phoneMember.findUnique({ where: { patientId: userId } }),
    db.confidentialityPledge.findFirst({ where: { patientId: userId, version: PLEDGE_VERSION, voidedAt: null }, orderBy: { signedAt: "desc" }, select: { signedAt: true } }),
    readRouting(db),
    boardPeople(db),
  ]);
  const settings = readSettings(row);
  const facts: MemberFacts = {
    speaksEn: settings.speaksEn, speaksEs: settings.speaksEs, available: settings.available, hours: settings.hours,
    onBoard: people.some((p) => p.id === userId),
    pledged: !!pledge,
    hasNumber: !!ringNumber(routing, userId, settings.ringNumberId, hoepNumber()),
  };
  return { settings, facts, signedAt: pledge?.signedAt ?? null, routing };
}

/** What the line needs of one person: the facts, and which of their numbers they chose to be rung on. */
export interface Member { facts: MemberFacts; ringNumberId: string | null }

/**
 * memberFacts for several people at once, in two queries however many (a call must not wait between legs). `routing` and
 * `boardIds` are what the caller has already read.
 */
export async function memberFactsMany(ids: readonly string[], routing: Routing, boardIds: ReadonlySet<string>, db: Db = prisma): Promise<Map<string, Member>> {
  const wanted = Array.from(new Set(ids));
  const out = new Map<string, Member>();
  if (!wanted.length) return out;
  const [rows, pledges] = await Promise.all([
    db.phoneMember.findMany({ where: { patientId: { in: wanted } } }),
    db.confidentialityPledge.findMany({ where: { patientId: { in: wanted }, version: PLEDGE_VERSION, voidedAt: null }, select: { patientId: true } }),
  ]);
  const hoep = hoepNumber();
  for (const id of wanted) {
    const settings = readSettings(rows.find((r) => r.patientId === id) ?? null);
    out.set(id, {
      ringNumberId: settings.ringNumberId,
      facts: {
        speaksEn: settings.speaksEn, speaksEs: settings.speaksEs, available: settings.available, hours: settings.hours,
        onBoard: boardIds.has(id), pledged: pledges.some((p) => p.patientId === id), hasNumber: !!ringNumber(routing, id, settings.ringNumberId, hoep),
      },
    });
  }
  return out;
}

/** What the "My phone" page is given about the signed-in person. Numbers leave the server MASKED. */
export interface MyPhoneView {
  settings: MemberSettings;
  numbers: { id: string; masked: string; verified: boolean }[];
  pledge: { version: string; signedAt: string | null };
  /** Why the line would not ring them right now. Empty = it would. */
  gaps: Gap[];
}

export async function myPhoneView(userId: string, now = new Date()): Promise<MyPhoneView> {
  const { settings, facts, signedAt, routing } = await memberFacts(userId);
  return {
    settings,
    numbers: routing.numbers.filter((n) => n.ownerId === userId).map((n) => ({ id: n.id, masked: maskNumber(n.number), verified: !!n.verifiedAt })),
    pledge: { version: PLEDGE_VERSION, signedAt: signedAt?.toISOString() ?? null },
    gaps: ringGaps(facts, now),
  };
}

export type SettingsError = "bad_input" | "bad_hours" | "unknown_number" | "not_verified" | "not_board";

/** The page sends every setting each time; anything missing or of the wrong type is refused, never defaulted. */
export function checkSettings(input: unknown): { ok: true; settings: MemberSettings } | { ok: false; error: "bad_input" | "bad_hours" } {
  const b = (input ?? {}) as Record<string, unknown>;
  const { speaksEn, speaksEs, available, ringNumberId } = b;
  if (typeof speaksEn !== "boolean" || typeof speaksEs !== "boolean" || typeof available !== "boolean") return { ok: false, error: "bad_input" };
  if (ringNumberId !== null && (typeof ringNumberId !== "string" || !ringNumberId || ringNumberId.length > 64)) return { ok: false, error: "bad_input" };
  if (!("hours" in b)) return { ok: false, error: "bad_hours" }; // only an explicit null means "any time"
  const hours = checkHours(b.hours);
  if (!hours.ok) return { ok: false, error: "bad_hours" };
  return { ok: true, settings: { speaksEn, speaksEs, available, hours: hours.hours, ringNumberId: ringNumberId as string | null } };
}

/** One lock per person, so two saves (or a save and an org email change) can't interleave. */
export const lockPerson = (tx: Prisma.TransactionClient, userId: string) => tx.$queryRaw`SELECT id FROM patients WHERE id = ${userId} FOR UPDATE`;

export async function saveMySettings(userId: string, input: unknown): Promise<{ ok: true } | { ok: false; error: SettingsError }> {
  const checked = checkSettings(input);
  if (!checked.ok) return checked;
  const next = checked.settings;
  return prisma.$transaction(async (tx) => {
    await lockPerson(tx, userId);
    if (!(await boardPeople(tx)).some((p) => p.id === userId)) return { ok: false as const, error: "not_board" as const };
    if (next.ringNumberId !== null) {
      // someone else's number does not exist
      const mine = (await readRouting(tx)).numbers.find((n) => n.id === next.ringNumberId && n.ownerId === userId);
      if (!mine) return { ok: false as const, error: "unknown_number" as const };
      if (!mine.verifiedAt) return { ok: false as const, error: "not_verified" as const };
    }
    const row = await tx.phoneMember.findUnique({ where: { patientId: userId } });
    const before = readSettings(row);
    const fields = (Object.keys(next) as (keyof MemberSettings)[]).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(next[k]));
    if (row && fields.length === 0) return { ok: true as const };
    const data = { ...next, hours: next.hours ?? Prisma.DbNull };
    await tx.phoneMember.upsert({ where: { patientId: userId }, create: { patientId: userId, ...data }, update: data });
    await tx.auditLog.create({
      data: auditData({
        actorType: "board", actorPatientId: userId, action: AuditAction.PHONE_MEMBER_CHANGED, resourceType: "PhoneMember", resourceId: userId,
        details: "Own phone settings", changes: { fields, available: next.available },
      }),
    });
    return { ok: true as const };
  });
}

// ── when the record changes hands or two become one ───────────────────────────────────────────────────────────

/**
 * EVERY code path that changes a person's email calls this, in the same transaction (check:phone-members looks). If an
 * organization email changed: the pledge is voided (kept), the phone settings are deleted and the person's numbers must
 * be verified again. True = something was cleared; the caller then calls announceCleared() after the commit.
 */
export async function onOrgEmailChange(
  tx: Prisma.TransactionClient,
  i: { patientId: string; before: string | null; after: string | null; actor: { type: ActorType; id: string | null } },
  now = new Date(),
): Promise<boolean> {
  if (!orgEmailChanged(i.before, i.after, emailDomain())) return false;
  await lockPerson(tx, i.patientId);
  await releaseCallbacksOf(tx, i.patientId, "eligibility_cleared"); // the pledge is voided below: callbacks go back to the officers
  const pledges = await tx.confidentialityPledge.updateMany({ where: { patientId: i.patientId, voidedAt: null }, data: { voidedAt: now, voidReason: "ORG_EMAIL_CHANGED" } });
  const settings = await tx.phoneMember.deleteMany({ where: { patientId: i.patientId } });
  const numbers = await unverifyNumbersOf(tx, i.patientId);
  if (!pledges.count && !settings.count && !numbers) return false;
  await tx.auditLog.create({
    data: auditData({
      actorType: i.actor.type, actorPatientId: i.actor.id, action: AuditAction.PHONE_ELIGIBILITY_CLEARED, resourceType: "PhoneMember", resourceId: i.patientId,
      details: "Phone eligibility cleared: org email changed", changes: { patientId: i.patientId, pledgesVoided: pledges.count, settingsRemoved: settings.count, numbersUnverified: numbers },
    }),
  });
  return true;
}

/** Left the board, or the record is being deleted: note when. The daily job deletes them 7 years later (lib/retention.ts). */
export const markPledgesLeft = (db: Db, patientId: string, now = new Date()) =>
  db.confidentialityPledge.updateMany({ where: { patientId, leftAt: null }, data: { leftAt: now } });

/** Back on the board: a pledge that still counts is no longer "left". A voided one keeps its date. */
export const markPledgesReturned = (db: Db, patientId: string) =>
  db.confidentialityPledge.updateMany({ where: { patientId, voidedAt: null }, data: { leftAt: null } });

/** Tell the officers. Never throws. */
export const announceCleared = (patientId: string): Promise<boolean> => notifyEligibilityCleared(patientId);

/**
 * A merge folded one person into another: their pledges and settings follow (lib/identity/merge.ts; duty numbers move
 * with ./store.ts repointDutyOwner). Where both have settings, the survivor's stay.
 */
export async function repointPhoneMember(tx: Prisma.TransactionClient, fromId: string, toId: string): Promise<{ settings: number; pledges: number }> {
  const pledges = await tx.confidentialityPledge.updateMany({ where: { patientId: fromId }, data: { patientId: toId } });
  if (await tx.phoneMember.findUnique({ where: { patientId: toId }, select: { patientId: true } })) {
    await tx.phoneMember.deleteMany({ where: { patientId: fromId } });
    return { settings: 0, pledges: pledges.count };
  }
  const moved = await tx.phoneMember.updateMany({ where: { patientId: fromId }, data: { patientId: toId } });
  return { settings: moved.count, pledges: pledges.count };
}
