/**
 * The event call list for board members who dial (Admin → Call list): which events may be called about, and rows with
 * NO phone number, no health field and nobody to confirm. The existing invitation call list (canManageEvents) is separate.
 *
 *   with canManageEvents      any event (the President and Vice President may already see diagnoses)
 *   without it                published events that haven't ended and are not aimed at a condition, a severity or people
 *                             with inhibitors: being on a targeted event's list would say who has what
 *
 * mayDialEvent is asked by the page, by startCall and again by the webhook just before dialing.
 */
import { AuditAction } from "@prisma/client";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { phoneDialerOn } from "@/lib/phone/system";
import { eventCallList, type CallListRow } from "@/lib/rsvp/call-list";
import { eventHasEnded } from "@/lib/rsvp/window";
import type { Permission } from "@/lib/permission-catalog";
import { hasCurrentPledge, type DialerActor } from "./actor";
import { resolveTarget } from "./target";

type Can = (p: Permission) => boolean;

const EVENT = {
  id: true, titleEn: true, titleEs: true, status: true, eventDate: true, endDate: true,
  targeting: { select: { targetConditions: true, targetSeverity: true, requireInhibitors: true } },
} as const;
interface EventRow {
  status: string;
  eventDate: Date;
  endDate: Date | null;
  targeting: { targetConditions: string[]; targetSeverity: string[]; requireInhibitors: boolean | null } | null;
}

const upcoming = (e: EventRow, now: Date) => e.status === "published" && !eventHasEnded(e, now);
const untargeted = ({ targeting: t }: EventRow) => !t || (t.targetConditions.length === 0 && t.targetSeverity.length === 0 && !t.requireInhibitors);

/** May this person make invitation and confirmation calls about this event? */
export async function mayDialEvent(can: Can, eventId: string, now = new Date()): Promise<boolean> {
  if (can("canManageEvents")) return true;
  const e = await prisma.event.findUnique({ where: { id: eventId }, select: EVENT });
  return !!e && upcoming(e, now) && untargeted(e);
}

export interface CallerEvent { id: string; titleEn: string; titleEs: string; eventDate: string }
const asEvent = (e: { id: string; titleEn: string; titleEs: string; eventDate: Date }): CallerEvent =>
  ({ id: e.id, titleEn: e.titleEn, titleEs: e.titleEs, eventDate: e.eventDate.toISOString() });

/** One household to call. NO phone number: the Call button sends the household id and the server looks the number up. */
export interface CallerRow {
  householdId: string;
  name: string;
  language: "en" | "es";
  familySize: number;
  purpose: CallListRow["purpose"];
  attendanceType: CallListRow["attendanceType"];
  script: CallListRow["script"];
  lastCall: CallListRow["lastCall"];
}

async function callerRows(eventId: string): Promise<CallerRow[]> {
  const rows: CallerRow[] = [];
  for (const r of await eventCallList(eventId)) {
    if (!(await resolveTarget(r.patientId)).ok) continue; // no consent, no usable number: nothing to offer
    // field by field, never a spread: a new column on CallListRow must not reach this page by itself
    rows.push({
      householdId: r.patientId, name: r.name, language: r.language, familySize: r.familySize, purpose: r.purpose, attendanceType: r.attendanceType,
      script: r.script, lastCall: r.lastCall ? { outcome: r.lastCall.outcome, calledAt: r.lastCall.calledAt } : null,
    });
  }
  return rows;
}

export type CallerView =
  | { state: "forbidden" | "off" | "no_pledge" }
  | { state: "ok"; events: CallerEvent[]; event: CallerEvent | null; rows: CallerRow[] };

export interface CallerDeps { switchOn?: () => Promise<boolean>; now?: Date }

/**
 * What the page shows, in this order: no permission; the dialer switched off (no names); no current pledge (no names);
 * the events; and, for a chosen event this person may call about, its households. Showing households is audited: the
 * event id and how many rows, nothing else.
 */
export async function callerView(actor: DialerActor, eventId: string | null, deps: CallerDeps = {}): Promise<CallerView> {
  const now = deps.now ?? new Date();
  if (!actor.can("canUseDialer")) return { state: "forbidden" };
  if (!(await (deps.switchOn ?? phoneDialerOn)())) return { state: "off" };
  if (!(await hasCurrentPledge(actor.id))) return { state: "no_pledge" };

  const published = await prisma.event.findMany({ where: { status: "published" }, select: EVENT, orderBy: { eventDate: "asc" } });
  const events = published.filter((e) => upcoming(e, now) && (actor.can("canManageEvents") || untargeted(e))).map(asEvent);

  const chosen = eventId && eventId.length <= 64 && (await mayDialEvent(actor.can, eventId, now))
    ? await prisma.event.findUnique({ where: { id: eventId }, select: { id: true, titleEn: true, titleEs: true, eventDate: true } })
    : null;
  if (!chosen) return { state: "ok", events, event: null, rows: [] };

  const rows = await callerRows(chosen.id);
  await audit({
    actorType: "board", actorPatientId: actor.id, action: AuditAction.CALL_LIST_VIEWED, resourceType: "Event", resourceId: chosen.id,
    details: "Call list viewed", changes: { eventId: chosen.id, rows: rows.length },
  });
  return { state: "ok", events, event: asEvent(chosen), rows };
}
