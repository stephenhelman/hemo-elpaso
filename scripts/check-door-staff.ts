/**
 * Door staff. Run: npm run check:door-staff   (db-guard refuses production; uses the DEV database)
 *
 *  - no access without the grant, the signed pledge, a board role, the event's day, or an event open to everyone
 *  - no staff answer carries health information, an age group, an email or a full phone number
 *  - phones masked to the last 4 everywhere, the sign-in sheet included
 *  - the pending queue, ticket codes and health section: President and Vice President only
 *  - ticket codes: unique per event, say nothing about the family
 *  - every door staff action is audited with who, what and which family
 * It creates throw-away rows (tagged) and deletes them; the window setting is put back. Emails are captured, never sent.
 */
import "./_load-env";
import "./_react-global";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { test, before, after } from "node:test";
import { prisma } from "../src/lib/db";
import { clearEmailOutbox } from "../src/lib/email/send";
import { HOURS_KEY, doorAccess, staffStatus, type DoorUser } from "../src/lib/door/access";
import * as api from "../src/lib/door/api";
import { doorActivity, doorStaffList, setDoorGrant, setOpenHours } from "../src/lib/door/grants";
import { findByCode, finishHealth, healthSection, pendingQueue } from "../src/lib/door/pending";
import { signInSheet } from "../src/lib/door/sheet";
import { CODE_DIGITS, CODE_LETTERS, maskPhone, newTicketCode, normalizeTicketCode, openToEveryone, staffWindow } from "../src/lib/door/rules";
import { siteWallTimeToUtc } from "../src/lib/datetime";
import { PLEDGE_VERSION } from "../src/content/legal/pledge";
import { DEFAULT_MATRIX } from "../src/lib/permission-catalog";
import { resolvePermissions } from "../src/lib/permissions";
import type { BoardRoleType } from "@prisma/client";

const stamp = Date.now();
const tag = `staff${stamp}`;
const em = (n: string) => `${tag}.${n}@example.org`;
const phone = (n: number) => `+1915${String((stamp + n * 7919) % 1e7).padStart(7, "0")}`;
const patients: string[] = [];
const events: string[] = [];
let savedHours: number | null = null;

const START = siteWallTimeToUtc(2027, 3, 6, 10);
const NOW = siteWallTimeToUtc(2027, 3, 6, 9);
let ev = "", targeted = "", youth = "", agey = "";

async function person(name: string, role: BoardRoleType | null, o: { pledge?: string | null; patientRole?: string } = {}): Promise<DoorUser> {
  const p = await prisma.patient.create({
    data: {
      email: `${tag}.${name}@hemoelpaso.org`, role: o.patientRole ?? "board", reviewStatus: "approved", contactProfile: { create: { firstName: name, lastName: tag } },
      ...(role ? { boardRoles: { create: { role, assignedBy: "check" } } } : {}),
      ...(o.pledge === null ? {} : { pledges: { create: { version: o.pledge ?? PLEDGE_VERSION, language: "en", signedName: name } } }),
    },
  });
  patients.push(p.id);
  const roles = role ? [role] : [];
  const perms = resolvePermissions(p.role, roles, DEFAULT_MATRIX);
  return { id: p.id, email: p.email!, can: (x) => perms.has(x), boardRoles: roles.map((r) => ({ role: r })), isSettingsAdmin: p.role === "admin" };
}

async function event(slug: string, o: { audience?: string; conditions?: string[]; ages?: string[] } = {}) {
  const e = await prisma.event.create({
    data: {
      slug: `${tag}-${slug}`, titleEn: `Staff ${slug}`, titleEs: `Personal ${slug}`, eventDate: START, location: "X", status: "published", targetAudience: o.audience ?? "all",
      ...(o.conditions || o.ages ? { targeting: { create: { targetConditions: o.conditions ?? [], targetAgeGroups: o.ages ?? [] } } } : {}),
    },
  });
  events.push(e.id);
  return e.id;
}

let n = 0;
/** A household on file with health information, so a leak would show. */
async function household(first: string, o: { reviewStatus?: string; rsvpFor?: string } = {}) {
  const p = await prisma.patient.create({
    data: {
      email: em(first), role: "patient", source: "web", reviewStatus: o.reviewStatus ?? "approved", reviewHoldReason: o.reviewStatus === "on_hold" ? "OTHER" : null, familySize: 3,
      primaryDiagnoses: ["hemophilia_a"], statedDiagnoses: ["hemophilia_a", "von_willebrand"],
      contactProfile: { create: { firstName: first, lastName: tag, phone: phone(++n) } },
      householdMembers: { create: [
        { firstName: "Kid", relationship: "child", ageGroup: "6_12", status: "not_required", statedDiagnoses: ["von_willebrand"] },
        { firstName: "Away", relationship: "spouse_partner", ageGroup: "18_plus", status: "pending", email: em(`${first}.away`) },
      ] },
    },
    include: { contactProfile: true, householdMembers: { orderBy: { createdAt: "asc" } } },
  });
  patients.push(p.id);
  if (o.rsvpFor) {
    await prisma.rsvp.create({
      data: {
        eventId: o.rsvpFor, patientId: p.id, attendeeCount: 2, attendanceType: "in_person",
        attendees: { create: [{ isPrimary: true }, { householdMemberId: p.householdMembers[0].id }] },
      },
    });
  }
  return p;
}

const newFamily = (first: string, o: Record<string, unknown> = {}) => ({
  firstName: first, lastName: tag, email: "", phone: phone(++n), phoneCanText: null, address: { line1: "", line2: "", city: "", state: "", zip: "" },
  language: "es", flyerDelivery: "none", familySize: 2, diagnoses: [], consentDataAndContact: true, consentMedia: true, consentSms: false, consentNewsletter: false, attestation: true, guests: 0,
  members: [{ firstName: "Nina", relationship: "child", ageGroup: "6_12", diagnoses: [] }], ...o,
});

let president: DoorUser, vp: DoorUser, staff: DoorUser, secretary: DoorUser, unpledged: DoorUser, oldPledge: DoorUser, offBoard: DoorUser, settingsAdmin: DoorUser;
let onList: Awaited<ReturnType<typeof household>>, onTargeted: Awaited<ReturnType<typeof household>>;

/** Keys and values no door staff answer may hold. */
function assertClean(body: unknown, where: string) {
  const text = JSON.stringify(body);
  assert.ok(!/"(email|ageGroup|age|diagnos\w*|primaryDiagnoses|statedDiagnoses|conditions?|affected|notes?|status|householdMembers)"\s*:/i.test(text), `${where}: forbidden field in ${text}`);
  assert.ok(!/hemophilia|willebrand|hemofilia/i.test(text), `${where}: health word`);
  assert.ok(!/@/.test(text), `${where}: an email address`);
  assert.ok(!/\+?1?915\d{7}/.test(text), `${where}: a full phone number`);
}

const auditsBy = (u: DoorUser) => prisma.auditLog.findMany({ where: { patientId: u.id }, orderBy: { createdAt: "asc" } });
/** Runs one staff action and returns the audit rows it wrote. */
async function audited(what: () => Promise<unknown>, u = staff) {
  const had = new Set((await auditsBy(u)).map((a) => a.id));
  await what();
  return (await auditsBy(u)).filter((a) => !had.has(a.id));
}
const via = (a: { changes: unknown }) => (a.changes as { via?: string } | null)?.via;
const names = (a: { changes: unknown }) => {
  const c = a.changes as { householdId?: string; householdIds?: string[] };
  return c.householdIds ?? (c.householdId ? [c.householdId] : []);
};

before(async () => {
  savedHours = ((await prisma.appSetting.findUnique({ where: { key: HOURS_KEY } }))?.value as number | undefined) ?? null;
  await prisma.appSetting.deleteMany({ where: { key: HOURS_KEY } });
  president = await person("pres", "PRESIDENT");
  vp = await person("vp", "VICE_PRESIDENT");
  staff = await person("helper", "BOARD_MEMBER_AT_LARGE");
  secretary = await person("secretary", "SECRETARY");
  unpledged = await person("unpledged", "TREASURER", { pledge: null });
  oldPledge = await person("oldpledge", "TREASURER", { pledge: "1" });
  offBoard = await person("offboard", null);
  settingsAdmin = await person("settings", null, { patientRole: "admin" });
  for (const u of [staff, unpledged, oldPledge]) assert.equal((await setDoorGrant(president, u.id, true)).status, 200);
  // grants the page would refuse, written directly: access must still refuse them
  for (const u of [offBoard, settingsAdmin]) await prisma.doorStaffGrant.create({ data: { patientId: u.id, grantedByPatientId: president.id } });
  ev = await event("open");
  targeted = await event("condition", { conditions: ["hemophilia_a"] });
  youth = await event("youth", { audience: "youth" });
  agey = await event("ages", { ages: ["0_5"] });
  onList = await household("Ximena", { rsvpFor: ev });
  onTargeted = await household("Hidden", { rsvpFor: targeted });
});

after(async () => {
  const mine = (await prisma.patient.findMany({ where: { OR: [{ id: { in: patients } }, { registeredAtEventId: { in: events } }, { email: { startsWith: tag } }] }, select: { id: true } })).map((p) => p.id);
  const rsvps = (await prisma.rsvp.findMany({ where: { eventId: { in: events } }, select: { id: true } })).map((r) => r.id);
  await prisma.auditLog.deleteMany({ where: { OR: [{ patientId: { in: mine } }, { resourceId: { in: [...mine, ...rsvps, ...events, HOURS_KEY] } }] } });
  await prisma.emailLog.deleteMany({ where: { patientId: { in: mine } } });
  await prisma.doorStaffGrant.deleteMany({ where: { patientId: { in: mine } } });
  await prisma.confidentialityPledge.deleteMany({ where: { patientId: { in: mine } } });
  await prisma.event.deleteMany({ where: { id: { in: events } } });
  await prisma.patient.deleteMany({ where: { id: { in: mine } } });
  await prisma.appSetting.deleteMany({ where: { key: HOURS_KEY } });
  if (savedHours !== null) await prisma.appSetting.create({ data: { key: HOURS_KEY, value: savedHours } });
  await prisma.$disconnect();
});

/** Every door server function, as `u`, for `eventId`. */
const everything = (u: DoorUser, eventId: string, rsvpId: string, householdId: string, now = NOW) => ({
  feed: () => api.checkedInFeed(u, eventId, now),
  guests: () => api.guestList(u, { eventId }, now),
  qr: () => api.resolveQr(u, { eventId, token: "x".repeat(43) }, now),
  confirm: () => api.confirmCheckIn(u, { eventId, rsvpId }, now),
  search: () => api.search(u, { eventId, q: tag }, now),
  household: () => api.household(u, { eventId, householdId }, now),
  duplicates: () => api.duplicates(u, { eventId, ...newFamily("Dup") }, now),
  rsvp: () => api.addRsvp(u, { eventId, householdId, selection: { primary: true, memberIds: [], guests: 0 } }, now),
  register: () => api.register(u, { eventId, ...newFamily("Refused") }, now),
});

async function assertRefused(u: DoorUser, eventId: string, code: string, label: string, now = NOW) {
  const rsvp = await prisma.rsvp.findFirstOrThrow({ where: { patientId: onList.id } });
  const before = await prisma.patient.count({ where: { contactProfile: { lastName: tag } } });
  for (const [name, call] of Object.entries(everything(u, eventId, rsvp.id, onList.id, now))) {
    const r = await call();
    assert.deepEqual([r.status, r.body], [code === "not_found" ? 404 : 403, { error: code }], `${label}: ${name}`);
  }
  assert.equal(await prisma.patient.count({ where: { contactProfile: { lastName: tag } } }), before, `${label}: nothing saved`);
  assert.equal(await prisma.checkIn.count({ where: { eventId } }), 0, `${label}: nobody checked in`);
}

test("no access without a grant, whatever else the person holds", async () => {
  await assertRefused(secretary, ev, "forbidden", "secretary without a grant");
  await assertRefused(offBoard, ev, "forbidden", "a grant but no board role");
  await assertRefused(settingsAdmin, ev, "forbidden", "the settings account");
  assert.deepEqual(await staffStatus(secretary, NOW), { state: "not_staff" });
});

test("no access without the current signed pledge", async () => {
  await assertRefused(unpledged, ev, "no_pledge", "no pledge");
  await assertRefused(oldPledge, ev, "no_pledge", "an old pledge version");
  assert.deepEqual(await staffStatus(unpledged, NOW), { state: "no_pledge" });
});

test("the window: from 4 hours before the start (setting), until the door closes; never the day before", async () => {
  const e = { status: "published", eventDate: START, endDate: null };
  assert.equal(staffWindow(e, 4).opens.getTime(), siteWallTimeToUtc(2027, 3, 6, 6).getTime());
  assert.equal(staffWindow({ ...e, eventDate: siteWallTimeToUtc(2027, 3, 6, 2) }, 4).opens.getTime(), siteWallTimeToUtc(2027, 3, 6).getTime(), "not before the event's day");
  for (const at of [siteWallTimeToUtc(2027, 3, 6, 5, 59), siteWallTimeToUtc(2027, 3, 5, 23), siteWallTimeToUtc(2027, 3, 7, 0, 1)]) {
    await assertRefused(staff, ev, "closed_window", at.toISOString(), at);
    const s = await staffStatus(staff, at);
    assert.ok(s.state === "closed" || (s.state === "open" && !s.events.some((x) => x.id === ev)));
  }
  assert.ok((await doorAccess(staff, "checkin", ev, siteWallTimeToUtc(2027, 3, 6, 6))).ok);
  assert.ok((await doorAccess(staff, "checkin", ev, siteWallTimeToUtc(2027, 3, 6, 23, 59))).ok);
  assert.equal((await setOpenHours(president, 1)).status, 200);
  assert.ok(!(await doorAccess(staff, "checkin", ev, siteWallTimeToUtc(2027, 3, 6, 8))).ok, "the setting counts");
  assert.equal((await setOpenHours(president, 4)).status, 200);
  assert.equal((await setOpenHours(staff, 12)).status, 403);
});

test("only events open to everyone", async () => {
  assert.ok(openToEveryone({ targetAudience: "all", targeting: { targetConditions: [], targetAgeGroups: [] } }));
  for (const [id, label] of [[targeted, "condition"], [youth, "audience"], [agey, "age group"]] as const) {
    await assertRefused(staff, id, "targeted", label);
  }
  const s = await staffStatus(staff, NOW);
  assert.ok(s.state === "open" && s.events.some((e) => e.id === ev) && !s.events.some((e) => [targeted, youth, agey].includes(e.id)));
  // an undo reads the event from the record, not from the request
  const rsvp = await prisma.rsvp.findFirstOrThrow({ where: { patientId: onTargeted.id } });
  assert.equal((await api.confirmCheckIn(president, { eventId: targeted, rsvpId: rsvp.id }, NOW)).status, 200);
  const c = await prisma.checkIn.findFirstOrThrow({ where: { eventId: targeted } });
  assert.equal((await api.undo(staff, { checkInId: c.id }, NOW)).status, 403);
  assert.equal((await api.undo(president, { checkInId: c.id }, NOW)).status, 200);
});

test("every staff answer: no health, age group, email or full number; phones masked; each action audited with the family", async () => {
  clearEmailOutbox();
  const rsvp = await prisma.rsvp.findFirstOrThrow({ where: { patientId: onList.id } });
  const last4 = onList.contactProfile!.phone!.slice(-4);
  const run = async (label: string, call: () => Promise<api.Answer>, household: string | null) => {
    let r!: api.Answer;
    const rows = await audited(async () => { r = await call(); });
    assert.ok(r.status < 300, `${label}: ${r.status} ${JSON.stringify(r.body)}`);
    assertClean(r.body, label);
    const mine = rows.filter((a) => via(a) === "door_staff");
    assert.ok(mine.length, `${label}: audited`);
    if (household) assert.ok(mine.some((a) => names(a).includes(household)), `${label}: names the family`);
    assert.ok(!/@|hemophilia|willebrand|Ximena/i.test(JSON.stringify(rows.map((a) => [a.details, a.changes]))), `${label}: ids and codes only`);
    return r.body as any;
  };

  const guests = await run("guest list", () => api.guestList(staff, { eventId: ev }, NOW), onList.id);
  assert.equal(guests.guests[0].phone, `•••-${last4}`);
  assert.deepEqual(Object.keys(guests.guests[0].people[0]).sort(), ["attendeeId", "checkedIn", "isPrimary", "name", "noPhotos", "relationship"]);
  const byLast4 = await run("guest list by last 4", () => api.guestList(staff, { eventId: ev, q: last4 }, NOW), onList.id);
  assert.equal(byLast4.guests.length, 1);
  assert.equal(((await api.guestList(staff, { eventId: ev, q: onList.contactProfile!.phone!.slice(2, 8) }, NOW)).body as any).guests.length, 0, "no partial-number probing");

  const found = await run("search", () => api.search(staff, { eventId: ev, q: `Ximena ${tag}` }, NOW), onList.id);
  assert.equal(found.families[0].phone, `•••-${last4}`);
  assert.equal(((await api.search(staff, { eventId: ev, q: onList.contactProfile!.phone!.slice(2, 8) }, NOW)).body as any).families.length, 0);
  const detail = await run("household", () => api.household(staff, { eventId: ev, householdId: onList.id }, NOW), onList.id);
  assert.deepEqual(Object.keys(detail.family.options[0]).sort(), ["id", "label", "relationship"]);
  const dup = await run("duplicates", () => api.duplicates(staff, { eventId: ev, ...newFamily("Zed", { phone: onList.contactProfile!.phone }) }, NOW), onList.id);
  assert.deepEqual([dup.matches[0].phone, dup.matches[0].reasons], [`•••-${last4}`, ["phone"]]);

  const confirmed = await run("check in", () => api.confirmCheckIn(staff, { eventId: ev, rsvpId: rsvp.id, manual: true }, NOW), onList.id);
  await run("checked-in list", () => api.checkedInFeed(staff, ev, NOW), onList.id);
  await run("undo", () => api.undo(staff, { checkInId: confirmed.checkInId }, NOW), onList.id);
  await run("add RSVP", () => api.addRsvp(staff, { eventId: ev, householdId: onList.id, selection: { primary: true, memberIds: [], guests: 1 } }, NOW), onList.id);

  let sheet!: NonNullable<Awaited<ReturnType<typeof signInSheet>>>;
  const printed = await audited(async () => { sheet = (await signInSheet(ev, { userId: staff.id, staff: true, locale: "en" }))!; });
  assert.ok(printed.some((a) => a.action === "SIGNIN_SHEET_PRINTED" && via(a) === "door_staff" && names(a).includes(onList.id)));
  assertClean({ attendees: sheet.attendees, totals: sheet.totals }, "sign-in sheet");
  assert.equal(sheet.attendees.find((a) => a.firstName === "Ximena")!.phone, `•••-${last4}`);
  assert.equal((await signInSheet(ev, { userId: president.id, staff: false, locale: "en" }))!.attendees[0].phone, null, "officers' sheet is as it was");
  assert.equal(maskPhone(null), null);

  // officers keep what they had
  const full = (await api.guestList(president, { eventId: ev }, NOW)).body as any;
  assert.equal(full.guests.find((g: any) => g.name.startsWith("Ximena")).phone, onList.contactProfile!.phone);
  assert.ok("ageGroup" in full.guests[0].people[0]);
});

test("a household on hold goes to the President or Vice President", async () => {
  const h = await household("Held", { reviewStatus: "on_hold" });
  const input = { eventId: ev, householdId: h.id, selection: { primary: true, memberIds: [], guests: 0 } };
  const r = await api.addRsvp(staff, input, NOW);
  assert.deepEqual([r.status, r.body], [409, { error: "see_officer" }]);
  assert.equal(await prisma.rsvp.count({ where: { patientId: h.id } }), 0);
  assert.equal((await api.addRsvp(president, input, NOW)).status, 200);
});

const registered: { id: string; code: string }[] = [];

test("staff registration: health refused; saved pending with a ticket code; the answer holds no household id", async () => {
  for (const bad of [{ diagnoses: ["hemophilia_a"] }, { members: [{ firstName: "N", relationship: "child", ageGroup: "6_12", diagnoses: ["hemophilia_b"] }] }]) {
    const r = await api.register(staff, { eventId: ev, ...newFamily("Health", bad) }, NOW);
    assert.deepEqual([r.status, r.body.field], [400, "health"]);
  }
  assert.equal(await prisma.patient.count({ where: { contactProfile: { firstName: "Health", lastName: tag } } }), 0);

  const away = { firstName: "Other", relationship: "spouse_partner", ageGroup: "18_plus", email: em("other"), diagnoses: [] };
  for (const first of ["Uno", "Dos", "Tres"]) {
    const input = newFamily(first, first === "Uno" ? { familySize: 3, members: [...newFamily(first).members, away] } : {});
    let r!: api.Answer;
    const rows = await audited(async () => { r = await api.register(staff, { eventId: ev, ...input }, NOW); });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    assertClean(r.body, "register");
    assert.ok(!("householdId" in r.body));
    const p = await prisma.patient.findFirstOrThrow({ where: { contactProfile: { firstName: first, lastName: tag } } });
    assert.deepEqual([p.reviewStatus, p.registeredByPatientId, p.doorTicketCode, !!p.healthPendingAt, p.healthFinishedAt, p.primaryDiagnoses], ["approved", staff.id, r.body.code, true, null, []]);
    assert.ok(rows.some((a) => a.action === "PATIENT_CREATED" && via(a) === "door_staff" && names(a).includes(p.id)));
    registered.push({ id: p.id, code: r.body.code as string });
    // the same save again (a double tap) is the same family and the same code
    const again = await api.register(staff, { eventId: ev, ...input }, NOW);
    assert.deepEqual([again.status, again.body.code, again.body.repeated], [200, r.body.code, true]);
  }
  // the code never appears in what staff can look up afterwards
  const later = JSON.stringify([(await api.guestList(staff, { eventId: ev }, NOW)).body, (await api.search(staff, { eventId: ev, q: tag }, NOW)).body, (await api.household(staff, { eventId: ev, householdId: registered[0].id }, NOW)).body]);
  for (const { code } of registered) assert.ok(!later.includes(code), "no code in later answers");

  // an officer registers in one pass: not pending, no code, health saved
  const own = await api.register(president, { eventId: ev, ...newFamily("Officer", { diagnoses: ["hemophilia_a"] }) }, NOW);
  assert.equal(own.status, 201);
  const p = await prisma.patient.findUniqueOrThrow({ where: { id: own.body.householdId as string } });
  assert.deepEqual([p.healthPendingAt, p.doorTicketCode, p.primaryDiagnoses, own.body.code], [null, null, ["hemophilia_a"], null]);
});

test("ticket codes: short, unambiguous, unique per event, nothing about the family", async () => {
  assert.ok(!/[ILO]/.test(CODE_LETTERS) && !/[01]/.test(CODE_DIGITS));
  for (let i = 0; i < 200; i++) assert.match(newTicketCode(), /^[A-HJKMNP-Z]-[2-9]{2}$/);
  assert.equal(normalizeTicketCode(" h 27 "), "H-27");
  for (const bad of ["H-1", "O-27", "H-207", "", null]) assert.equal(normalizeTicketCode(bad), null);
  assert.equal(new Set(registered.map((r) => r.code)).size, registered.length);
  await assert.rejects(prisma.patient.update({ where: { id: registered[1].id }, data: { doorTicketCode: registered[0].code } }), /Unique constraint/);
});

test("the pending queue, the code lookup and the health section: President and Vice President only", async () => {
  for (const u of [staff, secretary, settingsAdmin]) {
    assert.equal(await pendingQueue(u, ev), null);
    assert.equal(await healthSection(u, registered[0].id), null);
    assert.equal((await findByCode(u, ev, registered[0].code)).status, 403);
    assert.equal((await finishHealth(u, registered[0].id, { diagnoses: [] })).status, 403);
    assert.equal(await doorStaffList(u), null);
    assert.equal(await doorActivity(u), null);
    assert.equal((await setDoorGrant(u, secretary.id, true)).status, 403);
  }
  const q = (await pendingQueue(vp, ev))!;
  assert.deepEqual(q.rows.map((r) => r.id), registered.map((r) => r.id), "oldest first");
  assert.deepEqual([q.rows[0].code, q.rows[0].family, q.rows[0].registeredBy, q.rows[0].finished], [registered[0].code, `Uno ${tag}`, `helper ${tag}`, false]);
  assert.deepEqual((await findByCode(president, ev, registered[0].code.toLowerCase())).body, { id: registered[0].id });
  assert.equal((await findByCode(president, targeted, registered[0].code)).status, 404, "per event");

  const section = (await healthSection(president, registered[0].id))!;
  const kid = section.members.find((m) => m.ageGroup === "6_12")!, adult = section.members.find((m) => m.ageGroup === "18_plus")!;
  assert.deepEqual([kid.mayAnswer, adult.mayAnswer], [true, false]);
  assert.equal((await finishHealth(president, registered[0].id, { diagnoses: [], members: { [adult.id]: ["hemophilia_a"] } })).body.error, "absent_adult");
  assert.equal((await finishHealth(president, registered[0].id, { diagnoses: ["hemophilia_a"], members: { [kid.id]: ["von_willebrand"] } })).status, 200);
  const p = await prisma.patient.findUniqueOrThrow({ where: { id: registered[0].id } });
  assert.deepEqual([p.statedDiagnoses.sort(), !!p.healthFinishedAt, p.healthFinishedByPatientId], [["hemophilia_a", "von_willebrand"], true, president.id]);
  assert.deepEqual((await pendingQueue(president, ev))!.rows.map((r) => r.finished), [true, false, false]);
  const logs = await prisma.auditLog.findMany({ where: { resourceId: registered[0].id, action: { in: ["DOOR_HEALTH_VIEWED", "DOOR_HEALTH_FINISHED"] } } });
  assert.ok(logs.length >= 2 && !/hemophilia|willebrand/i.test(JSON.stringify(logs.map((l) => [l.details, l.changes]))));
});

test("the Door staff page: who can be granted, activity with names, removal takes effect at once", async () => {
  const list = (await doorStaffList(president))!;
  const row = list.people.find((p) => p.id === staff.id)!;
  assert.deepEqual([row.granted, row.pledged, row.orgSignIn], [true, true, true]);
  assert.ok(!list.people.some((p) => [president.id, vp.id, offBoard.id, settingsAdmin.id].includes(p.id)));
  assert.equal((await setDoorGrant(president, offBoard.id, true)).status, 404);
  const activity = (await doorActivity(president, 300))!;
  assert.ok(activity.some((a) => a.who === `helper ${tag}` && a.families.includes(`Ximena ${tag}`)));
  assert.equal((await setDoorGrant(vp, staff.id, false)).status, 200);
  await assertRefused(staff, ev, "forbidden", "grant removed");
  const grants = await prisma.auditLog.findMany({ where: { resourceId: staff.id, action: { in: ["DOOR_STAFF_GRANTED", "DOOR_STAFF_REVOKED"] } } });
  assert.deepEqual(grants.map((g) => g.action).sort(), ["DOOR_STAFF_GRANTED", "DOOR_STAFF_REVOKED"]);
});

test("the routes and pages go through the check", () => {
  const routes = execSync("find src/app/api/admin/checkin src/app/api/admin/door -name route.ts", { encoding: "utf8" }).trim().split("\n");
  assert.equal(routes.length, 9);
  for (const f of routes) {
    const src = readFileSync(f, "utf8");
    assert.match(src, /@\/lib\/door\/api"/, f);
    assert.ok(!/prisma/.test(src), `${f}: no query of its own`);
  }
  assert.match(readFileSync("src/app/admin/events/[id]/print/page.tsx", "utf8"), /doorAccess\(admin, "checkin"/);
  assert.match(readFileSync("src/app/admin/patients/new/page.tsx", "utf8"), /doorAccess\(admin, "register"/);
  assert.match(readFileSync("src/app/admin/checkin/page.tsx", "utf8"), /staffStatus\(admin\)/);
});

test("the window is for door staff only: the President and Vice President can enter paper forms afterwards", async () => {
  const later = siteWallTimeToUtc(2027, 3, 12, 15); // six days after the event
  assert.equal((await setDoorGrant(president, staff.id, true)).status, 200); // an earlier case removed it
  await assertRefused(staff, ev, "closed_window", "door staff, afterwards", later);
  for (const [officer, name] of [[president, "PaperPres"], [vp, "PaperVp"]] as const) {
    assert.ok((await doorAccess(officer, "register", ev, later)).ok);
    assert.equal((await api.search(officer, { eventId: ev, q: tag }, later)).status, 200);
    const made = await api.register(officer, { eventId: ev, ...newFamily(name) }, later);
    assert.equal(made.status, 201, JSON.stringify(made.body));
    const added = await api.addRsvp(officer, { eventId: ev, householdId: onTargeted.id, selection: { primary: true, memberIds: [], guests: 0 } }, later);
    assert.equal(added.status, 200, JSON.stringify(added.body));
    assert.equal((await api.guestList(officer, { eventId: ev }, later)).status, 200);
  }
  // a finished event too; one that never took place, no
  await prisma.event.update({ where: { id: ev }, data: { status: "completed" } });
  assert.equal((await api.register(president, { eventId: ev, ...newFamily("PaperDone") }, later)).status, 201);
  await prisma.event.update({ where: { id: ev }, data: { status: "cancelled" } });
  assert.notEqual((await api.register(president, { eventId: ev, ...newFamily("PaperNever") }, later)).status, 201);
  await prisma.event.update({ where: { id: ev }, data: { status: "published" } });
});
