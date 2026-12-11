import { AuditAction, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { generateToken, hashToken } from "@/lib/tokens";
import { findDuplicateRootId, prepareHousehold, validatePatientInput, type PatientInput, type PresentAdult } from "@/lib/patients/create";
import { PATIENT_ONLY } from "@/lib/patients/query";
import { cleanText, isValidEmail, normalizeEmail } from "@/lib/patients/normalize";
import { sanitizeDiagnoses } from "@/lib/patients/diagnoses";
import { hasHiddenChars } from "@/lib/email/hidden-chars";
import { isAdultGroup } from "@/lib/households/constants";
import { sendMemberConfirmations } from "@/lib/households/confirmation";
import { rsvpGate } from "@/lib/review/service";
import { OPEN_STATUSES } from "@/lib/rsvp/request-rules";
import { newRsvpData, writeRsvp } from "@/lib/rsvp/actions";
import { applyAttendees, MAX_GUESTS, MAX_PARTY, parseSelection, selectableMembers, selectionTotal, type AttendeeSelection } from "@/lib/rsvp/attendees";
import { doorIsOpen } from "@/lib/rsvp/window";
import { officerMayEnter } from "./rules";
import { newTicketCode } from "./rules";
import { VIA_DOOR_STAFF } from "./audit";

/**
 * Registration at the event, entered by a board member for the family in front of them (/admin/patients/new?from=checkin).
 * Everything one family needs is written in ONE transaction; a failure leaves nothing behind. The only email is the
 * normal confirmation to an adult who is NOT there and has an address, sent after the transaction commits. No texts,
 * no RSVP email, and the family is checked in separately on the check-in screen.
 * An adult who is there may state their own diagnoses; for an adult who is not there, any diagnosis is refused.
 * PHI: diagnoses are never in an audit row, a log or an error.
 * Door staff (`staff`): any diagnosis in the request is refused, and the household is flagged "health info pending"
 * with a ticket code for the President or Vice President to finish (./pending.ts).
 */

export type DoorFail = { ok: false; code: "CLOSED" | "INVALID" | "NOT_FOUND" | "PARTY"; field?: string; status: number };
const fail = (code: DoorFail["code"], field?: string): DoorFail => ({ ok: false, code, field, status: code === "NOT_FOUND" ? 404 : code === "CLOSED" ? 409 : 400 });

const TX = { timeout: 30_000, maxWait: 10_000 } as const;
/** A second identical save inside this window is a double tap or a retry, not a second family. */
const RETRY_WINDOW_MS = 2 * 60_000;

type Tx = Prisma.TransactionClient;
const lock = (tx: Tx, key: string) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;

/** Door staff stop when the door closes; officers do not (./rules.ts officerMayEnter). */
async function openEvent(eventId: unknown, now: Date, staff: boolean) {
  if (typeof eventId !== "string" || !eventId) return null;
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { id: true, status: true, eventDate: true, endDate: true } });
  return event && (staff ? doorIsOpen(event, now) : officerMayEnter(event)) ? event : null;
}

/** Unique per event: the lock serializes the pick until the transaction commits (the unique index backs it). */
async function ticketCode(tx: Tx, eventId: string): Promise<string> {
  await lock(tx, `doorcode:${eventId}`);
  for (let i = 0; i < 50; i++) {
    const code = newTicketCode();
    if (!(await tx.patient.findFirst({ where: { registeredAtEventId: eventId, doorTicketCode: code }, select: { id: true } }))) return code;
  }
  throw new Error("door: no free ticket code");
}

const hasDiagnoses = (input: { diagnoses?: unknown; members?: unknown }) =>
  [input.diagnoses, ...(Array.isArray(input.members) ? (input.members as ({ diagnoses?: unknown } | null)[]).map((m) => m?.diagnoses) : [])]
    .some((d) => (Array.isArray(d) ? d.length > 0 : !!d));

/**
 * The door's adults on top of the usual member rules. An adult who is here confirms now (data and 18+ are required,
 * photos is their own yes or no, and they may state their own diagnoses). An adult who is not here gets the emailed
 * link if there is an address, and is otherwise confirmed by phone later; nobody answers a health question for them.
 */
function readAdults(raw: unknown) {
  const present = new Map<number, PresentAdult>();
  if (!Array.isArray(raw)) return { ok: true as const, members: raw, present };
  const members: unknown[] = [];
  for (let i = 0; i < raw.length; i++) {
    const m = raw[i] as Record<string, unknown> | null;
    if (!m || typeof m !== "object" || !isAdultGroup(String(m.ageGroup))) {
      members.push(m);
      continue;
    }
    if (hasHiddenChars(m.email)) return { ok: false as const, field: "emailHidden" };
    const email = normalizeEmail(m.email);
    if (email && !isValidEmail(email)) return { ok: false as const, field: "members" };
    if (m.presentHere === true) {
      if (m.consentDataAndContact !== true || m.adultAttestation !== true) return { ok: false as const, field: "presentConsent" };
      present.set(i, { email, media: m.consentMedia === true, diagnoses: sanitizeDiagnoses(m.diagnoses) });
      members.push({ ...m, confirmByPhone: true }); // passes the member rules; prepareHousehold writes them as confirmed
    } else {
      if (sanitizeDiagnoses(m.diagnoses).length) return { ok: false as const, field: "absentDiagnoses" };
      members.push({ ...m, email: email ?? "", confirmByPhone: !email });
    }
  }
  return { ok: true as const, members, present };
}

export type RegisterResult =
  | { ok: true; householdId: string; rsvpId: string; partySize: number; callList: string[]; emailed: string[]; repeated: boolean; code: string | null }
  | DoorFail;

export async function registerAtDoor(params: {
  eventId: unknown;
  input: PatientInput & { guests?: unknown; partySize?: unknown; consentSource?: unknown };
  actorId: string;
  canViewPHI: boolean;
  /** A door staff member, not the President or Vice President. */
  staff?: boolean;
  now?: Date;
  /** tests only: runs last inside the transaction (the routes never set it) */
  beforeCommit?: () => void | Promise<void>;
}): Promise<RegisterResult> {
  const now = params.now ?? new Date();
  const event = await openEvent(params.eventId, now, !!params.staff);
  if (!event) return fail("CLOSED");
  if (params.staff && hasDiagnoses(params.input)) return fail("INVALID", "health");
  const canViewPHI = params.canViewPHI && !params.staff;
  const via: Record<string, string> = params.staff ? { via: VIA_DOOR_STAFF } : {};

  // How the consents were given: "paper" (an officer entering a signed form) or "in_person" (the default). Only officers may
  // enter from paper; door staff are always in_person. Patient.source stays "in_person" either way (the household was registered at the event).
  const rawSource = params.input.consentSource;
  if (rawSource != null && rawSource !== "" && rawSource !== "paper" && rawSource !== "in_person") return fail("INVALID", "consentSource");
  if (rawSource === "paper" && params.staff) return fail("INVALID", "consentSource");
  const consentMethod: "paper" | "in_person" = rawSource === "paper" ? "paper" : "in_person";

  const adults = readAdults(params.input.members);
  if (!adults.ok) return fail("INVALID", adults.field);
  const v = validatePatientInput({ ...params.input, members: adults.members }, { requireConsent: true });
  if (!v.ok) return fail("INVALID", v.field);
  const value = canViewPHI ? v.value : { ...v.value, diagnoses: [], members: v.value.members.map((m) => ({ ...m, statedDiagnoses: [] })) };

  // Party size (who came, from the sign-in sheet) is separate from household size. When it is given: at least the household
  // fits, the rest are guests; fewer than the household means the first people listed are the ones who came.
  const householdSize = 1 + value.members.length;
  let guests = Number(params.input.guests ?? 0);
  let attending = value.members.length;
  if (params.input.partySize != null && params.input.partySize !== "") {
    const asked = Number(params.input.partySize);
    if (!Number.isInteger(asked) || asked < 1) return fail("INVALID", "partySize");
    if (asked > MAX_PARTY) return fail("PARTY");
    attending = Math.min(value.members.length, asked - 1);
    guests = asked - 1 - attending;
  }
  if (!Number.isInteger(guests) || guests < 0 || guests > MAX_GUESTS) return fail("INVALID", "guests");
  const partySize = 1 + attending + guests;
  if (partySize > MAX_PARTY || householdSize > MAX_PARTY) return fail("PARTY");

  // only people who may see health information may enter it
  if (!canViewPHI) adults.present.forEach((a) => (a.diagnoses = []));

  const household = prepareHousehold(value, {
    source: "in_person", method: consentMethod, recordedByBoardUserId: params.actorId, registeredAtEventId: event.id, presentAdults: adults.present,
  });
  const duplicateOfId = await findDuplicateRootId(value.email, value.phone);

  const saved = await prisma.$transaction(async (tx) => {
    await lock(tx, `door:${event.id}:${value.firstName}:${value.lastName}:${value.email ?? ""}:${value.phone ?? ""}`.toLowerCase());
    const again = await tx.patient.findFirst({
      where: {
        registeredAtEventId: event.id, email: value.email, createdAt: { gte: new Date(Date.now() - RETRY_WINDOW_MS) },
        contactProfile: { firstName: value.firstName, lastName: value.lastName, phone: value.phone },
      },
      select: { id: true, doorTicketCode: true, rsvps: { where: { eventId: event.id }, select: { id: true, attendeeCount: true } } },
    });
    if (again?.rsvps[0]) return { householdId: again.id, rsvpId: again.rsvps[0].id, partySize: again.rsvps[0].attendeeCount, repeated: true, code: again.doorTicketCode };

    const householdId = await household.write(tx, duplicateOfId);
    const code = params.staff ? await ticketCode(tx, event.id) : null;
    if (code) await tx.patient.update({ where: { id: householdId }, data: { healthPendingAt: new Date(), doorTicketCode: code } });

    const sel: AttendeeSelection = { primary: true, memberIds: household.memberIds.slice(0, attending), guests };
    const { data } = newRsvpData({ partySize, source: "manual", attendanceType: "in_person" });
    const rsvp = await writeRsvp(tx, { existingId: null, eventId: event.id, patientId: householdId, data: { ...data, reminderSent: true }, sel });
    const invitation = await tx.invitation.create({
      data: { eventId: event.id, patientId: householdId, tokenHash: hashToken(generateToken()), status: "rsvp_yes", origin: "manual", attendanceType: "in_person" },
    });

    const who = { actorType: "board" as const, actorPatientId: params.actorId };
    await audit({
      ...who, action: AuditAction.PATIENT_CREATED, resourceType: "Patient", resourceId: householdId,
      details: `Registered in person with ${value.members.length} household member(s)${duplicateOfId ? " (possible duplicate flagged)" : ""}`,
      changes: { householdId, eventId: event.id, source: "in_person", confirmedInPerson: adults.present.size, consentMethod, partySize, ...via },
    }, tx);
    await audit({
      ...who, action: AuditAction.REVIEW_STATUS_CHANGED, resourceType: "Patient", resourceId: householdId,
      details: "Review status (new) -> approved: registered in person",
      changes: { householdId, from: null, status: "approved", reasonCode: null, via: params.staff ? VIA_DOOR_STAFF : "in_person", eventId: event.id },
    }, tx);
    await audit({
      ...who, action: AuditAction.RSVP_CREATED, resourceType: "Rsvp", resourceId: rsvp.id,
      details: `RSVP yes at the door, party of ${partySize}`, changes: { eventId: event.id, householdId, invitationId: invitation.id, partySize, ...via },
    }, tx);
    // a household that did not exist a moment ago has no invitation of its own: the gate would have refused it
    await audit({
      ...who, action: AuditAction.RSVP_APPROVAL_OVERRIDDEN, resourceType: "Rsvp", resourceId: rsvp.id,
      details: "Board entered an RSVP past the review gate (NOT_INVITED)", changes: { eventId: event.id, householdId, code: "NOT_INVITED", ...via },
    }, tx);
    await params.beforeCommit?.();
    return { householdId, rsvpId: rsvp.id, partySize, repeated: false, code };
  }, TX);

  // after the commit: the only email the door sends (adults who are not here and have an address)
  if (!saved.repeated) await sendMemberConfirmations(saved.householdId, value.firstName, value.language, household.invites);

  const pending = await prisma.householdMember.findMany({
    where: { patientId: saved.householdId, status: "pending" }, select: { firstName: true, lastName: true, email: true, confirmByPhone: true }, orderBy: { createdAt: "asc" },
  });
  const name = (m: { firstName: string | null; lastName: string | null }) => [m.firstName, m.lastName ?? value.lastName].filter(Boolean).join(" ");
  return { ok: true, ...saved, callList: pending.filter((m) => m.confirmByPhone).map(name), emailed: pending.filter((m) => m.email).map(name) };
}

/**
 * "Add RSVP for this family": a household already on file, at the door. Ignores the deadline, capacity, invitation and
 * review rules (audited); the review status is left as it is. One transaction: the RSVP (in person, no reminder),
 * who is here, the invitation row (one the board removed stays removed) and an open request, if any.
 */
export async function rsvpAtDoor(params: {
  eventId: unknown;
  householdId: unknown;
  selection: unknown;
  actorId: string;
  /** Set for a door staff member (./audit.ts). */
  via?: string;
  now?: Date;
  /** tests only */
  beforeCommit?: () => void | Promise<void>;
}): Promise<{ ok: true; rsvpId: string; partySize: number; created: boolean } | DoorFail> {
  const event = await openEvent(params.eventId, params.now ?? new Date(), params.via === VIA_DOOR_STAFF);
  if (!event) return fail("CLOSED");
  const household = typeof params.householdId === "string" ? await prisma.patient.findFirst({ where: { AND: [PATIENT_ONLY, { id: params.householdId }] }, select: { id: true } }) : null;
  if (!household) return fail("NOT_FOUND");
  const patientId = household.id;

  const members = await selectableMembers(patientId);
  const sel = parseSelection(params.selection, members.map((m) => m.id));
  if (!sel) {
    const raw = params.selection as { primary?: unknown; memberIds?: unknown; guests?: unknown } | null;
    const asked = (raw?.primary === true ? 1 : 0) + (Array.isArray(raw?.memberIds) ? raw.memberIds.length : 0) + Number(raw?.guests ?? 0);
    return asked > MAX_PARTY ? fail("PARTY") : fail("INVALID", "selection");
  }

  // asked outside the transaction (it reads committed rows only), recorded inside it
  const gate = await rsvpGate(event.id, patientId);

  const saved = await prisma.$transaction(async (tx) => {
    await lock(tx, `door:${event.id}:${patientId}`);
    const existing = await tx.rsvp.findUnique({ where: { eventId_patientId: { eventId: event.id, patientId } }, include: { attendees: true } });
    const active = existing && !existing.cancelledAt ? existing : null;
    // someone already checked in stays on the RSVP, ticked or not
    const here = (active?.attendees ?? []).filter((a) => a.checkedInAt);
    const kept: AttendeeSelection = {
      primary: sel.primary || here.some((a) => a.isPrimary),
      memberIds: Array.from(new Set([...sel.memberIds, ...here.flatMap((a) => (a.householdMemberId ? [a.householdMemberId] : []))])),
      guests: sel.guests,
    };
    const partySize = selectionTotal(kept);

    let rsvpId: string;
    if (active) {
      await applyAttendees(tx, active.id, kept);
      await tx.rsvp.update({ where: { id: active.id }, data: { attendanceType: "in_person", reminderSent: true } });
      rsvpId = active.id;
    } else {
      const { data } = newRsvpData({ partySize, source: "manual", attendanceType: "in_person" });
      rsvpId = (await writeRsvp(tx, { existingId: existing?.id ?? null, eventId: event.id, patientId, data: { ...data, reminderSent: true }, sel: kept })).id;
    }

    const invitation = await tx.invitation.findUnique({ where: { eventId_patientId: { eventId: event.id, patientId } }, select: { id: true, status: true } });
    let invitationId: string | null = null;
    if (!invitation) {
      invitationId = (await tx.invitation.create({
        data: { eventId: event.id, patientId, tokenHash: hashToken(generateToken()), status: "rsvp_yes", origin: "manual", attendanceType: "in_person" },
      })).id;
    } else if (invitation.status !== "removed") {
      await tx.invitation.update({ where: { id: invitation.id }, data: { status: "rsvp_yes", attendanceType: "in_person" } });
      invitationId = invitation.id;
    }

    const who = { actorType: "board" as const, actorPatientId: params.actorId };
    const via: Record<string, string> = params.via ? { via: params.via } : {};
    for (const req of await tx.rsvpRequest.findMany({ where: { eventId: event.id, patientId, status: { in: [...OPEN_STATUSES] } }, select: { id: true, status: true, invitationId: true } })) {
      // one request per invitation (unique): an earlier request may already hold it
      const free = invitationId && !(await tx.rsvpRequest.findFirst({ where: { invitationId, id: { not: req.id } }, select: { id: true } }));
      await tx.rsvpRequest.update({
        where: { id: req.id },
        data: { status: "confirmed_in_person", decidedByPatientId: params.actorId, decidedAt: new Date(), rsvpId, ...(free ? { invitationId } : {}) },
      });
      await audit({
        ...who, action: AuditAction.RSVP_REQUEST_CONFIRMED, resourceType: "RsvpRequest", resourceId: req.id,
        details: "RSVP request confirmed in_person at the door",
        changes: { eventId: event.id, householdId: patientId, requestId: req.id, rsvpId, attendanceType: "in_person", partySize, from: req.status, ...via },
      }, tx);
    }

    await audit({
      ...who, action: active ? AuditAction.RSVP_UPDATED : AuditAction.RSVP_CREATED, resourceType: "Rsvp", resourceId: rsvpId,
      details: active ? `Updated at the door, party of ${partySize}` : `RSVP yes at the door, party of ${partySize}`,
      changes: { eventId: event.id, householdId: patientId, partySize, ...(active ? { from: active.attendanceType } : {}), ...via },
    }, tx);
    if (!active && !gate.ok) {
      await audit({
        ...who, action: AuditAction.RSVP_APPROVAL_OVERRIDDEN, resourceType: "Rsvp", resourceId: rsvpId,
        details: `Board entered an RSVP past the review gate (${gate.code})`, changes: { eventId: event.id, householdId: patientId, code: gate.code, ...via },
      }, tx);
    }
    await params.beforeCommit?.();
    return { rsvpId, partySize, created: !active };
  }, TX);

  return { ok: true, ...saved };
}

/** Ids from a request body, trimmed. */
export const doorId = (v: unknown) => cleanText(v, 64);
