/**
 * Callbacks, the board side: the President or Vice President (canListenVoicemail; the routes check it) hands a voicemail's
 * return call to an eligible board member, takes it back, and sees how the attempts went. The assignee's own list is
 * callbackList below (separate types: no caller, no number, no recording). Dialing is lib/dialer/callback.ts.
 *
 * Handing one out needs both switches on ("Board calls from the website" and "Phone line"); the notice email follows the
 * first. Taking one back always works. Existing assignments stay while a switch is off.
 *
 * Everything here is ids, codes and times. The number is only ever asked "can it be dialed?" (callableNumber): it is never
 * read into a result, a log, an audit row or an email.
 */
import { AuditAction } from "@prisma/client";
import { auditData } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { sendLoggedEmail } from "@/lib/email/send";
import { isOrgEmail } from "@/lib/identity/rules";
import { emailDomain, siteUrl } from "@/lib/site";
import { callableVoicemail, callbackAttempts } from "@/lib/dialer/callback";
import { callbackGaps, callbackState, triesLeft, type CallbackState } from "./callback-rules";
import { lockPerson, memberFacts, memberFactsMany } from "./members";
import { boardPeople, readRouting } from "./store";
import { phoneDialerOn, phoneSystemOn } from "./system";
import { voicemailLabels } from "./voicemail-labels";
import type { Label } from "./voicemail-label";

const errorName = (e: unknown) => (e instanceof Error ? e.name : "unknown");
const CLEAR = { callbackAssigneeId: null, callbackAssignedById: null, callbackAssignedAt: null, callbackNoticeSentAt: null, callbackDoneAt: null, callbackDoneOutcome: null } as const;

// ── the switches ──────────────────────────────────────────────────────────────────────────────────────────────
export type CallbacksOff = "dialer_off" | "line_off";

/** Why no callback can be handed out right now, or null. An unreadable switch counts as off. */
export async function callbacksOff(): Promise<CallbacksOff | null> {
  const [dialer, line] = await Promise.all([phoneDialerOn(), phoneSystemOn()]);
  return !dialer ? "dialer_off" : !line ? "line_off" : null;
}

// ── who may be asked ──────────────────────────────────────────────────────────────────────────────────────────
export interface AssigneeOption { id: string; name: string; speaksEn: boolean; speaksEs: boolean }

/** Board members with the current pledge and at least one language; nobody while a switch is off. The page narrows them by the voicemail's language (callbackGaps). */
export async function assigneeOptions(): Promise<AssigneeOption[]> {
  if (await callbacksOff()) return [];
  const [people, routing] = await Promise.all([boardPeople(), readRouting()]);
  const facts = await memberFactsMany(people.map((p) => p.id), routing, new Set(people.map((p) => p.id)));
  return people
    .map((p) => ({ p, f: facts.get(p.id)?.facts }))
    .filter(({ f }) => !!f && f.onBoard && f.pledged && (f.speaksEn || f.speaksEs))
    .map(({ p, f }) => ({ id: p.id, name: p.name, speaksEn: f!.speaksEn, speaksEs: f!.speaksEs }));
}

// ── assigning ─────────────────────────────────────────────────────────────────────────────────────────────────
export type AssignError = "bad_request" | "not_found" | "no_number" | "not_callable" | "not_eligible" | CallbacksOff;
export type AssignResult = { ok: true } | { ok: false; error: AssignError };

/**
 * Hand a voicemail's callback to a board member (or to another). Refused unless the switches are on, the message is there, its number can be
 * dialed from the website (a hidden or foreign number stays with the President and Vice President: "Show number"), and the
 * person is eligible right now. A new assignment starts the three tries again.
 */
export async function assignCallback(voicemailId: string, assigneeId: unknown, actorId: string, now = new Date()): Promise<AssignResult> {
  if (typeof assigneeId !== "string" || !assigneeId || assigneeId.length > 64) return { ok: false, error: "bad_request" };
  const off = await callbacksOff();
  if (off) return { ok: false, error: off };
  const result = await prisma.$transaction(async (tx): Promise<AssignResult> => {
    await lockPerson(tx, assigneeId);
    await tx.$queryRaw`SELECT id FROM phone_voicemails WHERE id = ${voicemailId} FOR UPDATE`;
    const row = await tx.phoneVoicemail.findUnique({ where: { id: voicemailId }, select: { status: true, language: true, callbackAssigneeId: true } });
    if (!row || row.status !== "ready") return { ok: false, error: "not_found" };
    const callable = await callableVoicemail(tx, voicemailId);
    if (callable !== "ok") return { ok: false, error: callable };
    const [people, routing] = await Promise.all([boardPeople(tx), readRouting(tx)]);
    const member = (await memberFactsMany([assigneeId], routing, new Set(people.map((p) => p.id)), tx)).get(assigneeId);
    if (!member || callbackGaps(member.facts, row.language).length > 0) return { ok: false, error: "not_eligible" };
    await tx.phoneVoicemail.update({
      where: { id: voicemailId },
      data: { callbackAssigneeId: assigneeId, callbackAssignedById: actorId, callbackAssignedAt: now, callbackNoticeSentAt: null, callbackDoneAt: null, callbackDoneOutcome: null },
    });
    await tx.auditLog.create({
      data: auditData({
        actorType: "board", actorPatientId: actorId, action: AuditAction.VOICEMAIL_CALLBACK_ASSIGNED, resourceType: "PhoneVoicemail", resourceId: voicemailId,
        details: row.callbackAssigneeId ? "Voicemail callback reassigned" : "Voicemail callback assigned", changes: { assigneeId, from: row.callbackAssigneeId },
      }),
    });
    return { ok: true };
  });
  if (result.ok) await sendCallbackNotice(voicemailId, now);
  return result;
}

/** Take a callback back. False if there was none (or the message is gone). */
export async function unassignCallback(voicemailId: string, actorId: string): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM phone_voicemails WHERE id = ${voicemailId} FOR UPDATE`;
    const row = await tx.phoneVoicemail.findUnique({ where: { id: voicemailId }, select: { status: true, callbackAssigneeId: true } });
    if (!row || row.status !== "ready" || !row.callbackAssigneeId) return false;
    await tx.phoneVoicemail.update({ where: { id: voicemailId }, data: CLEAR });
    await tx.auditLog.create({
      data: auditData({
        actorType: "board", actorPatientId: actorId, action: AuditAction.VOICEMAIL_CALLBACK_UNASSIGNED, resourceType: "PhoneVoicemail", resourceId: voicemailId,
        details: "Voicemail callback unassigned", changes: { from: row.callbackAssigneeId, reason: "by_hand" },
      }),
    });
    return true;
  });
}

// ── the notice ────────────────────────────────────────────────────────────────────────────────────────────────
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The address to write to: the HOEP email of the record (a verified HOEP sign-in) when it has one, otherwise the record's email. */
export async function callbackRecipient(patientId: string): Promise<string | null> {
  const p = await prisma.patient.findUnique({
    where: { id: patientId }, select: { email: true, identities: { where: { emailVerified: true }, select: { email: true }, orderBy: { linkedAt: "desc" } } },
  });
  if (!p) return null;
  const org = p.identities.find((i) => isOrgEmail(i.email, emailDomain()));
  return org?.email ?? p.email ?? null;
}

/**
 * Email the assignee that a callback is waiting, and a link. NOTHING else: no option, language, caller or number. Their board
 * language, or both when they haven't chosen one. Claimed first so two requests can't send it twice; the claim is given back
 * if the send fails (the daily job tries again). Never throws.
 */
export async function sendCallbackNotice(voicemailId: string, now = new Date()): Promise<boolean> {
  // nothing to tell them while calls from the website are off; unclaimed, so the daily job sends it once they are on
  if (!(await phoneDialerOn())) return false;
  const claim = await prisma.phoneVoicemail.updateMany({ where: { id: voicemailId, status: "ready", callbackAssigneeId: { not: null }, callbackNoticeSentAt: null }, data: { callbackNoticeSentAt: now } });
  if (claim.count !== 1) return false;
  let sent = false;
  try {
    const row = await prisma.phoneVoicemail.findUnique({ where: { id: voicemailId }, select: { callbackAssigneeId: true } });
    const who = row?.callbackAssigneeId ? await prisma.patient.findUnique({ where: { id: row.callbackAssigneeId }, select: { boardLanguage: true } }) : null;
    const to = row?.callbackAssigneeId ? await callbackRecipient(row.callbackAssigneeId) : null;
    if (to) {
      const link = `${siteUrl()}/admin/callbacks`;
      const text = {
        en: { subject: "A callback is waiting", body: "A callback is waiting for you. Sign in to see it:" },
        es: { subject: "Hay una devolución de llamada pendiente", body: "Tiene una devolución de llamada pendiente. Inicie sesión para verla:" },
      };
      const langs = who?.boardLanguage === "en" ? (["en"] as const) : who?.boardLanguage === "es" ? (["es"] as const) : (["en", "es"] as const);
      const res = await sendLoggedEmail({
        kind: "CALLBACK_NOTICE", sender: "noreply", to, subject: langs.map((l) => text[l].subject).join(" / "),
        html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#222">${langs.map((l) => `<p>${esc(text[l].body)}</p>`).join("")}<p><a href="${link}">${link}</a></p></div>`,
      });
      sent = res.ok;
    }
  } catch (e) {
    console.error("[callbacks] notice failed", { error: errorName(e) });
  }
  if (!sent) await prisma.phoneVoicemail.updateMany({ where: { id: voicemailId }, data: { callbackNoticeSentAt: null } });
  return sent;
}

// ── what the President and Vice President see ─────────────────────────────────────────────────────────────────
export interface AttemptItem {
  at: string;
  mode: "browser" | "phone";
  /** How the call ended, as the provider reported it (rules.ts DialStatus), or null while it is going. */
  status: string | null;
  /** The result the assignee saved, or null: nothing was recorded (they skipped it, or haven't yet). */
  outcome: string | null;
}
export interface CallbackInfo {
  state: CallbackState;
  assigneeId: string;
  assigneeName: string | null;
  assignedAt: string;
  attempts: number;
  triesLeft: number;
  doneOutcome: string | null;
  list: AttemptItem[];
}

interface Row { id: string; callbackAssigneeId: string | null; callbackAssignedAt: Date | null; callbackDoneAt: Date | null; callbackDoneOutcome: string | null; language: string }

/** The callback state of several voicemails at once (a handful of queries however many). */
export async function callbackInfos(rows: Row[], names: (id: string) => string | null): Promise<Map<string, CallbackInfo>> {
  const out = new Map<string, CallbackInfo>();
  const assigned = rows.filter((r) => r.callbackAssigneeId && r.callbackAssignedAt);
  if (!assigned.length) return out;
  const [people, routing, calls] = await Promise.all([
    boardPeople(), readRouting(),
    prisma.phoneCall.findMany({
      where: { voicemailId: { in: assigned.map((r) => r.id) }, purpose: "callback", dialedAt: { not: null } },
      orderBy: { createdAt: "asc" }, select: { voicemailId: true, createdAt: true, mode: true, dialStatus: true, outcome: true },
    }),
  ]);
  const facts = await memberFactsMany(assigned.map((r) => r.callbackAssigneeId!), routing, new Set(people.map((p) => p.id)));
  for (const r of assigned) {
    const list = calls
      .filter((c) => c.voicemailId === r.id && c.createdAt >= r.callbackAssignedAt!)
      .map((c): AttemptItem => ({ at: c.createdAt.toISOString(), mode: c.mode === "phone" ? "phone" : "browser", status: c.dialStatus, outcome: c.outcome }));
    const f = facts.get(r.callbackAssigneeId!)?.facts;
    const gaps = f ? callbackGaps(f, r.language) : (["not_board"] as const);
    out.set(r.id, {
      state: callbackState({ doneAt: r.callbackDoneAt, attempts: list.length, gaps }),
      assigneeId: r.callbackAssigneeId!, assigneeName: names(r.callbackAssigneeId!), assignedAt: r.callbackAssignedAt!.toISOString(),
      attempts: list.length, triesLeft: triesLeft(list.length), doneOutcome: r.callbackDoneOutcome, list,
    });
  }
  return out;
}

// ── what the assignee sees: NO caller field of any kind ───────────────────────────────────────────────────────
export interface CallbackItem {
  /** The voicemail's id: what the Call button sends. Not a number, not a name. */
  id: string;
  label: Label;
  /** en, es or en+es: the language of the greeting the caller heard. */
  language: string;
  triesLeft: number;
}

export async function callbackList(userId: string): Promise<CallbackItem[]> {
  const rows = await prisma.phoneVoicemail.findMany({
    where: { callbackAssigneeId: userId, status: "ready", callbackDoneAt: null }, orderBy: { callbackAssignedAt: "asc" },
    select: { id: true, mailbox: true, menuVersionId: true, language: true, callbackAssignedAt: true },
  });
  if (!rows.length) return [];
  const { facts } = await memberFacts(userId);
  const eligible = rows.filter((r) => callbackGaps(facts, r.language).length === 0 && r.callbackAssignedAt);
  const labels = await voicemailLabels(eligible);
  const items: CallbackItem[] = [];
  for (const r of eligible) {
    items.push({ id: r.id, label: labels.get(r.id)!, language: r.language, triesLeft: triesLeft(await callbackAttempts(r.id, r.callbackAssignedAt!)) });
  }
  return items;
}

/** Does this person hold a callback right now? (Turns the dialer on for board members without the dialer permission.) */
export async function hasLiveCallback(userId: string): Promise<boolean> {
  return (await prisma.phoneVoicemail.count({ where: { callbackAssigneeId: userId, status: "ready", callbackDoneAt: null } })) > 0;
}
