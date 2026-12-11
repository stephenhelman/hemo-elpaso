/**
 * Registration at the door. Run: npm run check:door   (db-guard refuses production; uses the DEV database)
 *
 *  - the door window: until the later of the event's end or midnight El Paso time on its last day; published only
 *  - one transaction: household, members, consents, approval, RSVP, attendees, invitation, open request, audit rows;
 *    a failure leaves nothing behind
 *  - the only email: the normal confirmation to an adult who is not there and has an address
 *  - a family on file: in person, reminder off, deadline / capacity / review ignored, removed invitation stays removed
 *  - search (accents, every word, members, phone digits) and the duplicate warning
 *  - 30 people per party everywhere
 * It creates throw-away rows (tagged) and deletes them. Emails are captured, never sent.
 */
import "./_load-env";
import "./_react-global";
import assert from "node:assert/strict";
import { test, before, after } from "node:test";
import { prisma } from "../src/lib/db";
import { clearEmailOutbox, emailOutbox } from "../src/lib/email/send";
import { registerAtDoor, rsvpAtDoor } from "../src/lib/door/register";
import { doorFamily, findPossibleDuplicates, searchFamilies } from "../src/lib/door/search";
import { doorClosesAt, doorIsOpen, eventHasEnded } from "../src/lib/rsvp/window";
import { rsvpYes } from "../src/lib/rsvp/actions";
import { MAX_PARTY, parseSelection } from "../src/lib/rsvp/attendees";
import { checkInRsvp, MAX_HEADCOUNT } from "../src/lib/checkin";
import { mergePeople } from "../src/lib/identity/merge";
import { phoneConfirmMember } from "../src/lib/households/confirm";
import { siteWallTimeToUtc } from "../src/lib/datetime";
import { CONSENT_TEXT_VERSION } from "../src/content/consent";
import { generateToken, hashToken } from "../src/lib/tokens";

const DAY = 864e5;
const stamp = Date.now();
const tag = `door${stamp}`;
const patients: string[] = [];
const events: string[] = [];
const em = (n: string) => `${tag}.${n}@example.org`;
const phone = (n: number) => `+1915${String((stamp + n * 7919) % 1e7).padStart(7, "0")}`;

let officer = "";
let officerEmail = "";
let ev = "";

async function event(slug: string, o: { status?: string; start?: Date; end?: Date | null; maxCapacity?: number; rsvpDeadline?: Date } = {}) {
  const e = await prisma.event.create({
    data: { slug: `${tag}-${slug}`, titleEn: `Door ${slug}`, titleEs: `Puerta ${slug}`, eventDate: o.start ?? new Date(stamp + 3 * DAY), endDate: o.end ?? null, location: "X", status: o.status ?? "published", maxCapacity: o.maxCapacity, rsvpDeadline: o.rsvpDeadline, allowUninvitedRequests: true },
  });
  events.push(e.id);
  return e.id;
}

async function household(name: string, o: { last?: string; reviewStatus?: string; phone?: string | null; email?: string | null; line1?: string; members?: { firstName: string; lastName?: string | null; email?: string; ageGroup?: string }[] } = {}) {
  const p = await prisma.patient.create({
    data: {
      email: o.email === undefined ? em(name) : o.email, role: "patient", source: "web", reviewStatus: o.reviewStatus ?? "pending_review", familySize: 1 + (o.members?.length ?? 0),
      contactProfile: { create: { firstName: name, lastName: o.last ?? tag, phone: o.phone ?? null, ...(o.line1 ? { addressLine1: o.line1, city: "El Paso", state: "TX", zipCode: "79901" } : {}) } },
      householdMembers: { create: (o.members ?? []).map((m) => ({ firstName: m.firstName, lastName: m.lastName ?? null, relationship: "child", ageGroup: m.ageGroup ?? "6_12", status: "not_required", email: m.email ?? null })) },
    },
    include: { householdMembers: { orderBy: { createdAt: "asc" } } },
  });
  patients.push(p.id);
  return p;
}

before(async () => {
  officerEmail = em("officer").replace("@example.org", "@hemoelpaso.org");
  const p = await prisma.patient.create({
    data: { email: officerEmail, role: "board", reviewStatus: "approved", contactProfile: { create: { firstName: "Door", lastName: "Officer" } } },
  });
  officer = p.id;
  patients.push(p.id);
  ev = await event("main");
});

after(async () => {
  const mine = (await prisma.patient.findMany({ where: { OR: [{ id: { in: patients } }, { registeredByPatientId: officer }, { email: { startsWith: tag } }] }, select: { id: true } })).map((p) => p.id);
  const rsvps = (await prisma.rsvp.findMany({ where: { eventId: { in: events } }, select: { id: true } })).map((r) => r.id);
  await prisma.auditLog.deleteMany({ where: { OR: [{ patientId: { in: mine } }, { resourceId: { in: [...mine, ...rsvps] } }] } });
  await prisma.emailLog.deleteMany({ where: { patientId: { in: mine } } });
  await prisma.event.deleteMany({ where: { id: { in: events } } });
  await prisma.patient.deleteMany({ where: { id: { in: mine } } });
  await prisma.$disconnect();
});

const newFamily = (n: string, over: Record<string, unknown> = {}) => ({
  firstName: "Rosa", lastName: `${tag}${n}`, email: em(n), phone: phone(n.length + 11), address: { line1: `${n.length}00 Door St`, city: "El Paso", state: "TX", zip: "79901" },
  language: "es", familySize: 6, diagnoses: ["hemophilia_a"],
  members: [
    { firstName: "Aqui", relationship: "spouse_partner", ageGroup: "18_plus", email: "", presentHere: true, consentDataAndContact: true, consentMedia: true, adultAttestation: true, diagnoses: ["hemophilia_b"] },
    { firstName: "Correo", relationship: "parent", ageGroup: "18_plus", email: em(`${n}.away`), presentHere: false },
    { firstName: "Llamar", relationship: "sibling", ageGroup: "18_plus", email: "", presentHere: false },
    { firstName: "Nina", relationship: "child", ageGroup: "6_12", diagnoses: ["von_willebrand"] },
    { firstName: "Nino", relationship: "child", ageGroup: "0_5", diagnoses: [] },
  ],
  attestation: true, consentDataAndContact: true, consentMedia: false, consentSms: true, consentNewsletter: false, phoneCanText: true,
  ...over,
});
const register = (input: Record<string, unknown>, o: { eventId?: string; beforeCommit?: () => void; now?: Date; staff?: boolean } = {}) =>
  registerAtDoor({ eventId: o.eventId ?? ev, input: input as never, actorId: officer, canViewPHI: true, staff: o.staff, now: o.now, beforeCommit: o.beforeCommit });

test("door window: the later of the event's end or midnight El Paso time on its last day; published only", async () => {
  const morning = { eventDate: siteWallTimeToUtc(2027, 3, 6, 9), endDate: siteWallTimeToUtc(2027, 3, 6, 12), status: "published" };
  assert.equal(doorClosesAt(morning).getTime(), siteWallTimeToUtc(2027, 3, 7).getTime());
  assert.ok(eventHasEnded(morning, siteWallTimeToUtc(2027, 3, 6, 15)), "the public pages call it over");
  assert.ok(doorIsOpen(morning, siteWallTimeToUtc(2027, 3, 6, 23, 59)));
  assert.ok(!doorIsOpen(morning, siteWallTimeToUtc(2027, 3, 7, 0, 1)));
  assert.ok(doorIsOpen(morning, siteWallTimeToUtc(2027, 3, 1)), "no lower bound");
  assert.ok(!doorIsOpen({ ...morning, status: "draft" }, siteWallTimeToUtc(2027, 3, 6, 10)));
  const evening = { eventDate: siteWallTimeToUtc(2027, 3, 6, 18), endDate: null }; // start + 12h = 6 AM next day
  assert.equal(doorClosesAt(evening).getTime(), siteWallTimeToUtc(2027, 3, 7, 6).getTime(), "the later of the two");
  const twoDays = { eventDate: siteWallTimeToUtc(2027, 3, 6, 9), endDate: siteWallTimeToUtc(2027, 3, 7, 12) };
  assert.equal(doorClosesAt(twoDays).getTime(), siteWallTimeToUtc(2027, 3, 8).getTime());
  assert.equal(doorClosesAt({ eventDate: siteWallTimeToUtc(2027, 3, 13, 9), endDate: null }).getTime(), siteWallTimeToUtc(2027, 3, 14).getTime(), "the night DST starts");

  clearEmailOutbox();
  const gone = await event("gone", { start: new Date(stamp - 3 * DAY) });
  const draft = await event("draft", { status: "draft" });
  // the closed door stops door staff; the President and Vice President are not held to it (check:door-staff)
  for (const [eventId, staff] of [[gone, true], [draft, false], ["nope", false]] as const) {
    const r = await register(newFamily("closed", { diagnoses: [], members: [] }), { eventId, staff });
    assert.deepEqual([r.ok, !r.ok && r.code], [false, "CLOSED"]);
    const h = await household(`closed${events.length}${eventId.slice(0, 4)}`);
    const a = await rsvpAtDoor({ eventId, householdId: h.id, selection: { primary: true, memberIds: [], guests: 0 }, actorId: officer, via: staff ? "door_staff" : undefined });
    assert.deepEqual([a.ok, !a.ok && a.code], [false, "CLOSED"]);
  }
  assert.equal(await prisma.patient.count({ where: { contactProfile: { lastName: `${tag}closed` } } }), 0);
  assert.equal(emailOutbox().length, 0);
});

test("a new family: everything in one save, approved, in person, witnessed; one email, to the absent adult with an address", async () => {
  clearEmailOutbox();
  const input = newFamily("new");
  const r = await register(input);
  assert.ok(r.ok, JSON.stringify(r));
  patients.push(r.householdId);
  assert.equal(r.partySize, 6);
  assert.deepEqual(r.callList, [`Llamar ${tag}new`]);
  assert.deepEqual(r.emailed, [`Correo ${tag}new`]);
  assert.deepEqual(emailOutbox().map((e) => [e.kind, e.to]), [["MEMBER_CONFIRMATION", em("new.away")]]);
  assert.ok(!/willebrand|hemophilia_a|(hemophilia|hemofilia) a\b|diagnos/i.test(emailOutbox()[0].html), "no diagnosis in the email");

  const p = await prisma.patient.findUniqueOrThrow({
    where: { id: r.householdId },
    include: { householdMembers: { include: { consentRecords: true } }, consentRecords: true, rsvps: { include: { attendees: true } }, invitations: true },
  });
  assert.deepEqual([p.source, p.reviewStatus, p.reviewedByPatientId, p.registeredByPatientId, p.registeredAtEventId], ["in_person", "approved", officer, officer, ev]);
  assert.deepEqual([p.preferredLanguage, p.familySize, p.phoneCanText], ["es", 6, true]);
  assert.deepEqual([...p.primaryDiagnoses], ["hemophilia_a"]);
  assert.deepEqual([...p.statedDiagnoses].sort(), ["hemophilia_a", "hemophilia_b", "von_willebrand"], "the present adult's own answer counts for the household (matching reads this)");
  assert.ok(p.consentRecords.every((c) => c.method === "in_person" && c.recordedByBoardUserId === officer && c.textVersion === CONSENT_TEXT_VERSION));
  assert.deepEqual(p.consentRecords.map((c) => `${c.type}:${c.granted}`).sort(), ["age_guardian_attestation:true", "data_and_contact:true", "media:false", "newsletter:false", "sms:true"]);

  const by = (n: string) => p.householdMembers.find((m) => m.firstName === n)!;
  assert.deepEqual([by("Aqui").status, !!by("Aqui").confirmedAt, by("Aqui").confirmTokenHash, by("Aqui").confirmByPhone], ["confirmed", true, null, false]);
  assert.deepEqual(by("Aqui").consentRecords.map((c) => `${c.type}:${c.granted}:${c.method}:${c.recordedByBoardUserId === officer}`).sort(), ["adult_attestation:true:in_person:true", "data_and_contact:true:in_person:true", "media:true:in_person:true"]);
  assert.deepEqual(by("Aqui").statedDiagnoses, ["hemophilia_b"]);
  assert.deepEqual([by("Correo").statedDiagnoses, by("Llamar").statedDiagnoses], [[], []]);
  assert.deepEqual([by("Correo").status, !!by("Correo").confirmTokenHash, by("Correo").confirmByPhone], ["pending", true, false]);
  assert.deepEqual([by("Llamar").status, by("Llamar").confirmTokenHash, by("Llamar").confirmByPhone], ["pending", null, true]);
  assert.deepEqual([by("Correo").consentRecords.length, by("Llamar").consentRecords.length], [0, 0]);
  assert.equal(by("Nina").status, "not_required");

  const [rsvp] = p.rsvps;
  assert.deepEqual([rsvp.id, rsvp.attendeeCount, rsvp.attendanceType, rsvp.reminderSent, rsvp.status, rsvp.source], [r.rsvpId, 6, "in_person", true, "confirmed", "manual"]);
  assert.ok(rsvp.checkInTokenHash && rsvp.checkInTokenEnc);
  assert.equal(rsvp.attendees.length, 6);
  assert.equal(await prisma.checkIn.count({ where: { patientId: p.id } }), 0, "the door never checks anyone in");
  assert.deepEqual(p.invitations.map((i) => [i.origin, i.status, i.attendanceType, i.sentAt]), [["manual", "rsvp_yes", "in_person", null]]);

  const audits = await prisma.auditLog.findMany({ where: { resourceId: { in: [p.id, r.rsvpId] } } });
  assert.deepEqual(audits.map((a) => a.action).sort(), ["PATIENT_CREATED", "REVIEW_STATUS_CHANGED", "RSVP_APPROVAL_OVERRIDDEN", "RSVP_CREATED"]);
  assert.ok(audits.every((a) => a.actorType === "board" && a.patientId === officer));
  const text = JSON.stringify(audits.map((a) => [a.details, a.changes]));
  assert.ok(!/@|hemophilia|willebrand|Rosa/i.test(text), "ids and codes only");

  // the call-to-confirm adult is confirmed with the existing action
  assert.ok(await phoneConfirmMember(by("Llamar").id, p.id, officer, { consentMedia: false }));

  // the same save again (double tap, retry): same household, no second email
  const again = await register(input);
  assert.ok(again.ok && again.repeated && again.householdId === r.householdId && again.rsvpId === r.rsvpId, JSON.stringify(again));
  assert.equal(await prisma.patient.count({ where: { email: em("new") } }), 1);
  assert.equal(emailOutbox().length, 1);
});

test("rules: a present adult must agree, data consent and 18+ are required, and nothing is saved otherwise", async () => {
  clearEmailOutbox();
  const base = newFamily("rules");
  const cases: [Record<string, unknown>, string][] = [
    [{ members: [{ ...base.members[0], consentDataAndContact: false }, ...base.members.slice(1)] }, "presentConsent"],
    [{ members: [{ ...base.members[0], adultAttestation: false }, ...base.members.slice(1)] }, "presentConsent"],
    [{ members: [base.members[0], { ...base.members[1], email: "not-an-email" }, ...base.members.slice(2)] }, "members"],
    [{ consentDataAndContact: false }, "consentDataAndContact"],
    [{ attestation: false }, "attestation"],
    [{ email: "", phone: "" }, "contact"],
    [{ guests: 11 }, "guests"],
    [{ familySize: 13, members: Array.from({ length: 12 }, () => base.members[3]) }, "familySize"],
  ];
  for (const [over, field] of cases) {
    const r = await register({ ...base, ...over });
    assert.ok(!r.ok && r.code === "INVALID" && r.field === field, `${field}: ${JSON.stringify(r)}`);
  }
  assert.equal(await prisma.patient.count({ where: { email: em("rules") } }), 0);
  assert.equal(emailOutbox().length, 0);

  const noPhi = await registerAtDoor({ eventId: ev, input: newFamily("nophi") as never, actorId: officer, canViewPHI: false });
  assert.ok(noPhi.ok);
  const p = await prisma.patient.findUniqueOrThrow({ where: { id: noPhi.householdId }, select: { statedDiagnoses: true, householdMembers: { select: { statedDiagnoses: true } } } });
  assert.deepEqual([p.statedDiagnoses, p.householdMembers.flatMap((m) => m.statedDiagnoses)], [[], []], "without canViewPHI no diagnosis is stored, the present adult's included");
});

test("an adult's diagnoses: a present adult's is saved and matches the household to a targeted event; an absent adult's is refused", async () => {
  clearEmailOutbox();
  const base = newFamily("dx", { diagnoses: [], familySize: 2 });
  const adult = { firstName: "Solo", relationship: "spouse_partner", ageGroup: "18_plus", email: "", diagnoses: ["hemophilia_b"] };

  for (const email of ["", em("dx.away")]) {
    const r = await register({ ...base, members: [{ ...adult, email, presentHere: false }] });
    assert.ok(!r.ok && r.code === "INVALID" && r.field === "absentDiagnoses", JSON.stringify(r));
  }
  assert.equal(await prisma.patient.count({ where: { email: em("dx") } }), 0, "nothing saved");
  assert.equal(emailOutbox().length, 0);

  const r = await register({ ...base, members: [{ ...adult, presentHere: true, consentDataAndContact: true, adultAttestation: true }] });
  assert.ok(r.ok, JSON.stringify(r));
  const p = await prisma.patient.findUniqueOrThrow({ where: { id: r.householdId }, include: { householdMembers: { include: { consentRecords: true } } } });
  assert.deepEqual([p.primaryDiagnoses, p.statedDiagnoses, p.householdMembers[0].statedDiagnoses], [[], ["hemophilia_b"], ["hemophilia_b"]]);
  assert.ok(p.householdMembers[0].consentRecords.every((c) => c.method === "in_person" && c.recordedByBoardUserId === officer), "given in person by that adult, with the witness");
  // the rule event matching and invitations use
  assert.equal(await prisma.patient.count({ where: { id: p.id, statedDiagnoses: { hasSome: ["hemophilia_b"] } } }), 1);
  const audits = await prisma.auditLog.findMany({ where: { resourceId: { in: [p.id, r.rsvpId] } } });
  assert.ok(!/hemophilia/i.test(JSON.stringify(audits.map((a) => [a.details, a.changes]))), "no diagnosis in the audit log");
  assert.equal(emailOutbox().length, 0);
});

test("a failure leaves nothing behind and sends nothing (new family)", async () => {
  clearEmailOutbox();
  await assert.rejects(register(newFamily("rollback"), { beforeCommit: () => { throw new Error("boom"); } }), /boom/);
  assert.equal(await prisma.patient.count({ where: { email: em("rollback") } }), 0);
  assert.equal(await prisma.contactProfile.count({ where: { lastName: `${tag}rollback` } }), 0);
  assert.equal(await prisma.householdMember.count({ where: { email: em("rollback.away") } }), 0);
  assert.equal(emailOutbox().length, 0);
});

async function onFile(name: string, o: { invitation?: "removed" | "sent" | null; virtualRsvp?: boolean; request?: boolean; eventId: string }) {
  const h = await household(name, { members: [{ firstName: "Uno" }, { firstName: "Dos" }] });
  if (o.invitation) {
    await prisma.invitation.create({ data: { eventId: o.eventId, patientId: h.id, tokenHash: hashToken(generateToken()), status: o.invitation, origin: "matched", attendanceType: "virtual", ...(o.invitation === "removed" ? { removedAt: new Date() } : { sentAt: new Date() }) } });
  }
  if (o.virtualRsvp) await prisma.rsvp.create({ data: { eventId: o.eventId, patientId: h.id, attendeeCount: 1, attendanceType: "virtual", attendees: { create: [{ isPrimary: true }] } } });
  if (o.request) await prisma.rsvpRequest.create({ data: { eventId: o.eventId, patientId: h.id, source: "modal", status: "pending", selPrimary: true, selMemberIds: [], selGuests: 0, partySize: 1 } });
  return { h, all: { primary: true, memberIds: h.householdMembers.map((m) => m.id), guests: 1 } };
}

test("a family on file: capacity, deadline and review ignored (audited); the open request is confirmed; review status unchanged; no email", async () => {
  clearEmailOutbox();
  const full = await event("full", { maxCapacity: 1, rsvpDeadline: new Date(stamp - DAY) });
  const { h, all } = await onFile("pending", { eventId: full, request: true });

  await assert.rejects(rsvpAtDoor({ eventId: full, householdId: h.id, selection: all, actorId: officer, beforeCommit: () => { throw new Error("boom"); } }), /boom/);
  assert.equal(await prisma.rsvp.count({ where: { patientId: h.id } }), 0, "rolled back");
  assert.equal(await prisma.invitation.count({ where: { patientId: h.id } }), 0);
  assert.equal((await prisma.rsvpRequest.findFirstOrThrow({ where: { patientId: h.id } })).status, "pending");

  const r = await rsvpAtDoor({ eventId: full, householdId: h.id, selection: all, actorId: officer });
  assert.ok(r.ok && r.created && r.partySize === 4, JSON.stringify(r));
  const rsvp = await prisma.rsvp.findUniqueOrThrow({ where: { id: r.rsvpId } });
  assert.deepEqual([rsvp.attendanceType, rsvp.reminderSent, rsvp.attendeeCount, rsvp.guestCount], ["in_person", true, 4, 1]);
  const inv = await prisma.invitation.findUniqueOrThrow({ where: { eventId_patientId: { eventId: full, patientId: h.id } } });
  assert.deepEqual([inv.origin, inv.status, inv.sentAt], ["manual", "rsvp_yes", null]);
  const req = await prisma.rsvpRequest.findFirstOrThrow({ where: { patientId: h.id } });
  assert.deepEqual([req.status, req.rsvpId, req.invitationId, req.decidedByPatientId], ["confirmed_in_person", r.rsvpId, inv.id, officer]);
  assert.equal((await prisma.patient.findUniqueOrThrow({ where: { id: h.id } })).reviewStatus, "pending_review");
  const actions = (await prisma.auditLog.findMany({ where: { resourceId: { in: [r.rsvpId, req.id] } } })).map((a) => a.action).sort();
  assert.deepEqual(actions, ["RSVP_APPROVAL_OVERRIDDEN", "RSVP_CREATED", "RSVP_REQUEST_CONFIRMED"]);
  assert.equal(emailOutbox().length, 0);
});

test("an existing virtual RSVP switches to in person; someone checked in stays; the invitation follows", async () => {
  clearEmailOutbox();
  const { h, all } = await onFile("virtual", { eventId: ev, invitation: "sent", virtualRsvp: true });
  const r = await rsvpAtDoor({ eventId: ev, householdId: h.id, selection: all, actorId: officer });
  assert.ok(r.ok && !r.created && r.partySize === 4, JSON.stringify(r));
  let rsvp = await prisma.rsvp.findUniqueOrThrow({ where: { id: r.rsvpId }, include: { attendees: true } });
  assert.deepEqual([rsvp.attendanceType, rsvp.reminderSent, rsvp.attendeeCount], ["in_person", true, 4]);
  const inv = await prisma.invitation.findUniqueOrThrow({ where: { eventId_patientId: { eventId: ev, patientId: h.id } } });
  assert.deepEqual([inv.status, inv.attendanceType, inv.origin], ["rsvp_yes", "in_person", "matched"]);

  assert.ok((await checkInRsvp({ rsvpId: r.rsvpId, eventId: ev, attendeeIds: [rsvp.attendees.find((a) => a.isPrimary)!.id], guests: 0, admin: { id: officer, email: officerEmail } })).ok);
  const less = await rsvpAtDoor({ eventId: ev, householdId: h.id, selection: { primary: false, memberIds: [], guests: 2 }, actorId: officer });
  assert.ok(less.ok && less.partySize === 3, "the checked-in primary is kept");
  rsvp = await prisma.rsvp.findUniqueOrThrow({ where: { id: r.rsvpId }, include: { attendees: true } });
  assert.deepEqual(rsvp.attendees.map((a) => [a.isPrimary, !!a.checkedInAt]), [[true, true]]);
  assert.equal(emailOutbox().length, 0);
});

test("an invitation the board removed stays removed; the RSVP is still created", async () => {
  const { h, all } = await onFile("removed", { eventId: ev, invitation: "removed", request: true });
  const r = await rsvpAtDoor({ eventId: ev, householdId: h.id, selection: all, actorId: officer });
  assert.ok(r.ok && r.created);
  const inv = await prisma.invitation.findUniqueOrThrow({ where: { eventId_patientId: { eventId: ev, patientId: h.id } } });
  assert.equal(inv.status, "removed");
  const req = await prisma.rsvpRequest.findFirstOrThrow({ where: { patientId: h.id } });
  assert.deepEqual([req.status, req.invitationId], ["confirmed_in_person", null]);
});

test("search: every word, accents ignored, household members, phone digits; display fields only", async () => {
  const number = phone(500);
  const h = await household("María José", { last: `Núñez${tag}`, phone: number, members: [{ firstName: "Sofía" }, { firstName: "Andrés", lastName: `Ortega${tag}` }] });
  const ids = async (q: string) => (await searchFamilies(ev, q)).map((f) => f.id);
  for (const q of [`maria nunez${tag}`, `Nunez${tag} María`, `JOSÉ núñez${tag}`, number.slice(-7), `(${number.slice(2, 5)}) ${number.slice(5, 8)}-${number.slice(8)}`]) {
    assert.ok((await ids(q)).includes(h.id), q);
  }
  const [viaChild] = (await searchFamilies(ev, `sofia nunez${tag}`)).filter((f) => f.id === h.id);
  assert.equal(viaChild.member, `Sofía Núñez${tag}`, "a member without a last name carries the family's");
  assert.ok((await ids(`andres ortega${tag}`)).includes(h.id));
  assert.deepEqual(await ids(`maria ortega${tag}`), [], "all words belong to one person");
  assert.deepEqual(await ids("m"), []);
  assert.deepEqual(await ids("12"), []);
  assert.ok(!(await ids(`Door Officer`)).includes(officer), "a board record without a household is not a family");

  await rsvpAtDoor({ eventId: ev, householdId: h.id, selection: { primary: true, memberIds: [], guests: 0 }, actorId: officer });
  const found = (await searchFamilies(ev, `nunez${tag}`)).find((f) => f.id === h.id)!;
  assert.deepEqual([found.size, found.rsvp], [3, { partySize: 1, virtual: false }]);
  const detail = (await doorFamily(ev, h.id))!;
  assert.deepEqual(detail.options.map((o) => o.label), ["Sofía", "Andrés"]);
  assert.ok(!/diagnos/i.test(JSON.stringify([found, detail])));
});

test("duplicate warning: email (members' too), phone, or name at the same address; nothing otherwise", async () => {
  const number = phone(900);
  const h = await household("Dupé", { phone: number, line1: "742 Evergreen Terrace", members: [{ firstName: "Adulta", email: em("dup.member"), ageGroup: "18_plus" }] });
  const reasons = async (input: object) => (await findPossibleDuplicates(ev, input)).find((d) => d.id === h.id)?.reasons ?? [];
  assert.deepEqual(await reasons({ email: ` ${em("Dupé").toUpperCase()} ` }), ["email"]);
  assert.deepEqual(await reasons({ email: em("dup.member") }), ["email"]);
  assert.deepEqual(await reasons({ members: [{ email: em("dup.member") }] }), ["email"]);
  assert.deepEqual(await reasons({ phone: number.slice(2) }), ["phone"]);
  assert.deepEqual(await reasons({ firstName: "dupe", lastName: tag.toUpperCase(), address: { line1: "742  evergreen terrace", zip: "79901" } }), ["name_address"]);
  assert.deepEqual(await reasons({ firstName: "Dupe", lastName: tag, address: { line1: "9 Other Road", zip: "79901" } }), []);
  assert.deepEqual(await reasons({ firstName: "Otra", lastName: tag, address: { line1: "742 Evergreen Terrace", zip: "79901" } }), []);
  assert.deepEqual(await reasons({}), []);
});

test("30 people per party everywhere", async () => {
  assert.deepEqual([MAX_PARTY, MAX_HEADCOUNT], [30, 30]);
  const h = await household("big", { members: Array.from({ length: 30 }, (_, i) => ({ firstName: `M${i}` })) });
  const memberIds = h.householdMembers.map((m) => m.id);
  assert.equal(parseSelection({ primary: true, memberIds, guests: 0 }, memberIds), null);
  const over = await rsvpAtDoor({ eventId: ev, householdId: h.id, selection: { primary: true, memberIds, guests: 0 }, actorId: officer });
  assert.ok(!over.ok && over.code === "PARTY", JSON.stringify(over));
  const guests = await rsvpAtDoor({ eventId: ev, householdId: h.id, selection: { primary: true, memberIds: [], guests: 11 }, actorId: officer });
  assert.ok(!guests.ok && guests.code === "INVALID");
  assert.ok(!(await rsvpYes({ eventId: ev, patientId: h.id, partySize: 31, source: "manual", boardOverride: true, sendEmail: false })).ok);
  const ok = await rsvpAtDoor({ eventId: ev, householdId: h.id, selection: { primary: true, memberIds: memberIds.slice(0, 29), guests: 0 }, actorId: officer });
  assert.ok(ok.ok && ok.partySize === 30, JSON.stringify(ok));
  const tooMany = await checkInRsvp({ rsvpId: ok.rsvpId, eventId: ev, guests: 1, admin: { id: officer, email: officerEmail } });
  assert.ok(!tooMany.ok, "check-in stops at 30 too");
});

test("merging two records carries who registered the family and where, and follows the board member", async () => {
  const made = await register(newFamily("merge", { members: [], familySize: 1, email: em("merge") }));
  assert.ok(made.ok);
  const keep = await household("keeper", { email: em("keeper") });
  await prisma.consentRecord.create({ data: { patientId: keep.id, type: "data_and_contact", granted: true, textVersion: "v4", method: "web" } }); // two households: the officer picks
  const m = await mergePeople(keep.id, made.householdId, officer, keep.id);
  assert.ok(m.ok, JSON.stringify(m));
  const kept = await prisma.patient.findUniqueOrThrow({ where: { id: keep.id } });
  assert.deepEqual([kept.registeredByPatientId, kept.registeredAtEventId], [officer, ev]);
  const gone = await prisma.patient.findUniqueOrThrow({ where: { id: made.householdId } });
  assert.deepEqual([gone.registeredByPatientId, gone.registeredAtEventId], [null, null]);

  // the board member's own record is merged: families they registered point at the survivor
  const second = await prisma.patient.create({ data: { email: `${tag}.officer2@hemoelpaso.org`, role: "board", contactProfile: { create: { firstName: "Door", lastName: "Officer" } } } });
  patients.push(second.id);
  const mm = await mergePeople(second.id, officer, second.id, second.id);
  assert.ok(mm.ok, JSON.stringify(mm));
  assert.equal((await prisma.patient.findUniqueOrThrow({ where: { id: keep.id } })).registeredByPatientId, second.id);
  officer = second.id;
});

test("paper entry: consents are method paper (primary and present adult), witnessed by the officer; party size is separate from household size", async () => {
  clearEmailOutbox();
  const r = await register(newFamily("paper", { consentSource: "paper", partySize: 9 }));
  assert.ok(r.ok, JSON.stringify(r));
  patients.push(r.householdId);
  assert.equal(r.partySize, 9, "household of 6 + 3 guests");
  const p = await prisma.patient.findUniqueOrThrow({
    where: { id: r.householdId },
    include: { householdMembers: { include: { consentRecords: true } }, consentRecords: true, rsvps: { include: { attendees: true } } },
  });
  assert.equal(p.source, "in_person", "Patient.source stays in_person");
  assert.equal(p.familySize, 6);
  assert.ok(p.consentRecords.length === 5 && p.consentRecords.every((c) => c.method === "paper" && c.recordedByBoardUserId === officer && c.textVersion === CONSENT_TEXT_VERSION));
  const aqui = p.householdMembers.find((m) => m.firstName === "Aqui")!;
  assert.deepEqual(aqui.consentRecords.map((c) => `${c.type}:${c.method}:${c.recordedByBoardUserId === officer}`).sort(), ["adult_attestation:paper:true", "data_and_contact:paper:true", "media:paper:true"]);
  const away = p.householdMembers.filter((m) => m.status === "pending");
  assert.ok(away.every((m) => m.consentRecords.length === 0), "adults without a signed sheet stay on the email / phone path");
  assert.deepEqual(emailOutbox().map((e) => e.kind), ["MEMBER_CONFIRMATION"]);
  assert.deepEqual([p.rsvps[0].attendeeCount, p.rsvps[0].guestCount, p.rsvps[0].attendees.length], [9, 3, 6]);
});

test("paper entry: a party smaller than the household marks only the first people listed; bad values are refused", async () => {
  const r = await register(newFamily("small", { consentSource: "paper", partySize: 2 }));
  assert.ok(r.ok, JSON.stringify(r));
  patients.push(r.householdId);
  assert.equal(r.partySize, 2);
  const p = await prisma.patient.findUniqueOrThrow({ where: { id: r.householdId }, include: { rsvps: true } });
  assert.deepEqual([p.familySize, p.rsvps[0].attendeeCount, p.rsvps[0].guestCount], [6, 2, 0]);
  for (const [over, field] of [[{ partySize: 0 }, "partySize"], [{ partySize: "x" }, "partySize"], [{ consentSource: "fax" }, "consentSource"], [{ partySize: 40 }, undefined]] as const) {
    const bad = await register(newFamily(`bad${String(field)}${JSON.stringify(over).length}`, over));
    assert.equal(bad.ok, false);
  }
  const noGuestsOver = await register(newFamily("toomany", { members: [], familySize: 1, partySize: 12 }));
  assert.deepEqual([noGuestsOver.ok, !noGuestsOver.ok && noGuestsOver.field], [false, "guests"], "more than 10 guests");
});

test("paper entry: an officer may enter after the door window closed; door staff cannot use paper", async () => {
  const past = await event("paperpast", { start: new Date(stamp - 30 * DAY) });
  const ok = await register(newFamily("pastpaper", { consentSource: "paper", diagnoses: [], members: [], familySize: 1 }), { eventId: past, staff: false });
  assert.ok(ok.ok, "officers are not held to the door's hours");
  if (ok.ok) patients.push(ok.householdId);
  const staff = await register(newFamily("staffpaper", { consentSource: "paper", diagnoses: [], members: [], familySize: 1 }), { staff: true });
  assert.deepEqual([staff.ok, !staff.ok && staff.field], [false, "consentSource"]);
});
