import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { Permission } from "@/lib/permission-catalog";

/**
 * Online RSVPs to a CONDITION-targeted event are seen only by people with canTargetEvents (President and Vice
 * President): a household offered online attendance because it didn't match would otherwise be visible to the board.
 * Every online RSVP of such an event is hidden, matched or not, because matching is worked out live and can change.
 * In-person RSVPs and their check-ins stay visible. Any page, count or export of RSVPs or check-ins that a person
 * without canTargetEvents can open must use these filters.
 */
type Can = (p: Permission) => boolean;

const HIDDEN_RSVP: Prisma.RsvpWhereInput = {
  attendanceType: "virtual",
  event: { targeting: { is: { targetConditions: { isEmpty: false } } } },
};

/** Spread into an RSVP `where`. */
export const visibleRsvps = (can: Can): Prisma.RsvpWhereInput => (can("canTargetEvents") ? {} : { NOT: HIDDEN_RSVP });

/** Spread into a CheckIn `where`. Check-ins have no relation to their RSVP, so the pairs are looked up. */
export async function visibleCheckIns(can: Can, eventId?: string): Promise<Prisma.CheckInWhereInput> {
  if (can("canTargetEvents")) return {};
  const hidden = await prisma.rsvp.findMany({ where: { ...HIDDEN_RSVP, ...(eventId ? { eventId } : {}) }, select: { eventId: true, patientId: true } });
  return hidden.length ? { NOT: { OR: hidden.map((r) => ({ eventId: r.eventId, patientId: r.patientId })) } } : {};
}
