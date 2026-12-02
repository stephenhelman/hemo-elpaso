/**
 * The closed switch: "send every call to voicemail until <end date>". Rules and the stored shape: ./closed-rules.ts.
 *
 *   closedNow    webhook: is it on for a call arriving now? NEVER throws and never waits long. Unreadable (database, slow)
 *                or damaged means NOT closed: the line keeps answering as it did, and the problem is logged.
 *   closedView   the settings page: the state, including a damaged row (shown as a warning).
 *   setClosed / clearClosed   instant, no approval: the row and its audit entry are written together, then all four
 *                officers are emailed (in the background). Audit entries hold ids and dates only.
 */
import { AuditAction, type Prisma } from "@prisma/client";
import { auditData } from "@/lib/audit";
import { inBackground } from "@/lib/background";
import { prisma } from "@/lib/db";
import { addDaysToKey, siteDateKey } from "@/lib/datetime";
import { notifyOfficersOfAdminAction } from "@/lib/admin-notice";
import { siteUrl } from "@/lib/site";
import { CLOSED_KEY, CLOSED_MAX_DAYS, checkEndDate, closedRow, readClosed, spokenDay, type ClosedState, type EndDateError } from "./closed-rules";

/** Twilio gives up on a webhook after 15 seconds, and the caller is waiting. */
export const CLOSED_TIMEOUT_MS = 3000;

const rawRow = async () => (await prisma.appSetting.findUnique({ where: { key: CLOSED_KEY }, select: { value: true } }))?.value;

export async function closedNow(now = new Date(), read: () => Promise<unknown> = rawRow, timeoutMs = CLOSED_TIMEOUT_MS): Promise<ClosedState> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const raw = await Promise.race([read(), new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("timeout")), timeoutMs); })]);
    const state = readClosed(raw, now);
    if (state.state === "damaged") console.error("[phone] the closed switch row can't be read: treating it as not closed");
    return state;
  } catch (e) {
    console.error("[phone] the closed switch could not be read: treating it as not closed", { error: e instanceof Error ? e.name : "unknown" });
    return { state: "open" };
  } finally {
    clearTimeout(timer);
  }
}

export interface ClosedView {
  state: ClosedState["state"];
  endDate: string | null;
  /** Earliest and latest end date the form offers (El Paso calendar). */
  min: string;
  max: string;
}

export async function closedView(now = new Date()): Promise<ClosedView> {
  const today = siteDateKey(now);
  const state = readClosed(await rawRow(), now);
  return { state: state.state, endDate: state.state === "closed" || state.state === "expired" ? state.endDate : null, min: addDaysToKey(today, 1), max: addDaysToKey(today, CLOSED_MAX_DAYS) };
}

export interface Actor { id: string; name: string }
export type SetResult = { ok: true } | { ok: false; error: EndDateError };
export type ClearResult = { ok: true } | { ok: false; error: "not_closed" };

export async function setClosed(actor: Actor, endDateInput: unknown, now = new Date()): Promise<SetResult> {
  const checked = checkEndDate(endDateInput, now);
  if (!checked.ok) return checked;
  const row = closedRow(checked.endDate, actor.id, now);
  const value = row as unknown as Prisma.InputJsonValue;
  const before = await prisma.$transaction(async (tx) => {
    const was = readClosed((await tx.appSetting.findUnique({ where: { key: CLOSED_KEY }, select: { value: true } }))?.value, now);
    await tx.appSetting.upsert({
      where: { key: CLOSED_KEY }, create: { key: CLOSED_KEY, value, updatedBy: actor.id }, update: { value, updatedBy: actor.id },
    });
    await tx.auditLog.create({
      data: auditData({
        actorType: "board", actorPatientId: actor.id, action: AuditAction.PHONE_CLOSED_SET, resourceType: "PhoneClosed", resourceId: CLOSED_KEY, details: "Phone line closed",
        changes: { endDate: row.endDate, previousEndDate: was.state === "closed" ? was.endDate : null },
      }),
    });
    return was;
  });
  inBackground("phone-closed-set-notice", () => notifyClosed({ kind: "set", actorName: actor.name, endDate: row.endDate, changed: before.state === "closed" }));
  return { ok: true };
}

export async function clearClosed(actor: Actor, now = new Date()): Promise<ClearResult> {
  const was = await prisma.$transaction(async (tx) => {
    const stored = await tx.appSetting.findUnique({ where: { key: CLOSED_KEY }, select: { value: true } });
    if (!stored) return null;
    const state = readClosed(stored.value, now);
    await tx.appSetting.delete({ where: { key: CLOSED_KEY } });
    await tx.auditLog.create({
      data: auditData({
        actorType: "board", actorPatientId: actor.id, action: AuditAction.PHONE_CLOSED_CLEARED, resourceType: "PhoneClosed", resourceId: CLOSED_KEY, details: "Phone line reopened",
        changes: { was: state.state, endDate: state.state === "closed" || state.state === "expired" ? state.endDate : null },
      }),
    });
    return state;
  });
  if (!was) return { ok: false, error: "not_closed" };
  // an expired or damaged row was not holding anything back: nobody needs an email about tidying it
  if (was.state === "closed") inBackground("phone-closed-clear-notice", () => notifyClosed({ kind: "clear", actorName: actor.name }));
  return { ok: true };
}

type Notice = { kind: "set"; actorName: string; endDate: string; changed: boolean } | { kind: "clear"; actorName: string };

/** All four officers, both languages in one message. A name, a date and a link; nothing about any caller. */
export function closedNoticeFor(n: Notice) {
  const link = `${siteUrl()}/admin/settings/phone`;
  if (n.kind === "clear") {
    return {
      subjectEn: "Phone line reopened", subjectEs: "La línea telefónica volvió a abrir",
      linesEn: [`${n.actorName} reopened the phone line. Calls ring the person on duty again.`, link],
      linesEs: [`${n.actorName} volvió a abrir la línea telefónica. Las llamadas vuelven a sonar a quien está de guardia.`, link],
    };
  }
  const en = spokenDay(n.endDate, "en"), es = spokenDay(n.endDate, "es");
  return {
    subjectEn: n.changed ? `Phone line closed until ${en} (changed)` : `Phone line closed through ${en}`,
    subjectEs: n.changed ? `Línea telefónica cerrada hasta el ${es} (cambió)` : `Línea telefónica cerrada hasta el ${es}`,
    linesEn: [`${n.actorName} closed the phone line through ${en}. Every call goes to voicemail until then. It reopens by itself after that day, or sooner if someone reopens it.`, link],
    linesEs: [`${n.actorName} cerró la línea telefónica hasta el ${es}, inclusive. Todas las llamadas pasan a mensaje de voz hasta entonces. Se abre sola después de ese día, o antes si alguien la vuelve a abrir.`, link],
  };
}

const notifyClosed = (n: Notice) => notifyOfficersOfAdminAction(closedNoticeFor(n));
