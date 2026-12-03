import { prisma } from "@/lib/db";
import type { InvitationFacts } from "@/lib/review/rules";
import { countedInvitation, mirroredStatus, OPEN_STATUSES, type HouseholdAnswer } from "./request-rules";

/**
 * One answer per household per event: whichever of a request / RSVP or an invitation comes first settles the other.
 * The invitation row mirrors the household's answer (rsvp_yes | rsvp_no | requested). Nothing here sends anything.
 */

/** Every household (or just one) with an RSVP or a request for this event, and what its invitation row should say. */
export async function householdAnswers(eventId: string, patientId?: string): Promise<Map<string, HouseholdAnswer>> {
  const where = { eventId, ...(patientId ? { patientId } : {}) };
  const [rsvps, requests] = await Promise.all([
    prisma.rsvp.findMany({ where, select: { patientId: true, cancelledAt: true, attendanceType: true } }),
    prisma.rsvpRequest.findMany({ where, select: { patientId: true, status: true } }),
  ]);
  const ids = new Set([...rsvps, ...requests].map((x) => x.patientId));
  const open = new Set(requests.filter((r) => (OPEN_STATUSES as string[]).includes(r.status)).map((r) => r.patientId));
  const active = new Map(rsvps.filter((r) => !r.cancelledAt).map((r) => [r.patientId, r.attendanceType]));
  return new Map(Array.from(ids).map((id) => [id, mirroredStatus({ activeRsvpType: active.get(id) ?? null, openRequest: open.has(id) })]));
}

/** Make existing invitation rows say what the household already answered. A removed row stays removed. */
export async function mirrorAnswers(eventId: string, patientId?: string): Promise<void> {
  for (const [id, answer] of Array.from(await householdAnswers(eventId, patientId))) {
    await prisma.invitation.updateMany({ where: { eventId, patientId: id, status: { not: "removed" } }, data: answer });
  }
}

/** The invitation as the RSVP rules see it: null when there is none, or when the row only mirrors a request. */
export async function invitationFor(eventId: string, patientId: string): Promise<InvitationFacts | null> {
  const [row, last] = await Promise.all([
    prisma.invitation.findUnique({ where: { eventId_patientId: { eventId, patientId } }, select: { createdAt: true, status: true, sentAt: true } }),
    prisma.rsvpRequest.findFirst({ where: { eventId, patientId }, orderBy: { createdAt: "desc" }, select: { status: true } }),
  ]);
  return countedInvitation(row, last?.status ?? null);
}
