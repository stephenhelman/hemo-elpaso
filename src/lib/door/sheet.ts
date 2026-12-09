/**
 * The printed sign-in sheet's data. Only the minimum is selected: first/last name, party size and the latest
 * media-consent value. No diagnoses, emails or addresses. Door staff (`staff`) also get each household's number masked
 * to the last 4, and opening it is audited with who was on it; the full number never leaves the server for anyone.
 */
import { prisma } from "@/lib/db";
import { ATTENDEE_WITH_MEMBER, mapPeople } from "@/lib/rsvp/people";
import { relationshipLabels, type Relationship } from "@/lib/households/constants";
import { VIA_DOOR_STAFF } from "./audit";
import { maskPhone } from "./rules";

export async function signInSheet(eventId: string, o: { userId: string; staff: boolean; locale: "en" | "es" }) {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: {
      id: true, titleEn: true, titleEs: true, eventDate: true, location: true,
      rsvps: {
        where: { cancelledAt: null },
        select: {
          patientId: true, attendeeCount: true, guestCount: true,
          // first names, relationship and consent flags only: nothing is selected that could carry a diagnosis
          attendees: { include: ATTENDEE_WITH_MEMBER, orderBy: { createdAt: "asc" } },
          patient: {
            select: {
              contactProfile: { select: { firstName: true, lastName: true, phone: true } },
              // newest media consent only: "granted" decides the NO PHOTOS marker
              consentRecords: { where: { type: "media" }, orderBy: { createdAt: "desc" }, take: 1, select: { granted: true } },
            },
          },
        },
      },
    },
  });
  if (!event) return null;

  // Audit: the print view was opened (ids only, no names or counts).
  await prisma.auditLog.create({
    data: {
      patientId: o.userId, actorType: "board", action: "SIGNIN_SHEET_PRINTED", resourceType: "Event", resourceId: event.id,
      ...(o.staff ? { changes: { via: VIA_DOOR_STAFF, eventId: event.id, householdIds: event.rsvps.map((r) => r.patientId) } } : {}),
    },
  });

  const attendees = event.rsvps.map((r) => ({
    lastName: r.patient.contactProfile?.lastName ?? "—",
    firstName: r.patient.contactProfile?.firstName ?? "",
    partySize: r.attendeeCount,
    guests: r.guestCount,
    phone: o.staff ? maskPhone(r.patient.contactProfile?.phone) : null,
    // per person; "latest media consent isn't granted" (refused OR none) rules, see lib/rsvp/people.ts
    people: mapPeople(r.attendees, r.patient.contactProfile?.firstName ?? "", r.patient.consentRecords[0]?.granted).map((p) => ({
      name: p.name,
      relationship: p.relationship ? relationshipLabels[p.relationship as Relationship]?.[o.locale] ?? p.relationship : null,
      noPhotos: p.noPhotos,
    })),
  }));
  const totals = {
    households: event.rsvps.length,
    guests: event.rsvps.reduce((n, r) => n + r.guestCount, 0),
    people: event.rsvps.reduce((n, r) => n + r.attendeeCount, 0),
  };
  return { event: { id: event.id, titleEn: event.titleEn, titleEs: event.titleEs, eventDate: event.eventDate, location: event.location }, attendees, totals };
}
