/**
 * Submitting a draft, the President's decision, and rolling back. THE ONLY MODULE, with ./drafts.ts, ./test-call.ts and
 * ./test-webhooks.ts, that writes phone_menu_versions.
 *
 *   submitDraft     the settings admin account: a complete draft that a test call heard at this revision, that is not
 *                   the current menu, and whose ring lines all have someone who could answer. Emails the President.
 *   withdrawDraft   back to a draft. The revision cannot change while submitted, so "tested" still holds.
 *   approveDraft    the President, and before launch also the Vice President (./rules.ts mayDecide, ./launch.ts): the
 *                   version, the revision and the current menu are what they were shown, and the ring lines are checked
 *                   again. Emails all four officers. An approval under the exception is marked.
 *   rejectDraft     the same people and checks. Final. The reason is kept on the row for the settings account.
 *   rollBack        the President or Vice President, no approval: a NEW approved row holding the earlier menu.
 *
 * Approving or rolling back changes nothing callers hear: the live line reads none of this until phase 4. Audit entries
 * and notices hold ids, version numbers and names only, never typed words or the reason for rejecting.
 */
import { AuditAction, Prisma } from "@prisma/client";
import { auditData } from "@/lib/audit";
import { inBackground } from "@/lib/background";
import { prisma } from "@/lib/db";
import { hoepNumber } from "@/lib/twilio/config";
import { parseRouting } from "../definitions";
import type { Actor } from "../service";
import { checkMenu, type Issue, type MenuDefinition, type MenuLang } from "./definition";
import { diffMenus } from "./diff";
import { lockCurrent, menuLaunched, VP_PRE_LAUNCH, type Launched } from "./launch";
import { lineSettings } from "./lines";
import { notifyMenuDecision, notifyMenuRolledBack, notifyMenuSubmitted } from "./notify";
import { ownerFacts } from "./owners";
import { mayDecide, previousOf, underException, type Decider, type Lineage } from "./rules";
import { currentMenu, readLineSources } from "./store";
import { lineGaps, type TargetGap } from "./targets";

type Db = Prisma.TransactionClient | typeof prisma;

export type ApprovalError =
  | "bad_request" | "not_found" | "stale" | "invalid" | "not_tested" | "same_as_current" | "targets" | "damaged"
  | "revision_changed" | "current_changed" | "not_submitted" | "no_previous" | "reason_too_long"
  | "not_president" | "stands_behind_admin" | "own_draft";
/** What stops a ring line from being answered: one entry per option and language that has a gap. */
export interface TargetFailure { optionId: string; label: { en: string; es: string }; language: MenuLang; gaps: TargetGap[] }
export type ApprovalResult<T = object> = ({ ok: true } & T) | { ok: false; error: ApprovalError; issues?: Issue[]; targets?: TargetFailure[] };
const fail = (error: ApprovalError, more: { issues?: Issue[]; targets?: TargetFailure[] } = {}) => ({ ok: false, error, ...more }) as const;
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 64;
const json = (menu: MenuDefinition) => menu as unknown as Prisma.InputJsonValue;
export const MAX_REASON = 300;

const record = (actorId: string, action: AuditAction, versionId: string, details: string, changes: Record<string, string | number>) =>
  auditData({ actorType: "board", actorPatientId: actorId, action, resourceType: "PhoneMenuVersion", resourceId: versionId, details, changes: { versionId, ...changes } });

/**
 * Every ring option of a menu, in both languages, checked as the new menu would be answered: the line's EFFECTIVE duty
 * number (its own setting, or today's menu's for lines that follow it) is listed, verified, not HOEP's, owned by
 * someone on the board with the current pledge signed, who speaks that side's language. Availability and personal hours
 * are call-time checks and are not part of this.
 */
export async function ringTargets(menu: MenuDefinition, db: Db = prisma): Promise<TargetFailure[]> {
  const sources = await readLineSources(db);
  const routing = parseRouting(sources.routing);
  const { ownerOf } = await ownerFacts(routing.numbers.map((n) => n.ownerId), db);
  const hoep = hoepNumber();
  const out: TargetFailure[] = [];
  for (const option of menu.options) {
    if (option.type !== "ring") continue;
    for (const language of ["en", "es"] as const) {
      const gaps = lineGaps(lineSettings(sources, option.id, language), routing, ownerOf, language, hoep);
      if (gaps.length) out.push({ optionId: option.id, label: { en: option.en.label, es: option.es.label }, language, gaps });
    }
  }
  return out;
}

/** Body: { versionId, revision }. */
export async function submitDraft(actor: Actor, body: unknown, now = new Date()): Promise<ApprovalResult> {
  const { versionId, revision } = (body ?? {}) as Record<string, unknown>;
  if (!id(versionId) || !Number.isInteger(revision)) return fail("bad_request");
  const row = await prisma.phoneMenuVersion.findFirst({ where: { id: versionId, status: "draft" }, select: { number: true, revision: true, definition: true, testedRevision: true } });
  if (!row) return fail("not_found");
  if (row.revision !== revision) return fail("stale");
  const checked = checkMenu(row.definition, "complete");
  if (!checked.ok) return fail("invalid", { issues: checked.issues });
  if (row.testedRevision !== row.revision) return fail("not_tested");
  const current = await currentMenu();
  if (current?.menu && diffMenus(current.menu, checked.menu).same) return fail("same_as_current");
  const targets = await ringTargets(checked.menu);
  if (targets.length) return fail("targets", { targets });

  let saved = false;
  try {
    saved = await prisma.$transaction(async (tx) => {
      // the revision in the condition: a save that slipped in since the read makes this change nothing
      const done = await tx.phoneMenuVersion.updateMany({
        where: { id: versionId, status: "draft", revision: row.revision, testedRevision: row.revision },
        data: { status: "submitted", submittedById: actor.id, submittedAt: now },
      });
      if (done.count !== 1) return false;
      await tx.auditLog.create({ data: record(actor.id, AuditAction.PHONE_MENU_SUBMITTED, versionId, "Phone menu submitted", { revision: row.revision }) });
      return true;
    });
  } catch (e) {
    // the database refuses a submit that was not tested at this revision
    if (e instanceof Prisma.PrismaClientKnownRequestError || e instanceof Prisma.PrismaClientUnknownRequestError) return fail("not_tested");
    throw e;
  }
  if (!saved) return fail("stale");
  inBackground("phone-menu-submit-notice", () => notifyMenuSubmitted({ actorName: actor.name, number: row.number }));
  return { ok: true };
}

/** Body: { versionId }. The draft is editable again; its revision, and so its test, are as they were. */
export async function withdrawDraft(actor: Actor, body: unknown): Promise<ApprovalResult> {
  const { versionId } = (body ?? {}) as Record<string, unknown>;
  if (!id(versionId)) return fail("bad_request");
  const done = await prisma.$transaction(async (tx) => {
    const r = await tx.phoneMenuVersion.updateMany({ where: { id: versionId, status: "submitted" }, data: { status: "draft", submittedById: null, submittedAt: null } });
    if (r.count !== 1) return false;
    await tx.auditLog.create({ data: record(actor.id, AuditAction.PHONE_MENU_WITHDRAWN, versionId, "Phone menu withdrawn", {}) });
    return true;
  });
  return done ? { ok: true } : fail("not_found");
}

/** Whoever is deciding: who they are, and their name for the notice. */
export type DecidingActor = Decider & Actor;

/** Body: { versionId, revision, currentId }: what they were shown. */
export async function approveDraft(actor: DecidingActor, body: unknown, now = new Date(), launched: Launched = menuLaunched): Promise<ApprovalResult<{ number: number }>> {
  const { versionId, revision, currentId } = (body ?? {}) as Record<string, unknown>;
  if (!id(versionId) || !Number.isInteger(revision) || !id(currentId)) return fail("bad_request");
  let preLaunchVp = false;
  const r = await prisma.$transaction(async (tx): Promise<ApprovalResult<{ number: number }>> => {
    await lockCurrent(tx);
    const row = await tx.phoneMenuVersion.findFirst({ where: { id: versionId, status: "submitted" }, select: { number: true, revision: true, definition: true, createdById: true, editedById: true, submittedById: true, status: true } });
    if (!row) return fail("not_found");
    const preLaunch = !(await launched(tx));
    const may = mayDecide(actor, row, { preLaunch });
    if (may !== "ok") return fail(may);
    preLaunchVp = underException(actor, preLaunch);
    if (row.revision !== revision) return fail("revision_changed");
    const current = await currentMenu(tx);
    if (!current || current.id !== currentId) return fail("current_changed");
    const checked = checkMenu(row.definition, "complete");
    if (!checked.ok) return fail("invalid", { issues: checked.issues });
    const targets = await ringTargets(checked.menu, tx);
    if (targets.length) return fail("targets", { targets });
    // approvedAt must come after the current version's, or this one would not be the newest
    const at = now > current.approvedAt ? now : new Date(current.approvedAt.getTime() + 1);
    const done = await tx.phoneMenuVersion.updateMany({
      where: { id: versionId, status: "submitted", revision: row.revision },
      data: { status: "approved", approvedById: actor.id, approvedAt: at, replacedId: current.id },
    });
    if (done.count !== 1) return fail("revision_changed");
    const details = preLaunchVp ? "Phone menu approved by the Vice President before launch" : "Phone menu approved";
    await tx.auditLog.create({ data: record(actor.id, AuditAction.PHONE_MENU_APPROVED, versionId, details, { revision: row.revision, replacedId: current.id, ...(preLaunchVp ? { exception: VP_PRE_LAUNCH } : {}) }) });
    return { ok: true, number: row.number };
  }, { timeout: 15_000 });
  if (r.ok) inBackground("phone-menu-approve-notice", () => notifyMenuDecision({ kind: "approved", actorName: actor.name, number: r.number, preLaunchVp }));
  return r;
}

/** Body: { versionId, revision, reason? }. */
export async function rejectDraft(actor: DecidingActor, body: unknown, now = new Date(), launched: Launched = menuLaunched): Promise<ApprovalResult<{ number: number }>> {
  const { versionId, revision, reason } = (body ?? {}) as Record<string, unknown>;
  if (!id(versionId) || !Number.isInteger(revision) || (reason !== undefined && reason !== null && typeof reason !== "string")) return fail("bad_request");
  const why = typeof reason === "string" ? reason.normalize("NFC").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim() : "";
  if (why.length > MAX_REASON) return fail("reason_too_long");
  const r = await prisma.$transaction(async (tx): Promise<ApprovalResult<{ number: number }>> => {
    await lockCurrent(tx);
    const row = await tx.phoneMenuVersion.findFirst({ where: { id: versionId, status: "submitted" }, select: { number: true, revision: true, createdById: true, editedById: true, submittedById: true, status: true } });
    if (!row) return fail("not_found");
    const may = mayDecide(actor, row, { preLaunch: !(await launched(tx)) });
    if (may !== "ok") return fail(may);
    if (row.revision !== revision) return fail("revision_changed");
    const done = await tx.phoneMenuVersion.updateMany({
      where: { id: versionId, status: "submitted", revision: row.revision },
      data: { status: "rejected", rejectedById: actor.id, rejectedAt: now, rejectedReason: why || null },
    });
    if (done.count !== 1) return fail("revision_changed");
    await tx.auditLog.create({ data: record(actor.id, AuditAction.PHONE_MENU_REJECTED, versionId, "Phone menu rejected", { revision: row.revision }) });
    return { ok: true, number: row.number };
  }, { timeout: 15_000 });
  if (r.ok) inBackground("phone-menu-reject-notice", () => notifyMenuDecision({ kind: "rejected", actorName: actor.name, number: r.number }));
  return r;
}

const lineage = async (db: Db): Promise<Map<string, Lineage>> =>
  new Map((await db.phoneMenuVersion.findMany({ where: { status: "approved" }, select: { id: true, origin: true, replacedId: true, restoredFromId: true } })).map((r) => [r.id, r]));

/** The version a rollback from `currentId` would restore, with its number; null if there is none. */
export async function rollbackTarget(currentId: string, db: Db = prisma): Promise<{ id: string; number: number } | null> {
  const to = previousOf(await lineage(db), currentId);
  if (!to) return null;
  const row = await db.phoneMenuVersion.findFirst({ where: { id: to, status: "approved" }, select: { id: true, number: true } });
  return row;
}

/** Body: { currentId }: the version the person was looking at. Nobody approves a rollback. */
export async function rollBack(actor: Actor, body: unknown, now = new Date()): Promise<ApprovalResult<{ number: number; restored: number }>> {
  const { currentId } = (body ?? {}) as Record<string, unknown>;
  if (!id(currentId)) return fail("bad_request");
  const r = await prisma.$transaction(async (tx): Promise<ApprovalResult<{ number: number; restored: number; replaced: number }>> => {
    await lockCurrent(tx);
    const current = await currentMenu(tx);
    if (!current || current.id !== currentId) return fail("current_changed");
    const to = await rollbackTarget(current.id, tx);
    if (!to) return fail("no_previous");
    const source = await tx.phoneMenuVersion.findFirst({ where: { id: to.id }, select: { definition: true } });
    const checked = checkMenu(source?.definition, "complete");
    if (!checked.ok) return fail("damaged");
    const at = now > current.approvedAt ? now : new Date(current.approvedAt.getTime() + 1);
    const created = await tx.phoneMenuVersion.create({
      data: {
        status: "approved", origin: "rollback", definition: json(checked.menu),
        createdById: actor.id, createdAt: at, editedById: actor.id, editedAt: at,
        approvedById: actor.id, approvedAt: at, replacedId: current.id, restoredFromId: to.id,
      },
      select: { id: true, number: true },
    });
    await tx.auditLog.create({ data: record(actor.id, AuditAction.PHONE_MENU_ROLLED_BACK, created.id, "Phone menu rolled back", { restoredFromId: to.id, replacedId: current.id }) });
    return { ok: true, number: created.number, restored: to.number, replaced: current.number };
  }, { timeout: 15_000 });
  if (r.ok) inBackground("phone-menu-rollback-notice", () => notifyMenuRolledBack({ actorName: actor.name, number: r.number, restored: r.restored, replaced: r.replaced }));
  return r.ok ? { ok: true, number: r.number, restored: r.restored } : r;
}
