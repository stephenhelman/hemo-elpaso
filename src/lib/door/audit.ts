import type { AuditAction } from "@prisma/client";
import { audit } from "@/lib/audit";

/** Marks a row as a door staff action; the President's and Vice President's Door staff page lists these. */
export const VIA_DOOR_STAFF = "door_staff";

/** Something a door staff member looked at. Ids only: never the search words, a name or a number. */
export async function auditStaffView(userId: string, action: AuditAction, eventId: string, householdIds: string[], what: string) {
  await audit({
    actorType: "board", actorPatientId: userId, action, resourceType: "Event", resourceId: eventId,
    details: what, changes: { via: VIA_DOOR_STAFF, eventId, householdIds },
  });
}
