/**
 * Drafts of the phone menu. THE ONLY MODULE, with ./test-webhooks.ts and ./test-call.ts (which note test calls), that
 * writes phone_menu_versions. The settings admin account only (the routes check canManagePhoneRouting).
 *
 *   createDraft   a copy of the current version or of an earlier one. One open draft (the database enforces it).
 *   saveDraft     every save is a new revision, and any earlier test no longer counts.
 *   discardDraft  final. Another draft can be started from a discarded one.
 *
 * Only a draft is ever changed. Audit entries hold ids only.
 */
import { randomUUID } from "node:crypto";
import { AuditAction, Prisma } from "@prisma/client";
import { auditData } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { checkMenu, type Issue, type MenuDefinition } from "./definition";
import { NEW_OPTION_ID } from "./editing";
import { currentMenu } from "./store";

export type DraftError = "bad_request" | "not_found" | "draft_open" | "stale" | "invalid" | "unknown_option_id";
export type DraftResult<T = object> = ({ ok: true } & T) | { ok: false; error: DraftError; issues?: Issue[] };
const fail = (error: DraftError, issues?: Issue[]) => ({ ok: false, error, ...(issues ? { issues } : {}) }) as const;
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 64;
const json = (menu: MenuDefinition) => menu as unknown as Prisma.InputJsonValue;
/** A test call that was in progress stops being usable. */
const NO_TEST = { testId: null, testRevision: null, testExpiresAt: null, testCallSid: null } as const;

const record = (actorId: string, action: AuditAction, versionId: string, details: string, changes: Record<string, string | number | string[]>) =>
  auditData({ actorType: "board", actorPatientId: actorId, action, resourceType: "PhoneMenuVersion", resourceId: versionId, details, changes: { versionId, ...changes } });

export async function createDraft(actorId: string, fromId: unknown, now = new Date()): Promise<DraftResult<{ versionId: string }>> {
  if (!id(fromId)) return fail("bad_request");
  const source = await prisma.phoneMenuVersion.findFirst({ where: { id: fromId, status: { in: ["approved", "rejected", "discarded"] } }, select: { definition: true } });
  if (!source) return fail("not_found");
  const checked = checkMenu(source.definition, "draft");
  if (!checked.ok) return fail("invalid", checked.issues);
  if (await prisma.phoneMenuVersion.findFirst({ where: { status: { in: ["draft", "submitted"] } }, select: { id: true } })) return fail("draft_open");
  const versionId = randomUUID();
  try {
    await prisma.$transaction([
      prisma.phoneMenuVersion.create({ data: { id: versionId, definition: json(checked.menu), createdById: actorId, createdAt: now, editedById: actorId, editedAt: now } }),
      prisma.auditLog.create({ data: record(actorId, AuditAction.PHONE_MENU_DRAFT_CREATED, versionId, "Phone menu draft started", { fromId }) }),
    ]);
  } catch (e) {
    // two at once: the database allows one open draft
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return fail("draft_open");
    throw e;
  }
  return { ok: true, versionId };
}

export async function saveDraft(actorId: string, input: unknown, now = new Date()): Promise<DraftResult<{ revision: number }>> {
  const { versionId, revision, definition } = (input ?? {}) as Record<string, unknown>;
  if (!id(versionId) || !Number.isInteger(revision)) return fail("bad_request");
  const checked = checkMenu(definition, "draft");
  if (!checked.ok) return fail("invalid", checked.issues);
  const row = await prisma.phoneMenuVersion.findFirst({ where: { id: versionId, status: "draft" }, select: { definition: true } });
  if (!row) return fail("not_found");
  // an id decides who answers (./lines.ts): only ids already here, or the builder's new ones
  const stored = checkMenu(row.definition, "draft"), current = await currentMenu();
  const known = new Set([...(stored.ok ? stored.menu.options : []), ...(current?.menu?.options ?? [])].map((o) => o.id));
  if (!checked.menu.options.every((o) => known.has(o.id) || NEW_OPTION_ID.test(o.id))) return fail("unknown_option_id");

  const next = (revision as number) + 1;
  const saved = await prisma.$transaction(async (tx) => {
    const done = await tx.phoneMenuVersion.updateMany({
      where: { id: versionId, status: "draft", revision: revision as number },
      data: { definition: json(checked.menu), revision: next, editedById: actorId, editedAt: now, ...NO_TEST, testedRevision: null, testedById: null, testedAt: null },
    });
    if (done.count !== 1) return false;
    await tx.auditLog.create({ data: record(actorId, AuditAction.PHONE_MENU_DRAFT_SAVED, versionId, "Phone menu draft saved", { revision: next, optionIds: checked.menu.options.map((o) => o.id) }) });
    return true;
  });
  return saved ? { ok: true, revision: next } : fail("stale");
}

export async function discardDraft(actorId: string, versionId: unknown, now = new Date()): Promise<DraftResult> {
  if (!id(versionId)) return fail("bad_request");
  const done = await prisma.$transaction(async (tx) => {
    const r = await tx.phoneMenuVersion.updateMany({ where: { id: versionId, status: "draft" }, data: { status: "discarded", discardedById: actorId, discardedAt: now, ...NO_TEST } });
    if (r.count !== 1) return false;
    await tx.auditLog.create({ data: record(actorId, AuditAction.PHONE_MENU_DRAFT_DISCARDED, versionId, "Phone menu draft discarded", {}) });
    return true;
  });
  return done ? { ok: true } : fail("not_found");
}
