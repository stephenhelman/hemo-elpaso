/**
 * The door's server side, one function per route: access first, then the answer, shaped for who is asking. Officers get
 * what they got before; door staff get only the fields built in ./rules.ts, and each of their actions is audited.
 * The routes under app/api/admin/{checkin,door} call these and nothing else.
 */
import { AuditAction } from "@prisma/client";
import { prisma } from "@/lib/db";
import { checkInRsvp, undoAttendeeCheckIn, undoCheckIn } from "@/lib/checkin";
import { ATTENDEE_WITH_MEMBER, mapPeople } from "@/lib/rsvp/people";
import { hashToken, looksLikeToken } from "@/lib/tokens";
import { doorAccess, type DoorNeed, type DoorUser } from "./access";
import { VIA_DOOR_STAFF, auditStaffView } from "./audit";
import { doorId, registerAtDoor, rsvpAtDoor } from "./register";
import { staffFamily, staffFamilyDetail, staffPeople, staffPhoneQuery } from "./rules";
import { doorFamily, findPossibleDuplicates, searchFamilies } from "./search";

export interface Answer { status: number; body: Record<string, unknown> }
const ok = (body: Record<string, unknown>, status = 200): Answer => ({ status, body });
const no = (error: string, status: number): Answer => ({ status, body: { error } });

/** Runs `then` only when this person may do this for this event, now. */
async function gate(u: DoorUser, need: DoorNeed, eventId: string, now: Date | undefined, then: (staff: boolean) => Promise<Answer>): Promise<Answer> {
  const a = await doorAccess(u, need, eventId, now);
  return a.ok ? then(a.mode === "staff") : no(a.code, a.status);
}

const name = (cp: { firstName: string | null; lastName: string | null } | null | undefined) => `${cp?.firstName ?? ""} ${cp?.lastName ?? ""}`.trim();
const str = (v: unknown) => (typeof v === "string" ? v : "");

// ── check-in ──

/** The "checked in" list: names and headcount only. */
export function checkedInFeed(u: DoorUser, eventId: string, now?: Date): Promise<Answer> {
  return gate(u, "checkin", eventId, now, async (staff) => {
    const rows = await prisma.checkIn.findMany({
      where: { eventId },
      include: { patient: { select: { contactProfile: { select: { firstName: true, lastName: true } } } } },
      orderBy: { checkInTime: "desc" },
    });
    const rsvps = await prisma.rsvp.findMany({ where: { eventId, cancelledAt: null }, select: { patientId: true, attendeeCount: true } });
    const party = new Map(rsvps.map((r) => [r.patientId, r.attendeeCount]));
    const checkIns = rows.map((c) => ({
      id: c.id,
      name: name(c.patient.contactProfile),
      headcount: c.headcount ?? party.get(c.patientId) ?? 1,
      partySize: party.get(c.patientId) ?? null,
      checkInTime: c.checkInTime,
    }));
    if (staff && rows.length) await auditStaffView(u.id, AuditAction.DOOR_LIST_VIEWED, eventId, rows.map((r) => r.patientId), "Checked-in list viewed");
    return ok({
      checkIns,
      totals: {
        rsvpParties: rsvps.length,
        rsvpPeople: rsvps.reduce((n, r) => n + r.attendeeCount, 0),
        checkedInParties: checkIns.length,
        checkedInPeople: checkIns.reduce((n, c) => n + c.headcount, 0),
      },
    });
  });
}

/** Guest list: this event's active RSVPs with their people, searchable by name or phone. */
export function guestList(u: DoorUser, p: { eventId: string; q?: string; noPhotos?: boolean; pin?: string | null }, now?: Date): Promise<Answer> {
  const { eventId } = p;
  return gate(u, "checkin", eventId, now, async (staff) => {
    const q = (p.q ?? "").trim();
    const noPhotosOnly = !!p.noPhotos;
    const digits = q.replace(/\D/g, "");
    const phone = staff ? staffPhoneQuery(q) : null;
    const phoneMatch = staff
      ? phone ? [{ contactProfile: { phone: "last4" in phone ? { endsWith: phone.last4 } : { endsWith: phone.full } } }] : []
      : digits.length >= 3 ? [{ contactProfile: { phone: { contains: digits } } }] : [];
    // the family just saved at the door goes first, even past the first 60 (not while searching or filtering)
    const pin = !q && !noPhotosOnly ? p.pin : null;
    const include = {
      patient: { select: { contactProfile: { select: { firstName: true, lastName: true, phone: true } }, consentRecords: { where: { type: "media" }, orderBy: { createdAt: "desc" as const }, take: 1, select: { granted: true } } } },
      attendees: { include: ATTENDEE_WITH_MEMBER, orderBy: { createdAt: "asc" as const } },
    };
    const pinned = pin ? await prisma.rsvp.findFirst({ where: { id: pin, eventId, cancelledAt: null }, include }) : null;
    const listed = await prisma.rsvp.findMany({
      where: {
        eventId,
        cancelledAt: null,
        ...(q ? { patient: { OR: [{ contactProfile: { firstName: { contains: q, mode: "insensitive" } } }, { contactProfile: { lastName: { contains: q, mode: "insensitive" } } }, ...phoneMatch] } } : {}),
      },
      include,
      orderBy: { rsvpDate: "asc" },
      // the NO PHOTOS rule is evaluated in code, so the filtered list is not cut off at 60
      take: noPhotosOnly ? 500 : 60,
    });
    const all = pinned ? [pinned, ...listed.filter((r) => r.id !== pinned.id)] : listed;
    const checkIns = await prisma.checkIn.findMany({
      where: { eventId, patientId: { in: all.map((r) => r.patientId) } },
      select: { id: true, patientId: true, headcount: true, guestsCheckedIn: true },
    });
    const ci = new Map(checkIns.map((c) => [c.patientId, c]));
    const rows = all.map((r) => {
      const people = mapPeople(r.attendees, r.patient.contactProfile?.firstName ?? "", r.patient.consentRecords[0]?.granted);
      const c = ci.get(r.patientId);
      const number = r.patient.contactProfile?.phone ?? null;
      return {
        householdId: r.patientId,
        guest: {
          rsvpId: r.id,
          name: name(r.patient.contactProfile),
          phone: staff ? staffFamily({ id: "", name: "", phone: number, size: 0, member: null, rsvp: null }).phone : number,
          partySize: r.attendeeCount,
          people: staff ? staffPeople(people) : people,
          guestCount: r.guestCount,
          guestsCheckedIn: c?.guestsCheckedIn ?? 0,
          noPhotos: people.some((x) => x.noPhotos),
          checkInId: c?.id ?? null,
          headcount: c?.headcount ?? null,
        },
      };
    }).filter((r) => !noPhotosOnly || r.guest.noPhotos);
    if (staff) await auditStaffView(u.id, AuditAction.DOOR_LIST_VIEWED, eventId, rows.map((r) => r.householdId), q ? "Guest list searched" : "Guest list viewed");
    return ok({ guests: rows.map((r) => r.guest) });
  });
}

/** A scanned QR (the raw check-in token) resolved to its RSVP for this event. */
export function resolveQr(u: DoorUser, p: { eventId: unknown; token: unknown }, now?: Date): Promise<Answer> {
  const eventId = str(p.eventId);
  return gate(u, "checkin", eventId, now, async (staff) => {
    const { token } = p;
    if (!looksLikeToken(token) || !eventId) return no("bad_qr", 400);
    const rsvp = await prisma.rsvp.findUnique({
      where: { checkInTokenHash: hashToken(token as string) },
      include: {
        patient: { select: { contactProfile: { select: { firstName: true, lastName: true } }, consentRecords: { where: { type: "media" }, orderBy: { createdAt: "desc" }, take: 1, select: { granted: true } } } },
        attendees: { include: ATTENDEE_WITH_MEMBER, orderBy: { createdAt: "asc" } },
      },
    });
    if (!rsvp || rsvp.cancelledAt) return no("unknown_qr", 404);
    if (rsvp.eventId !== eventId) return no("other_event", 400);
    const checkIn = await prisma.checkIn.findUnique({ where: { eventId_patientId: { eventId, patientId: rsvp.patientId } }, select: { id: true, guestsCheckedIn: true } });
    const people = mapPeople(rsvp.attendees, rsvp.patient.contactProfile?.firstName ?? "", rsvp.patient.consentRecords[0]?.granted);
    if (staff) await auditStaffView(u.id, AuditAction.DOOR_FAMILY_VIEWED, eventId, [rsvp.patientId], "QR code scanned");
    return ok({
      rsvpId: rsvp.id,
      name: name(rsvp.patient.contactProfile),
      partySize: rsvp.attendeeCount,
      people: staff ? staffPeople(people) : people,
      guestCount: rsvp.guestCount,
      guestsCheckedIn: checkIn?.guestsCheckedIn ?? 0,
      noPhotos: people.some((x) => x.noPhotos),
      alreadyCheckedIn: !!checkIn && people.every((x) => x.checkedIn) && checkIn.guestsCheckedIn >= rsvp.guestCount,
    });
  });
}

export function confirmCheckIn(u: DoorUser, b: Record<string, unknown>, now?: Date): Promise<Answer> {
  const eventId = str(b.eventId);
  return gate(u, "checkin", eventId, now, async (staff) => {
    const r = await checkInRsvp({
      rsvpId: str(b.rsvpId),
      eventId,
      attendeeIds: Array.isArray(b.attendeeIds) ? b.attendeeIds.filter((x): x is string => typeof x === "string") : undefined,
      guests: b.guests === undefined ? undefined : Number(b.guests),
      headcount: b.headcount === undefined ? undefined : Number(b.headcount),
      admin: { id: u.id, email: u.email },
      manual: b.manual === true,
      via: staff ? VIA_DOOR_STAFF : undefined,
    });
    return r.ok ? ok({ ok: true, checkInId: r.checkInId, headcount: r.headcount }) : no(r.error, r.status);
  });
}

/** Undo one person (attendeeId) or a household (checkInId). The event is read from the record, never from the request. */
export async function undo(u: DoorUser, p: { attendeeId?: string | null; checkInId?: string | null }, now?: Date): Promise<Answer> {
  if (!p.attendeeId && !p.checkInId) return no("bad_request", 400);
  const eventId = p.attendeeId
    ? (await prisma.rsvpAttendee.findUnique({ where: { id: p.attendeeId }, select: { rsvp: { select: { eventId: true } } } }))?.rsvp.eventId
    : (await prisma.checkIn.findUnique({ where: { id: p.checkInId! }, select: { eventId: true } }))?.eventId;
  return gate(u, "checkin", eventId ?? "", now, async (staff) => {
    if (!eventId) return no("Not found", 404);
    const via = staff ? VIA_DOOR_STAFF : undefined;
    const r = p.attendeeId ? await undoAttendeeCheckIn(p.attendeeId, { id: u.id }, via) : await undoCheckIn(p.checkInId!, { id: u.id }, via);
    return r.ok ? ok({ ok: true }) : no(r.error, r.status);
  });
}

// ── registration at the door ──

export function search(u: DoorUser, b: Record<string, unknown>, now?: Date): Promise<Answer> {
  const eventId = doorId(b.eventId);
  return gate(u, "register", eventId, now, async (staff) => {
    const found = await searchFamilies(eventId, b.q, { staffPhone: staff });
    if (!staff) return ok({ families: found });
    await auditStaffView(u.id, AuditAction.DOOR_SEARCH, eventId, found.map((f) => f.id), "Family search");
    return ok({ families: found.map(staffFamily) });
  });
}

export function household(u: DoorUser, p: { eventId: unknown; householdId: unknown }, now?: Date): Promise<Answer> {
  const eventId = doorId(p.eventId);
  return gate(u, "register", eventId, now, async (staff) => {
    const family = await doorFamily(eventId, doorId(p.householdId));
    if (!family) return no("not_found", 404);
    if (!staff) return ok({ family });
    await auditStaffView(u.id, AuditAction.DOOR_FAMILY_VIEWED, eventId, [family.id], "Family opened");
    return ok({ family: staffFamilyDetail(family) });
  });
}

export function duplicates(u: DoorUser, b: Record<string, unknown>, now?: Date): Promise<Answer> {
  const eventId = doorId(b.eventId);
  return gate(u, "register", eventId, now, async (staff) => {
    const matches = await findPossibleDuplicates(eventId, b);
    if (!staff) return ok({ matches });
    if (matches.length) await auditStaffView(u.id, AuditAction.DOOR_SEARCH, eventId, matches.map((m) => m.id), "Possible duplicate shown");
    return ok({ matches: matches.map((m) => ({ ...staffFamily(m), reasons: m.reasons })) });
  });
}

export function addRsvp(u: DoorUser, b: Record<string, unknown>, now?: Date): Promise<Answer> {
  const eventId = doorId(b.eventId);
  return gate(u, "register", eventId, now, async (staff) => {
    if (staff && typeof b.householdId === "string") {
      // a household HOEP has put on hold is the President's or Vice President's to decide
      const p = await prisma.patient.findUnique({ where: { id: b.householdId }, select: { reviewStatus: true } });
      if (p?.reviewStatus === "on_hold") return no("see_officer", 409);
    }
    const r = await rsvpAtDoor({ eventId, householdId: b.householdId, selection: b.selection, actorId: u.id, via: staff ? VIA_DOOR_STAFF : undefined, now });
    if (!r.ok) return { status: r.status, body: { error: r.code.toLowerCase(), field: r.field } };
    return ok({ ...r });
  });
}

export function register(u: DoorUser, b: Record<string, unknown>, now?: Date): Promise<Answer> {
  const eventId = doorId(b.eventId);
  return gate(u, "register", eventId, now, async (staff) => {
    const r = await registerAtDoor({ eventId, input: b as never, actorId: u.id, canViewPHI: !staff && u.can("canViewPHI"), staff, now });
    if (!r.ok) return { status: r.status, body: { error: r.code.toLowerCase(), field: r.field } };
    const status = r.repeated ? 200 : 201;
    if (!staff) return ok({ ...r }, status);
    // no household id: door staff have no page for it
    return ok({ ok: true, rsvpId: r.rsvpId, partySize: r.partySize, code: r.code, callList: r.callList, emailed: r.emailed, repeated: r.repeated }, status);
  });
}
