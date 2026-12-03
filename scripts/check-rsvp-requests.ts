/**
 * RSVP requests, in-person / virtual attendance, call list, contact preferences. Run: npm run check:rsvp-requests
 * (db-guard refuses production; DEV database, throw-away rows are deleted after; emails are captured, never sent)
 *  - invited + approved households RSVP instantly; uninvited ones create a request
 *  - registering from the modal creates a request that waits on household review and moves to pending on approval
 *  - in-person confirmation is blocked at capacity (confirmed in-person spots only); a full event can waitlist
 *  - virtual confirmation is blocked unless the event's virtual option AND the recordings toggle are on
 *  - confirming creates exactly one invitation and one RSVP with the right attendance type and origin
 *  - one answer per household per event: a request or RSVP is mirrored on the invitation row and never emailed an invitation
 *  - virtual links never appear on public pages or in in-person emails; the decline email names no reason
 *  - the call list shows only households with no email; calls are logged with codes only
 *  - "also send to" adds only confirmed adults; every action is logged with ids only
 *  - the modal flows render in both languages
 *  - targeted events: requests sort by condition and age group; families who don't match are offered virtual (one email
 *    each, their language, the links, no reason); the offer is off without the switch and both links; people without
 *    canManageEvents never see an online RSVP of a condition-targeted event; no call list holds a family that didn't match
 */
import "./_load-env";
import "./_react-global";
import assert from "node:assert/strict";
import { test, after } from "node:test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { render } from "@react-email/render";
import { prisma } from "../src/lib/db";
import { emailOutbox } from "../src/lib/email/send";
import { rsvpOrRequest, confirmRequest, declineRequest, waitlistRequest, withdrawRequest, promoteWaitingRequests, createRegistrationRequest, setInvitationAttendance } from "../src/lib/rsvp/requests";
import { decideRsvpPath, confirmBlock, mayResubmit, requestWindowOpen, DECLINE_REASONS, CALL_OUTCOMES } from "../src/lib/rsvp/request-rules";
import { eventRequestSettings } from "../src/lib/rsvp/event-settings";
import { eventCallList, logCall } from "../src/lib/rsvp/call-list";
import { setReviewStatus } from "../src/lib/review/service";
import { alsoSendRecipients, pickAlsoSendIds } from "../src/lib/households/also-send";
import { setAlsoSendTo, setPhoneCanText } from "../src/lib/households/contact-prefs";
import { sendInvitations } from "../src/lib/invitations/send";
import { generateInvitations } from "../src/lib/invitations/generate";
import { householdAnswers } from "../src/lib/rsvp/answers";
import { rsvpYes } from "../src/lib/rsvp/actions";
import { openEventsFor } from "../src/lib/review/events";
import { invitationErrorsTranslation } from "../src/translation/adminEvents";
import { sendRsvpEmail, sendRequestEmail } from "../src/lib/rsvp/emails";
import { publicEventSelect } from "../src/lib/events/public-select";
import { validatePatientInput } from "../src/lib/patients/create";
import { generateToken, hashToken } from "../src/lib/tokens";
import RsvpRequestEmail from "../src/messages/RsvpRequestEmail";
import RsvpEmail from "../src/messages/RsvpEmail";
import EventInvitation from "../src/messages/EventInvitation";
import RsvpModal from "../src/components/rsvp/RsvpModal";
import { rsvpModalTranslation } from "../src/translation/rsvpModal";
import { rsvpPageTranslation } from "../src/translation/rsvpPage";
import type { EventRsvpView } from "../src/lib/review/event-view";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { eligiblePeople, householdMatchesTargeting, isTargetedEvent } from "../src/lib/households/eligibility";
import { offerVirtual, virtualOfferReady } from "../src/lib/rsvp/virtual-offer";
import { visibleCheckIns, visibleRsvps } from "../src/lib/rsvp/virtual-visibility";
import { activeHeadcount } from "../src/lib/rsvp/eligibility";
import RequestsManager, { type RequestRow } from "../src/components/admin/requests/RequestsManager";
import { requestsPageText } from "../src/translation/requestsPage";
import { ORG_NAME } from "../src/lib/brand";

const tag = `req${Date.now()}`;
const MEET = "https://meet.google.com/abc-defg-hij";
const YT = "https://www.youtube.com/watch?v=test1234";
const patients: string[] = [];
const events: string[] = [];
const startedAt = new Date();
// Emails are CAPTURED (EMAIL_MODE=capture is forced by _load-env): `sent` IS the in-memory outbox, cleared with `sent.length = 0`.
const sent = emailOutbox();

after(async () => {
  const rows = await prisma.auditLog.findMany({ where: { createdAt: { gte: startedAt } }, select: { id: true, patientId: true, resourceId: true, changes: true } });
  const ids = [...patients, ...events];
  const mine = rows.filter((r) => (r.patientId && patients.includes(r.patientId)) || (r.resourceId && ids.includes(r.resourceId)) || ids.some((i) => JSON.stringify(r.changes ?? {}).includes(i)));
  await prisma.auditLog.deleteMany({ where: { id: { in: mine.map((r) => r.id) } } });
  await prisma.emailLog.deleteMany({ where: { patientId: { in: patients } } });
  await prisma.event.deleteMany({ where: { id: { in: events } } });
  await prisma.patient.deleteMany({ where: { id: { in: patients } } });
  await prisma.$disconnect();
});

// ── helpers ──────────────────────────────────────────────────────────────────
let n = 0;
async function mkPatient(o: { email?: string | null; phone?: string | null; review?: "approved" | "pending_review" | "on_hold"; lang?: "en" | "es"; first?: string } = {}) {
  n++;
  const p = await prisma.patient.create({
    data: {
      email: o.email === undefined ? `${tag}-${n}@example.org` : o.email, role: "patient", preferredLanguage: o.lang ?? "en", familySize: 1, source: "web",
      reviewStatus: o.review ?? "approved", reviewHoldReason: o.review === "on_hold" ? "OTHER" : null,
      contactProfile: { create: { firstName: o.first ?? `Fam${n}`, lastName: "Test", phone: o.phone === undefined ? null : o.phone } },
      consentRecords: { create: [{ type: "data_and_contact", granted: true, textVersion: "t", method: "web" }] },
    },
  });
  patients.push(p.id);
  return p;
}
async function mkEvent(o: { maxCapacity?: number | null; allow?: boolean; virtual?: boolean; deadline?: Date | null; targetConditions?: string[]; targetAgeGroups?: string[] } = {}) {
  n++;
  const e = await prisma.event.create({
    data: {
      slug: `${tag}-e${n}`, titleEn: `Event ${n}`, titleEs: `Evento ${n}`, eventDate: new Date(Date.now() + 14 * 864e5), location: "Hall", status: "published",
      maxCapacity: o.maxCapacity ?? null, allowUninvitedRequests: o.allow ?? true, rsvpDeadline: o.deadline ?? null,
      virtualEnabled: o.virtual ?? false, meetUrl: o.virtual ? MEET : null, youtubeUrl: o.virtual ? YT : null,
      ...(o.targetConditions || o.targetAgeGroups ? { targeting: { create: { targetConditions: o.targetConditions ?? [], targetAgeGroups: o.targetAgeGroups ?? [], targetInterests: [] } } } : {}),
    },
  });
  events.push(e.id);
  return e;
}
const invite = (eventId: string, patientId: string, extra: Record<string, unknown> = {}) =>
  prisma.invitation.create({ data: { eventId, patientId, tokenHash: hashToken(generateToken()), status: "sent", ...extra } });
const board = async () => (await mkPatient({ review: "approved" })).id;
const SEL = { primary: true, memberIds: [], guests: 0 };
const audits = (ids: string[]) => prisma.auditLog.findMany({ where: { createdAt: { gte: startedAt } } }).then((rows) => rows.filter((r) => ids.some((i) => r.resourceId === i || JSON.stringify(r.changes ?? {}).includes(i))));

// ── the path decision (pure) ─────────────────────────────────────────────────
test("invited + approved goes direct; an uninvited household asks; a pre-cutoff invitation stays direct", () => {
  const inv = { createdAt: new Date("2026-12-02"), status: "sent" };
  const ev = { allowUninvitedRequests: true };
  assert.deepEqual(decideRsvpPath({ reviewStatus: "approved", invitation: inv, event: ev, cutoff: null }), { path: "direct" });
  assert.deepEqual(decideRsvpPath({ reviewStatus: "approved", invitation: null, event: ev, cutoff: null }), { path: "request", initialStatus: "pending" });
  assert.deepEqual(decideRsvpPath({ reviewStatus: "pending_review", invitation: null, event: ev, cutoff: null }), { path: "request", initialStatus: "waiting_household_review" });
  assert.deepEqual(decideRsvpPath({ reviewStatus: "on_hold", invitation: inv, event: ev, cutoff: null }), { path: "request", initialStatus: "waiting_household_review" }, "invited but not approved (and not grandfathered): asks");
  assert.deepEqual(decideRsvpPath({ reviewStatus: "pending_review", invitation: inv, event: ev, cutoff: new Date("2026-12-03") }), { path: "direct" }, "grandfathered");
  assert.deepEqual(decideRsvpPath({ reviewStatus: "approved", invitation: null, event: { allowUninvitedRequests: false }, cutoff: null }), { path: "refuse", code: "BY_INVITATION" });
  assert.deepEqual(decideRsvpPath({ reviewStatus: "approved", invitation: { createdAt: new Date(), status: "removed" }, event: { allowUninvitedRequests: false }, cutoff: null }), { path: "refuse", code: "BY_INVITATION" }, "a removed invitation is not an invitation");
});

test("resubmission: blocked after NOT_ELIGIBLE / DUPLICATE / OTHER; reopens after FAMILY_WITHDREW or withdrawn", () => {
  for (const r of ["NOT_ELIGIBLE_FOR_EVENT", "DUPLICATE_REQUEST", "OTHER"]) assert.equal(mayResubmit({ status: "declined", declineReason: r }), false, r);
  assert.equal(mayResubmit({ status: "declined", declineReason: "FAMILY_WITHDREW" }), true);
  assert.equal(mayResubmit({ status: "withdrawn", declineReason: null }), true);
  assert.equal(mayResubmit(null), true);
});

test("new requests stop at the RSVP deadline and when the event ends", () => {
  const base = { status: "published", eventDate: new Date(Date.now() + 864e5), endDate: null };
  assert.equal(requestWindowOpen({ ...base, rsvpDeadline: null }), true);
  assert.equal(requestWindowOpen({ ...base, rsvpDeadline: new Date(Date.now() - 1000) }), false);
  assert.equal(requestWindowOpen({ ...base, status: "draft", rsvpDeadline: null }), false);
  assert.equal(requestWindowOpen({ status: "published", eventDate: new Date(Date.now() - 2 * 864e5), endDate: null, rsvpDeadline: null }), false);
});

test("confirmBlock: capacity counts in-person spots only; virtual needs the event option, the recordings toggle and both links", () => {
  const ev = { maxCapacity: 10, virtualEnabled: true, meetUrl: MEET, youtubeUrl: YT };
  const f = { status: "pending", householdApproved: true, partySize: 4, inPersonTaken: 6, event: ev, recordingsOn: true };
  assert.equal(confirmBlock({ ...f, type: "in_person" }), null, "6 + 4 = 10 fits");
  assert.equal(confirmBlock({ ...f, type: "in_person", inPersonTaken: 7 }), "AT_CAPACITY");
  assert.equal(confirmBlock({ ...f, type: "virtual", inPersonTaken: 99 }), null, "virtual takes no seat");
  assert.equal(confirmBlock({ ...f, type: "virtual", recordingsOn: false }), "RECORDINGS_OFF");
  assert.equal(confirmBlock({ ...f, type: "virtual", event: { ...ev, virtualEnabled: false } }), "VIRTUAL_OFF");
  assert.equal(confirmBlock({ ...f, type: "virtual", event: { ...ev, youtubeUrl: null } }), "NO_VIRTUAL_LINKS");
  assert.equal(confirmBlock({ ...f, type: "in_person", householdApproved: false }), "HOUSEHOLD_NOT_APPROVED");
  assert.equal(confirmBlock({ ...f, type: "in_person", status: "waiting_household_review" }), "HOUSEHOLD_NOT_APPROVED");
  assert.equal(confirmBlock({ ...f, type: "in_person", status: "declined" }), "NOT_OPEN");
});

test("event form: virtual can't be switched on without the recordings toggle or with a bad link; an already-virtual event isn't blocked", () => {
  assert.equal(eventRequestSettings({ virtualEnabled: true, meetUrl: MEET, youtubeUrl: YT }, { recordingsOn: false }).ok, false);
  assert.equal(eventRequestSettings({ virtualEnabled: true, meetUrl: MEET, youtubeUrl: YT }, { recordingsOn: true }).ok, true);
  assert.equal(eventRequestSettings({ virtualEnabled: true, meetUrl: MEET, youtubeUrl: YT }, { recordingsOn: false, current: { virtualEnabled: true } }).ok, true, "an unrelated edit of an already-virtual event");
  assert.equal(eventRequestSettings({ meetUrl: "http://meet.google.com/x" }, { recordingsOn: true }).ok, false, "https only");
  assert.equal(eventRequestSettings({ youtubeUrl: "https://evil.example.com/watch" }, { recordingsOn: true }).ok, false, "youtube hosts only");
  assert.equal(eventRequestSettings({ meetUrl: "https://example.com/meet.google.com" }, { recordingsOn: true }).ok, false);
});

// ── database flows ───────────────────────────────────────────────────────────
test("an invited, approved household RSVPs instantly; an uninvited one creates a request (and no RSVP)", async () => {
  const ev = await mkEvent();
  const invited = await mkPatient();
  await invite(ev.id, invited.id);
  const a = await rsvpOrRequest({ eventId: ev.id, patientId: invited.id, source: "modal", selection: SEL });
  assert.equal(a.kind, "rsvp");
  assert.equal(await prisma.rsvp.count({ where: { eventId: ev.id, patientId: invited.id, cancelledAt: null } }), 1);
  assert.equal(await prisma.rsvpRequest.count({ where: { eventId: ev.id, patientId: invited.id } }), 0);

  const outsider = await mkPatient();
  const b = await rsvpOrRequest({ eventId: ev.id, patientId: outsider.id, source: "modal", selection: SEL });
  assert.equal(b.kind, "request");
  assert.equal(b.kind === "request" && b.status, "pending");
  assert.equal(await prisma.rsvp.count({ where: { eventId: ev.id, patientId: outsider.id } }), 0);
  const again = await rsvpOrRequest({ eventId: ev.id, patientId: outsider.id, source: "modal", selection: SEL });
  assert.equal(again.kind === "request" && again.existing, true, "a second submit returns the same open request");
  assert.equal(await prisma.rsvpRequest.count({ where: { eventId: ev.id, patientId: outsider.id } }), 1);
});

test("a household in review saves a request that waits; an event by invitation refuses outsiders; a closed deadline refuses new requests", async () => {
  const ev = await mkEvent();
  const reviewing = await mkPatient({ review: "pending_review" });
  const r = await rsvpOrRequest({ eventId: ev.id, patientId: reviewing.id, source: "modal", selection: SEL });
  assert.equal(r.kind === "request" && r.status, "waiting_household_review");

  const closedByInvite = await mkEvent({ allow: false });
  const o = await mkPatient();
  assert.equal((await rsvpOrRequest({ eventId: closedByInvite.id, patientId: o.id, source: "modal", selection: SEL })).kind, "by_invitation");

  const late = await mkEvent({ deadline: new Date(Date.now() - 60_000) });
  assert.equal((await rsvpOrRequest({ eventId: late.id, patientId: o.id, source: "modal", selection: SEL })).kind, "closed");
});

test("registering from the modal creates a request that waits on household review, then moves to pending on approval", async () => {
  const ev = await mkEvent();
  const fresh = await mkPatient({ review: "pending_review" });
  const id = await createRegistrationRequest(ev.id, fresh.id);
  assert.ok(id);
  let req = await prisma.rsvpRequest.findUniqueOrThrow({ where: { id: id! } });
  assert.equal(req.status, "waiting_household_review");
  assert.equal(req.source, "registration");
  const actor = await board();
  assert.equal(await setReviewStatus(actor, fresh.id, "approved", null), true);
  req = await prisma.rsvpRequest.findUniqueOrThrow({ where: { id: id! } });
  assert.equal(req.status, "pending");
  assert.equal(await promoteWaitingRequests(fresh.id, actor), 0, "nothing left to promote");

  assert.equal(await createRegistrationRequest("not-an-event", fresh.id), null, "an unknown event id is ignored");
  const byInvite = await mkEvent({ allow: false });
  assert.equal(await createRegistrationRequest(byInvite.id, fresh.id), null, "an event that takes no requests is ignored");
});

test("in-person confirmation is blocked at capacity and counts confirmed in-person spots only (pending requests never count)", async () => {
  const ev = await mkEvent({ maxCapacity: 2 });
  const admin = await board();
  const [a, b, c] = [await mkPatient(), await mkPatient(), await mkPatient()];
  const ra = await rsvpOrRequest({ eventId: ev.id, patientId: a.id, source: "modal", selection: { primary: true, memberIds: [], guests: 1 } });
  const rb = await rsvpOrRequest({ eventId: ev.id, patientId: b.id, source: "modal", selection: SEL });
  const rc = await rsvpOrRequest({ eventId: ev.id, patientId: c.id, source: "modal", selection: SEL });
  assert.ok(ra.kind === "request" && rb.kind === "request" && rc.kind === "request");
  const idOf = (r: unknown) => (r as { requestId: string }).requestId;
  // three pending requests (4 people) over a capacity of 2: pending never counts, so the first confirm works
  const c1 = await confirmRequest({ requestId: idOf(ra), type: "in_person", adminId: admin });
  assert.equal(c1.ok, true);
  const c2 = await confirmRequest({ requestId: idOf(rb), type: "in_person", adminId: admin });
  assert.equal(c2.ok === false && c2.code, "AT_CAPACITY");
  assert.equal((await prisma.rsvpRequest.findUniqueOrThrow({ where: { id: idOf(rb) } })).status, "pending", "a refused confirm changes nothing");
  assert.equal(await prisma.rsvp.count({ where: { eventId: ev.id, patientId: b.id } }), 0);
  // waitlist it; later, when room appears, it can still be confirmed
  assert.equal((await waitlistRequest({ requestId: idOf(rb), adminId: admin })).ok, true);
  assert.equal((await prisma.rsvpRequest.findUniqueOrThrow({ where: { id: idOf(rb) } })).status, "waitlisted");
  await prisma.event.update({ where: { id: ev.id }, data: { maxCapacity: 5 } });
  assert.equal((await confirmRequest({ requestId: idOf(rb), type: "in_person", adminId: admin })).ok, true);
  assert.equal((await prisma.rsvpRequest.findUniqueOrThrow({ where: { id: idOf(rb) } })).status, "confirmed_in_person");
});

test("virtual confirmation is blocked unless the event's virtual option AND the recordings toggle are both on; virtual takes no seat", async () => {
  const admin = await board();
  const off = await mkEvent({ virtual: false });
  const on = await mkEvent({ virtual: true, maxCapacity: 1 });
  const p1 = await mkPatient(), p2 = await mkPatient();
  const r1 = await rsvpOrRequest({ eventId: off.id, patientId: p1.id, source: "modal", selection: SEL });
  const r2 = await rsvpOrRequest({ eventId: on.id, patientId: p2.id, source: "modal", selection: SEL });
  const id1 = (r1 as { requestId: string }).requestId, id2 = (r2 as { requestId: string }).requestId;
  const a = await confirmRequest({ requestId: id1, type: "virtual", adminId: admin, recordingsOn: true });
  assert.equal(a.ok === false && a.code, "VIRTUAL_OFF", "the event doesn't offer it");
  const b = await confirmRequest({ requestId: id2, type: "virtual", adminId: admin, recordingsOn: false });
  assert.equal(b.ok === false && b.code, "RECORDINGS_OFF", "the toggle is off");
  assert.equal(await prisma.invitation.count({ where: { eventId: { in: [off.id, on.id] } } }), 0, "refusals create nothing");
  assert.equal(await prisma.rsvp.count({ where: { eventId: { in: [off.id, on.id] } } }), 0);
  const c = await confirmRequest({ requestId: id2, type: "virtual", adminId: admin, recordingsOn: true });
  assert.equal(c.ok, true);
  const rsvp = await prisma.rsvp.findFirstOrThrow({ where: { eventId: on.id, patientId: p2.id } });
  assert.equal(rsvp.attendanceType, "virtual");
  // the one in-person seat is still free
  const p3 = await mkPatient();
  const r3 = await rsvpOrRequest({ eventId: on.id, patientId: p3.id, source: "modal", selection: SEL });
  assert.equal((await confirmRequest({ requestId: (r3 as { requestId: string }).requestId, type: "in_person", adminId: admin, recordingsOn: true })).ok, true);
});

test("confirming creates exactly one invitation and one RSVP, with the right attendance type and origin; a second confirm is refused", async () => {
  const admin = await board();
  const ev = await mkEvent({ virtual: true });
  for (const type of ["in_person", "virtual"] as const) {
    const p = await mkPatient();
    const r = (await rsvpOrRequest({ eventId: ev.id, patientId: p.id, source: "modal", selection: SEL })) as { requestId: string };
    const c = await confirmRequest({ requestId: r.requestId, type, adminId: admin, recordingsOn: true });
    assert.equal(c.ok, true, type);
    const invs = await prisma.invitation.findMany({ where: { eventId: ev.id, patientId: p.id } });
    assert.equal(invs.length, 1);
    assert.equal(invs[0].origin, "request");
    assert.equal(invs[0].attendanceType, type);
    assert.equal(invs[0].status, "rsvp_yes");
    const rsvps = await prisma.rsvp.findMany({ where: { eventId: ev.id, patientId: p.id, cancelledAt: null } });
    assert.equal(rsvps.length, 1);
    assert.equal(rsvps[0].attendanceType, type);
    const req = await prisma.rsvpRequest.findUniqueOrThrow({ where: { id: r.requestId } });
    assert.equal(req.status, type === "virtual" ? "confirmed_virtual" : "confirmed_in_person");
    assert.equal(req.invitationId, invs[0].id);
    assert.equal(req.rsvpId, rsvps[0].id);
    assert.equal(req.decidedByPatientId, admin);
    const again = await confirmRequest({ requestId: r.requestId, type, adminId: admin, recordingsOn: true });
    assert.equal(again.ok, false);
    assert.equal(await prisma.invitation.count({ where: { eventId: ev.id, patientId: p.id } }), 1);
    assert.equal(await prisma.rsvp.count({ where: { eventId: ev.id, patientId: p.id } }), 1);
  }
});

test("a household that is not approved yet can't be confirmed", async () => {
  const ev = await mkEvent();
  const p = await mkPatient({ review: "pending_review" });
  const r = (await rsvpOrRequest({ eventId: ev.id, patientId: p.id, source: "modal", selection: SEL })) as { requestId: string };
  const c = await confirmRequest({ requestId: r.requestId, type: "in_person", adminId: await board() });
  assert.equal(c.ok === false && c.code, "HOUSEHOLD_NOT_APPROVED");
});

test("decline: reason stored, EVENT_FULL refused (use the waitlist), resubmission rules apply", async () => {
  const admin = await board();
  const ev = await mkEvent();
  const mk = async () => { const p = await mkPatient(); const r = (await rsvpOrRequest({ eventId: ev.id, patientId: p.id, source: "modal", selection: SEL })) as { requestId: string }; return { p, id: r.requestId }; };
  const x = await mk();
  assert.equal((await declineRequest({ requestId: x.id, reason: "EVENT_FULL", adminId: admin })).ok, false);
  assert.equal((await declineRequest({ requestId: x.id, reason: "nonsense", adminId: admin })).ok, false);
  assert.equal((await declineRequest({ requestId: x.id, reason: "NOT_ELIGIBLE_FOR_EVENT", adminId: admin })).ok, true);
  const row = await prisma.rsvpRequest.findUniqueOrThrow({ where: { id: x.id } });
  assert.deepEqual([row.status, row.declineReason, row.decidedByPatientId], ["declined", "NOT_ELIGIBLE_FOR_EVENT", admin]);
  assert.equal((await rsvpOrRequest({ eventId: ev.id, patientId: x.p.id, source: "modal", selection: SEL })).kind, "blocked");
  assert.equal((await declineRequest({ requestId: x.id, reason: "OTHER", adminId: admin })).ok, false, "already decided");

  const y = await mk();
  assert.equal((await declineRequest({ requestId: y.id, reason: "FAMILY_WITHDREW", adminId: admin })).ok, true);
  assert.equal((await rsvpOrRequest({ eventId: ev.id, patientId: y.p.id, source: "modal", selection: SEL })).kind, "request", "FAMILY_WITHDREW reopens");
});

test("withdraw: an unconfirmed request becomes withdrawn; a confirmed one cancels its RSVP through the existing path", async () => {
  const admin = await board();
  const ev = await mkEvent();
  const a = await mkPatient(), b = await mkPatient();
  const ra = (await rsvpOrRequest({ eventId: ev.id, patientId: a.id, source: "portal", selection: SEL })) as { requestId: string };
  assert.equal((await withdrawRequest({ requestId: ra.requestId, patientId: b.id })).ok, false, "only the household's own request");
  assert.equal((await withdrawRequest({ requestId: ra.requestId, patientId: a.id })).ok, true);
  assert.equal((await prisma.rsvpRequest.findUniqueOrThrow({ where: { id: ra.requestId } })).status, "withdrawn");
  assert.equal((await rsvpOrRequest({ eventId: ev.id, patientId: a.id, source: "portal", selection: SEL })).kind, "request", "can ask again after withdrawing");

  const rb = (await rsvpOrRequest({ eventId: ev.id, patientId: b.id, source: "modal", selection: SEL })) as { requestId: string };
  await confirmRequest({ requestId: rb.requestId, type: "in_person", adminId: admin });
  assert.equal((await withdrawRequest({ requestId: rb.requestId, patientId: b.id })).ok, true);
  const req = await prisma.rsvpRequest.findUniqueOrThrow({ where: { id: rb.requestId } });
  assert.equal(req.status, "confirmed_in_person", "the request keeps its decision");
  assert.ok((await prisma.rsvp.findUniqueOrThrow({ where: { id: req.rsvpId! } })).cancelledAt, "the RSVP is cancelled");
});

test("a matched invitation can be switched to virtual (when allowed) and the household's RSVP follows", async () => {
  const admin = await board();
  const ev = await mkEvent({ virtual: true });
  const p = await mkPatient();
  const inv = await invite(ev.id, p.id);
  assert.equal((await setInvitationAttendance({ invitationId: inv.id, type: "virtual", adminId: admin, recordingsOn: false })).ok, false);
  assert.equal((await setInvitationAttendance({ invitationId: inv.id, type: "virtual", adminId: admin, recordingsOn: true })).ok, true);
  assert.equal((await prisma.invitation.findUniqueOrThrow({ where: { id: inv.id } })).attendanceType, "virtual");
  // an RSVP made from a virtual invitation is virtual
  const r = await rsvpOrRequest({ eventId: ev.id, patientId: p.id, source: "emailed_link", selection: SEL });
  assert.equal(r.kind, "rsvp");
  assert.equal((await prisma.rsvp.findFirstOrThrow({ where: { eventId: ev.id, patientId: p.id } })).attendanceType, "virtual");
});

// ── emails and public pages ──────────────────────────────────────────────────
test("virtual links appear in virtual confirmations/reminders and nowhere else; in-person emails never carry them", async () => {
  const ev = await mkEvent({ virtual: true });
  const p = await mkPatient({ first: "Vee" });
  const full = await prisma.patient.findUniqueOrThrow({ where: { id: p.id }, include: { contactProfile: true } });
  sent.length = 0;
  await sendRsvpEmail({ kind: "confirmation", patient: full, event: ev, partySize: 2, token: generateToken(), attendanceType: "virtual" });
  await sendRsvpEmail({ kind: "reminder", patient: full, event: ev, partySize: 2, token: generateToken(), attendanceType: "virtual" });
  assert.equal(sent.length, 2);
  for (const m of sent) { assert.ok(m.html.includes(MEET) && m.html.includes(YT), m.subject); assert.ok(!m.html.includes("/api/checkin-qr/"), "no QR in a virtual email"); }

  sent.length = 0;
  await sendRsvpEmail({ kind: "confirmation", patient: full, event: ev, partySize: 2, token: generateToken(), attendanceType: "in_person" });
  await sendRsvpEmail({ kind: "reminder", patient: full, event: ev, partySize: 2, token: generateToken(), attendanceType: "in_person" });
  await sendRsvpEmail({ kind: "cancelled", patient: full, event: ev, partySize: 2, attendanceType: "virtual" });
  await sendRequestEmail({ kind: "received", patient: full, event: ev });
  await sendRequestEmail({ kind: "waitlisted", patient: full, event: ev });
  await sendRequestEmail({ kind: "declined", patient: full, event: ev });
  assert.equal(sent.length, 6);
  for (const m of sent) assert.ok(!m.html.includes(MEET) && !m.html.includes(YT) && !/meet\.google|youtube/i.test(m.html), m.subject);

  const plain = await render(EventInvitation({ lang: "en", firstName: "A", eventTitle: "T", eventDate: "d", eventTime: "t", location: "Hall", rsvpUrl: "https://x/y", unsubscribeUrl: "https://x/u" }));
  assert.ok(!/meet\.google|youtube/i.test(plain), "an in-person invitation has no links");
  const withLinks = await render(EventInvitation({ lang: "es", firstName: "A", eventTitle: "T", eventDate: "d", eventTime: "t", location: "Hall", rsvpUrl: "https://x/y", unsubscribeUrl: "https://x/u", virtual: { meetUrl: MEET, youtubeUrl: YT } }));
  assert.ok(withLinks.includes(MEET) && withLinks.includes(YT));
});

test("sendInvitations: links go only to invitations marked virtual, only while virtual is allowed", async () => {
  const ev = await mkEvent({ virtual: true });
  const admin = await board();
  const pv = await mkPatient(), pi = await mkPatient();
  await invite(ev.id, pv.id, { status: "pending", attendanceType: "virtual" });
  await invite(ev.id, pi.id, { status: "pending" });
  sent.length = 0;
  const r = await sendInvitations(ev.id, admin, { recordingsOn: true });
  assert.equal(r.sent, 2);
  const to = (email: string | null) => sent.find((m) => [m.to].flat().includes(email!));
  assert.ok(to(pv.email)!.html.includes(MEET), "the virtual invitation has the links");
  assert.ok(!to(pi.email)!.html.includes(MEET), "the in-person one does not");
  // recordings off: even a virtual invitation carries no links
  const ev2 = await mkEvent({ virtual: true });
  const pw = await mkPatient();
  await invite(ev2.id, pw.id, { status: "pending", attendanceType: "virtual" });
  sent.length = 0;
  await sendInvitations(ev2.id, admin, { recordingsOn: false });
  assert.ok(sent.length === 1 && !/meet\.google|youtube/i.test(sent[0].html));
});

test("the confirm emails: in person gets the QR and no links; virtual gets links and no QR (end to end through confirmRequest)", async () => {
  const admin = await board();
  const ev = await mkEvent({ virtual: true });
  const a = await mkPatient(), b = await mkPatient();
  const ra = (await rsvpOrRequest({ eventId: ev.id, patientId: a.id, source: "modal", selection: SEL })) as { requestId: string };
  const rb = (await rsvpOrRequest({ eventId: ev.id, patientId: b.id, source: "modal", selection: SEL })) as { requestId: string };
  sent.length = 0;
  await confirmRequest({ requestId: ra.requestId, type: "in_person", adminId: admin, recordingsOn: true });
  const inPerson = sent.find((m) => [m.to].flat().includes(a.email!))!;
  assert.ok(inPerson.html.includes("/api/checkin-qr/") && !inPerson.html.includes(MEET) && !inPerson.html.includes(YT));
  await confirmRequest({ requestId: rb.requestId, type: "virtual", adminId: admin, recordingsOn: true });
  const virtual = sent.find((m) => [m.to].flat().includes(b.email!))!;
  assert.ok(virtual.html.includes(MEET) && virtual.html.includes(YT) && !virtual.html.includes("/api/checkin-qr/"));
});

test("the decline email contains no reason code (and no reason at all), in both languages", async () => {
  const admin = await board();
  const ev = await mkEvent();
  for (const lang of ["en", "es"] as const) {
    const p = await mkPatient({ lang });
    const r = (await rsvpOrRequest({ eventId: ev.id, patientId: p.id, source: "modal", selection: SEL })) as { requestId: string };
    sent.length = 0;
    assert.equal((await declineRequest({ requestId: r.requestId, reason: "NOT_ELIGIBLE_FOR_EVENT", adminId: admin })).ok, true);
    const m = sent.find((x) => [x.to].flat().includes(p.email!))!;
    assert.ok(m, "a decline email was sent");
    for (const code of DECLINE_REASONS) assert.ok(!m.html.includes(code) && !m.subject.includes(code), code);
    assert.ok(!/NOT_ELIGIBLE|not eligible|no elegible|duplicate|duplicad|full|lleno/i.test(m.html), "no reason in any wording");
  }
  const rendered = await render(RsvpRequestEmail({ kind: "declined", lang: "en", firstName: "A", eventTitle: "T", eventDate: "d", eventTime: "t" }));
  assert.ok(rendered.includes("sorry"));
});

test("public pages and routes never carry the virtual links", () => {
  assert.ok(!("meetUrl" in publicEventSelect) && !("youtubeUrl" in publicEventSelect) && !("virtualEnabled" in publicEventSelect));
  const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(f) ? [p] : []; });
  const publicFiles = [...walk("src/app/(public)"), ...walk("src/app/api/events"), ...walk("src/components/events"), ...walk("src/components/rsvp"), "src/lib/event-utils.ts"];
  for (const f of publicFiles) {
    const src = readFileSync(f, "utf8");
    assert.ok(!/meetUrl|youtubeUrl/.test(src), `${f} must not touch the virtual links`);
  }
  // the only places that read them: emails, the call list, the admin screens and the event save
  const readers = [...walk("src")].filter((f) => /meetUrl|youtubeUrl/.test(readFileSync(f, "utf8")));
  for (const f of readers) assert.ok(/messages\/|lib\/rsvp\/|lib\/invitations\/send|components\/admin\/|app\/admin\/|app\/api\/admin\/|VirtualSettings|call-list/.test(f), `unexpected reader: ${f}`);
});

// ── call list ────────────────────────────────────────────────────────────────
test("the call list shows only households with no email, with the right script, and calls are logged by code", async () => {
  const admin = await board();
  const ev = await mkEvent({ virtual: true });
  const phoneOnly = await mkPatient({ email: null, phone: "9155550101", lang: "es" });
  const withEmail = await mkPatient({ phone: "9155550102" });
  const noPhone = await mkPatient({ email: null, phone: null });
  await invite(ev.id, phoneOnly.id, { status: "sent" });
  await invite(ev.id, withEmail.id, { status: "sent" });
  await invite(ev.id, noPhone.id, { status: "sent" });
  // a no-email household whose request the board confirmed virtual: they need the confirmation by phone
  const vp = await mkPatient({ email: null, phone: "9155550103" });
  const rq = (await rsvpOrRequest({ eventId: ev.id, patientId: vp.id, source: "board", selection: SEL })) as { requestId: string };
  assert.equal((await confirmRequest({ requestId: rq.requestId, type: "virtual", adminId: admin, recordingsOn: true })).ok, true);

  const rows = await eventCallList(ev.id, { recordingsOn: true });
  const ids = rows.map((r) => r.patientId);
  assert.ok(ids.includes(phoneOnly.id) && ids.includes(vp.id));
  assert.ok(!ids.includes(withEmail.id), "a household with an email is not on the call list");
  assert.ok(!ids.includes(noPhone.id), "nothing to call without a number");
  for (const r of rows) { const p = await prisma.patient.findUniqueOrThrow({ where: { id: r.patientId } }); assert.equal(p.email, null); }
  const a = rows.find((r) => r.patientId === phoneOnly.id)!;
  assert.deepEqual([a.purpose, a.language, a.script.kind], ["invitation", "es", "in_person"]);
  assert.ok(a.script.kind === "in_person" && a.script.title.startsWith("Evento"), "the script is in the household's language");
  const v = rows.find((r) => r.patientId === vp.id)!;
  assert.deepEqual([v.purpose, v.attendanceType, v.script.kind], ["confirmation", "virtual", "virtual"]);
  assert.ok(v.script.kind === "virtual" && v.script.meetUrl === MEET && v.script.youtubeUrl === YT);
  // virtual links are never in the script while virtual is off
  const off = await eventCallList(ev.id, { recordingsOn: false });
  assert.equal(off.find((r) => r.patientId === vp.id)!.script.kind, "in_person");

  assert.equal((await logCall({ eventId: ev.id, patientId: phoneOnly.id, purpose: "invitation", outcome: "VOICEMAIL", adminId: admin })).ok, true);
  assert.equal((await logCall({ eventId: ev.id, patientId: phoneOnly.id, purpose: "invitation", outcome: "free text note", adminId: admin })).ok, false, "outcomes are codes");
  assert.equal((await logCall({ eventId: ev.id, patientId: phoneOnly.id, purpose: "other", outcome: "REACHED", adminId: admin })).ok, false);
  const log = await prisma.invitationCallLog.findFirstOrThrow({ where: { eventId: ev.id, patientId: phoneOnly.id } });
  assert.deepEqual([log.outcome, log.source, log.calledByPatientId, log.purpose], ["VOICEMAIL", "manual", admin, "invitation"]);
  assert.ok(log.invitationId);
  assert.equal((await eventCallList(ev.id, { recordingsOn: true })).find((r) => r.patientId === phoneOnly.id)!.lastCall?.outcome, "VOICEMAIL");
  assert.deepEqual([...CALL_OUTCOMES], ["REACHED", "VOICEMAIL", "NO_ANSWER", "WRONG_NUMBER", "CALLBACK_NEEDED"]);
});

// ── contact preferences ──────────────────────────────────────────────────────
test("\"also send to\" adds only confirmed adults with an email, and they receive the invitation and confirmation", async () => {
  const mem = (status: string, age: string, email: string | null) => ({ firstName: "M", relationship: "spouse_partner", ageGroup: age, status, email });
  const p = await mkPatient({ first: "Prim" });
  const mk = (d: ReturnType<typeof mem>) => prisma.householdMember.create({ data: { patientId: p.id, ...d } });
  const ok = await mk(mem("confirmed", "18_plus", `${tag}-ok@example.org`));
  const pending = await mk(mem("pending", "18_plus", `${tag}-pending@example.org`));
  const minor = await mk(mem("not_required", "6_12", null));
  const noEmail = await mk(mem("confirmed", "18_plus", null));
  const declined = await mk(mem("declined", "18_plus", `${tag}-declined@example.org`));
  const all = await prisma.householdMember.findMany({ where: { patientId: p.id } });
  assert.deepEqual(pickAlsoSendIds(all, [ok.id, pending.id, minor.id, noEmail.id, declined.id, "ghost"]), [ok.id], "only the confirmed adult with an email");

  const actor = { type: "family", memberId: null } as const;
  for (const bad of [pending.id, minor.id, noEmail.id, declined.id, "ghost"]) assert.deepEqual(await setAlsoSendTo(p.id, [ok.id, bad], actor), { ok: false, error: "invalid" }, bad);
  assert.equal((await prisma.patient.findUniqueOrThrow({ where: { id: p.id } })).alsoSendToMemberIds.length, 0, "a refused change stores nothing");
  const r = await setAlsoSendTo(p.id, [ok.id], actor);
  assert.deepEqual(r.ok && r.ids, [ok.id]);
  assert.deepEqual((await alsoSendRecipients(p.id)).map((x) => x.email), [`${tag}-ok@example.org`]);

  // a member who is later removed or no longer confirmed drops out without anyone editing the list
  const ev = await mkEvent();
  await invite(ev.id, p.id, { status: "pending" });
  sent.length = 0;
  await sendInvitations(ev.id, await board(), { recordingsOn: false });
  const recipients = sent.flatMap((m) => [m.to].flat());
  assert.ok(recipients.includes(p.email!) && recipients.includes(`${tag}-ok@example.org`));
  assert.ok(!recipients.some((x) => /pending|declined/.test(String(x))));
  const full = await prisma.patient.findUniqueOrThrow({ where: { id: p.id }, include: { contactProfile: true } });
  sent.length = 0;
  await sendRsvpEmail({ kind: "confirmation", patient: full, event: ev, partySize: 1, token: generateToken() });
  assert.deepEqual(sent.flatMap((m) => [m.to].flat()).sort(), [p.email, `${tag}-ok@example.org`].sort());
  sent.length = 0;
  await sendRsvpEmail({ kind: "reminder", patient: full, event: ev, partySize: 1, token: generateToken() });
  assert.equal(sent.length, 1, "reminders go to the primary only");
  await prisma.householdMember.update({ where: { id: ok.id }, data: { status: "declined" } });
  assert.deepEqual(await alsoSendRecipients(p.id), []);
});

test("\"can this number get texts\": primary and adults, needs a phone, stored only; registration accepts it", async () => {
  const p = await mkPatient({ phone: "9155550111" });
  const noPhone = await mkPatient({ phone: null });
  const adult = await prisma.householdMember.create({ data: { patientId: p.id, firstName: "A", relationship: "spouse_partner", ageGroup: "18_plus", status: "confirmed", email: `${tag}-a@example.org`, phone: "9155550112" } });
  const actor = { type: "family", memberId: null } as const;
  assert.equal((await setPhoneCanText(p.id, { kind: "primary" }, true, actor)).ok, true);
  assert.equal((await prisma.patient.findUniqueOrThrow({ where: { id: p.id } })).phoneCanText, true);
  assert.equal((await setPhoneCanText(p.id, { kind: "member", memberId: adult.id }, false, actor)).ok, true);
  assert.equal((await prisma.householdMember.findUniqueOrThrow({ where: { id: adult.id } })).phoneCanText, false);
  assert.deepEqual(await setPhoneCanText(noPhone.id, { kind: "primary" }, true, actor), { ok: false, error: "no_phone" });
  assert.deepEqual(await setPhoneCanText(p.id, { kind: "primary" }, "yes", actor), { ok: false, error: "invalid" });
  const v = validatePatientInput({ firstName: "A", lastName: "B", email: "", phone: "9155550113", phoneCanText: true, address: {}, language: "en", familySize: 1, diagnoses: [], consentDataAndContact: true, consentMedia: false, attestation: true });
  assert.ok(v.ok && v.value.phoneCanText === true);
  const none = validatePatientInput({ firstName: "A", lastName: "B", email: "a@example.org", phone: "", phoneCanText: true, address: {}, language: "en", familySize: 1, diagnoses: [], consentDataAndContact: true, consentMedia: false, attestation: true });
  assert.ok(none.ok && none.value.phoneCanText === null, "no phone, nothing to mark");
});

// ── logging ──────────────────────────────────────────────────────────────────
test("every action is logged with ids, statuses and reason codes only", async () => {
  const rows = await audits([...patients, ...events]);
  const actions = new Set(rows.map((r) => r.action));
  for (const a of ["RSVP_REQUEST_CREATED", "RSVP_REQUEST_PROMOTED", "RSVP_REQUEST_CONFIRMED", "RSVP_REQUEST_WAITLISTED", "RSVP_REQUEST_DECLINED", "RSVP_REQUEST_WITHDRAWN", "INVITATION_ATTENDANCE_CHANGED", "INVITATION_CALL_LOGGED", "ALSO_SEND_TO_CHANGED", "PHONE_TEXT_PREF_CHANGED"]) assert.ok(actions.has(a as never), `${a} was logged`);
  const codes = rows.filter((r) => r.action === "RSVP_REQUEST_DECLINED").map((r) => (r.changes as { reasonCode?: string }).reasonCode);
  assert.ok(codes.includes("NOT_ELIGIBLE_FOR_EVENT"), "the reason code is in the log");
  for (const r of rows) {
    const text = `${r.details ?? ""} ${JSON.stringify(r.changes ?? {})}`;
    assert.ok(!/[^\s@]+@[^\s@]+\.[^\s@]+/.test(text), `no email address in ${r.action}`);
    assert.ok(!/\b\d{3}[-. ]?\d{3}[-. ]?\d{4}\b/.test(text), `no phone number in ${r.action}`);
    assert.ok(!/Fam\d|Vee|Prim|Test/.test(text), `no names in ${r.action}`);
    assert.ok(!/meet\.google|youtube/i.test(text), `no links in ${r.action}`);
  }
});

// ── the modal ────────────────────────────────────────────────────────────────
const NOTICES = { recorded: false, captions: false };
/** SSR escapes apostrophes and ampersands; compare against the plain text. */
const unescapeHtml = (h: string) => h.replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/&quot;/g, '"');
const modal = (view: EventRsvpView, locale: "en" | "es", full = false) =>
  unescapeHtml(renderToString(createElement(RsvpModal, { view, locale, eventId: "ev-1", eventSlug: "winter-2026", turnstileSiteKey: null, notices: NOTICES, full, defaultOpen: true })));

test("the modal renders every flow in both languages, as an accessible dialog", () => {
  const views: [string, EventRsvpView][] = [
    ["anon", { kind: "anon", byInvitation: false }],
    ["anon by invitation", { kind: "anon", byInvitation: true }],
    ["member direct", { kind: "member", firstName: "Ana", options: [{ id: "m1", label: "Luis", relationship: "child", ageGroup: "6_12", status: "not_required" }], path: "direct", reviewing: false }],
    ["member request", { kind: "member", firstName: "Ana", options: [], path: "request", reviewing: false }],
    ["member in review", { kind: "member", firstName: "Ana", options: [], path: "request", reviewing: true }],
    ["request waiting", { kind: "request", requestId: "r1", status: "waiting_household_review" }],
    ["request pending", { kind: "request", requestId: "r1", status: "pending" }],
    ["request waitlisted", { kind: "request", requestId: "r1", status: "waitlisted" }],
    ["already", { kind: "already", partySize: 2, attendanceType: "in_person" }],
    ["already virtual", { kind: "already", partySize: 2, attendanceType: "virtual" }],
    ["by invitation", { kind: "by_invitation" }],
    ["blocked", { kind: "blocked" }],
  ];
  for (const locale of ["en", "es"] as const) {
    const t = rsvpModalTranslation[locale];
    for (const [name, view] of views) {
      const html = modal(view, locale);
      assert.ok(html.includes('role="dialog"') && html.includes('aria-modal="true"') && html.includes("aria-labelledby"), `${name} ${locale}: dialog semantics`);
      assert.ok(html.includes(`aria-label="${t.close}"`) && html.includes(t.title), `${name} ${locale}: close button and title`);
      assert.ok(!/undefined|\[object/.test(html), `${name} ${locale}: no missing text`);
    }
    const anon = modal({ kind: "anon", byInvitation: false }, locale);
    // the three choices
    assert.ok(anon.includes(t.registerTitle) && anon.includes(t.emailTitle) && anon.includes(t.phoneTitle), `${locale}: the three choices`);
    assert.ok(anon.includes("/register-info?event=ev-1") && anon.includes("mode=phone"), `${locale}: the event is carried through registration`);
    const inv = modal({ kind: "anon", byInvitation: true }, locale);
    assert.ok(!inv.includes(t.registerTitle) && inv.includes('type="email"'), `${locale}: by invitation offers only the email flow`);
    assert.ok(modal({ kind: "member", firstName: "A", options: [], path: "direct", reviewing: false }, locale).includes(`>${t.rsvp}<`), `${locale}: direct button`);
    assert.ok(modal({ kind: "member", firstName: "A", options: [], path: "request", reviewing: true }, locale).includes(t.reviewNote), `${locale}: review note`);
    assert.ok(modal({ kind: "member", firstName: "A", options: [], path: "request", reviewing: false }, locale, true).includes(t.full), `${locale}: full-event note`);
  }
  // closed: only the button, no dialog
  const closed = renderToString(createElement(RsvpModal, { view: { kind: "anon", byInvitation: false }, locale: "en", eventId: "e", eventSlug: "e", turnstileSiteKey: null, notices: NOTICES, full: false }));
  assert.ok(closed.includes("RSVP now") && !closed.includes('role="dialog"'));
});

test("modal, RSVP page and registration strings exist in both languages with the same keys", () => {
  assert.deepEqual(Object.keys(rsvpModalTranslation.en).sort(), Object.keys(rsvpModalTranslation.es).sort());
  assert.deepEqual(Object.keys(rsvpPageTranslation.en).sort(), Object.keys(rsvpPageTranslation.es).sort());
  for (const k of Object.keys(rsvpModalTranslation.en)) assert.ok(rsvpModalTranslation.es[k].trim(), `ES ${k} is not empty`);
  const reg = readFileSync("src/translation/registerInfoPage.ts", "utf8");
  for (const k of ["eventNote", "phoneMode", "phoneModeNote", "successCall", "successEvent", "canText"]) assert.equal((reg.match(new RegExp(`\\b${k}:`, "g")) ?? []).length, 2, `${k} in EN and ES`);
});

test("the admin screens and routes are gated by canManageEvents / canManageUsers", () => {
  for (const f of ["src/app/api/admin/events/[id]/requests/[requestId]/route.ts", "src/app/api/admin/events/[id]/requests/offer-virtual/route.ts", "src/app/api/admin/events/[id]/call-log/route.ts", "src/app/api/admin/events/[id]/invitations/[invId]/attendance/route.ts"]) assert.ok(readFileSync(f, "utf8").includes('requirePermission("canManageEvents")'), f);
  assert.ok(readFileSync("src/app/api/admin/patients/[id]/contact-prefs/route.ts", "utf8").includes('requirePermission("canManageUsers")'));
  assert.ok(readFileSync("src/app/admin/events/[id]/requests/page.tsx", "utf8").includes('admin.can("canManageEvents")'));
});

// ── targeted events: sorting requests and offering virtual ───────────────────
/** A household with these diagnoses (the primary's) and, optionally, a child. */
async function mkFamily(o: { diagnoses?: string[]; child?: { diagnoses?: string[] }; lang?: "en" | "es"; email?: string | null; phone?: string | null } = {}) {
  const p = await mkPatient({ lang: o.lang, email: o.email, phone: o.phone });
  await prisma.patient.update({ where: { id: p.id }, data: { primaryDiagnoses: o.diagnoses ?? [] } });
  if (o.child) await prisma.householdMember.create({ data: { patientId: p.id, firstName: "Kid", lastName: "Test", relationship: "child", ageGroup: "6_12", status: "not_required", statedDiagnoses: o.child.diagnoses ?? [] } });
  return p;
}
/** An open request, as a household that wasn't invited makes it. */
async function ask(eventId: string, patientId: string): Promise<string> {
  const r = await rsvpOrRequest({ eventId, patientId, source: "modal", selection: SEL });
  assert.equal(r.kind, "request");
  return (r as { requestId: string }).requestId;
}
const matches = async (eventId: string, patientId: string) => {
  const [e, p] = await Promise.all([
    prisma.event.findUniqueOrThrow({ where: { id: eventId }, include: { targeting: true } }),
    prisma.patient.findUniqueOrThrow({ where: { id: patientId }, include: { householdMembers: true } }),
  ]);
  return householdMatchesTargeting(eligiblePeople(p.primaryDiagnoses, p.householdMembers), e.targeting);
};

test("which events are targeted: a condition or an age group", () => {
  assert.equal(isTargetedEvent(null), false);
  assert.equal(isTargetedEvent({ targetConditions: [], targetAgeGroups: [] }), false);
  assert.equal(isTargetedEvent({ targetConditions: [], targetAgeGroups: ["not_an_age"] }), false);
  assert.equal(isTargetedEvent({ targetConditions: ["hemophilia_a"], targetAgeGroups: [] }), true);
  assert.equal(isTargetedEvent({ targetConditions: [], targetAgeGroups: ["6_12"] }), true);
});

test("requests sort into matching and not matching by condition and by age group; the offer refuses the matching ones", async () => {
  const admin = await board();
  const byCondition = await mkEvent({ virtual: true, targetConditions: ["hemophilia_a"] });
  const byAge = await mkEvent({ virtual: true, targetAgeGroups: ["6_12"] });
  const both = await mkEvent({ virtual: true, targetConditions: ["hemophilia_a"], targetAgeGroups: ["6_12"] });
  const primaryHasIt = await mkFamily({ diagnoses: ["hemophilia_a"] });
  const childHasIt = await mkFamily({ child: { diagnoses: ["hemophilia_a"] } });
  const childWithout = await mkFamily({ child: {} });
  const neither = await mkFamily({ diagnoses: ["von_willebrand"] });

  assert.deepEqual(await Promise.all([primaryHasIt, childHasIt, childWithout, neither].map((p) => matches(byCondition.id, p.id))), [true, true, false, false]);
  // any member in the age group is enough: the whole household matches
  assert.deepEqual(await Promise.all([primaryHasIt, childHasIt, childWithout, neither].map((p) => matches(byAge.id, p.id))), [false, true, true, false]);
  // condition and age group must be the same person
  assert.deepEqual(await Promise.all([primaryHasIt, childHasIt, childWithout, neither].map((p) => matches(both.id, p.id))), [false, true, false, false]);

  for (const [ev, ok, no] of [[byCondition, primaryHasIt, neither], [byAge, childWithout, neither]] as const) {
    const [a, b] = [await ask(ev.id, ok.id), await ask(ev.id, no.id)];
    const results = await offerVirtual({ eventId: ev.id, requestIds: [a, b], adminId: admin, recordingsOn: true });
    assert.deepEqual(results.map((r) => (r.ok ? "offered" : r.code)), ["MATCHES", "offered"]);
    assert.equal((await prisma.rsvpRequest.findUniqueOrThrow({ where: { id: a } })).status, "pending", "a matching request is left alone");
  }
  const plain = await mkEvent({ virtual: true });
  const r = await offerVirtual({ eventId: plain.id, requestIds: [await ask(plain.id, neither.id)], adminId: admin, recordingsOn: true });
  assert.deepEqual(r.map((x) => !x.ok && x.code), ["NOT_TARGETED"]);
});

test("bulk offer: confirms each as virtual, one email each in their language with the links, and never says why", async () => {
  const admin = await board();
  const ev = await mkEvent({ virtual: true, maxCapacity: 1, targetConditions: ["hemophilia_a"] });
  const en = await mkFamily({ lang: "en" }), es = await mkFamily({ lang: "es", diagnoses: ["von_willebrand"] });
  const noEmail = await mkFamily({ email: null, phone: "9155550120" });
  const ids = [await ask(ev.id, en.id), await ask(ev.id, es.id), await ask(ev.id, noEmail.id)];
  sent.length = 0;
  const results = await offerVirtual({ eventId: ev.id, requestIds: ids, adminId: admin, recordingsOn: true });
  assert.deepEqual(results.map((r) => (r.ok ? r.emailSent : r.code)), [true, true, "NO_EMAIL"]);

  for (const [i, p] of [[0, en], [1, es]] as const) {
    assert.equal((await prisma.rsvpRequest.findUniqueOrThrow({ where: { id: ids[i] } })).status, "confirmed_virtual");
    const rsvp = await prisma.rsvp.findFirstOrThrow({ where: { eventId: ev.id, patientId: p.id }, include: { attendees: true } });
    assert.equal(rsvp.attendanceType, "virtual");
    assert.ok(rsvp.attendees.length > 0, "attendee rows exist");
    assert.equal((await prisma.invitation.findUniqueOrThrow({ where: { eventId_patientId: { eventId: ev.id, patientId: p.id } } })).attendanceType, "virtual");
  }
  assert.equal(await activeHeadcount(ev.id), 0, "virtual takes no seat");
  assert.equal((await prisma.rsvpRequest.findUniqueOrThrow({ where: { id: ids[2] } })).status, "pending", "no email: left for a phone call");

  assert.equal(sent.length, 2, "one email per family offered");
  const OFFER = {
    en: "In-person spots at this meeting are reserved for the families it was planned for. We'd love for you to join us online:",
    es: "Los lugares en persona de esta reunión están reservados para las familias para quienes se planeó. Nos encantaría que nos acompañe en línea:",
  };
  const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");
  for (const [p, lang] of [[en, "en"], [es, "es"]] as const) {
    const mine = sent.filter((m) => [m.to].flat().includes(p.email!));
    assert.equal(mine.length, 1, `${lang}: exactly one`);
    const { html, subject } = mine[0];
    assert.ok(html.includes(MEET) && html.includes(YT) && !html.includes("/api/checkin-qr/"), `${lang}: the links, no QR`);
    const body = text(html);
    assert.ok(body.includes(OFFER[lang]), `${lang}: the offer wording`);
    assert.ok(body.indexOf(OFFER[lang]) < body.indexOf(lang === "es" ? "Sus enlaces" : "Your links"), `${lang}: followed by the links`);
    assert.ok(!body.includes(OFFER[lang === "es" ? "en" : "es"]), `${lang}: one language`);
    // the organization's own name and addresses are not about this family
    const words = `${subject} ${body}`.split(ORG_NAME).join("").replace(/\S+@\S+|https?:\/\/\S+|\S*hemoelpaso\S*/gi, "");
    assert.ok(!/eligib|elegib|requisit|diagn|h(a)?emophil|hemofil|willebrand|bleeding|sangrado|coagula|\bcondition|condici[oó]n|\bage\b|\bedad\b|qualif|califica|\bmatch/i.test(words), `${lang}: no eligibility or diagnosis words`);
  }
  // an ordinary virtual confirmation keeps its own wording
  sent.length = 0;
  await sendRequestEmail({ kind: "virtual", patient: en, event: ev, partySize: 1 });
  assert.ok(!text(sent[0].html).includes(OFFER.en));

  // the offer's own audit row: request, event and outcome only
  const rows = await prisma.auditLog.findMany({ where: { resourceId: { in: ids }, action: "RSVP_REQUEST_CONFIRMED" } });
  assert.equal(rows.length, 2);
  for (const r of rows) assert.deepEqual(r.changes, { eventId: ev.id, requestId: r.resourceId, outcome: "offered" });

  // offering again does nothing
  sent.length = 0;
  const again = await offerVirtual({ eventId: ev.id, requestIds: [ids[0]], adminId: admin, recordingsOn: true });
  assert.deepEqual(again.map((r) => !r.ok && r.code), ["NOT_OPEN"]);
  assert.equal(sent.length, 0);
});

test("no offer without the virtual switch, the recordings toggle and both links", async () => {
  const links = { meetUrl: MEET, youtubeUrl: YT };
  assert.equal(virtualOfferReady({ virtualEnabled: true, ...links }, true), true);
  assert.equal(virtualOfferReady({ virtualEnabled: false, ...links }, true), false);
  assert.equal(virtualOfferReady({ virtualEnabled: true, ...links }, false), false);
  assert.equal(virtualOfferReady({ virtualEnabled: true, meetUrl: null, youtubeUrl: YT }, true), false);
  assert.equal(virtualOfferReady({ virtualEnabled: true, meetUrl: MEET, youtubeUrl: null }, true), false);

  const admin = await board();
  const off = await mkEvent({ virtual: false, targetConditions: ["hemophilia_a"] });
  const on = await mkEvent({ virtual: true, targetConditions: ["hemophilia_a"] });
  const fam = await mkFamily();
  const [a, b] = [await ask(off.id, fam.id), await ask(on.id, fam.id)];
  sent.length = 0;
  assert.deepEqual((await offerVirtual({ eventId: off.id, requestIds: [a], adminId: admin, recordingsOn: true })).map((r) => !r.ok && r.code), ["VIRTUAL_OFF"]);
  assert.deepEqual((await offerVirtual({ eventId: on.id, requestIds: [b], adminId: admin, recordingsOn: false })).map((r) => !r.ok && r.code), ["RECORDINGS_OFF"]);
  assert.deepEqual((await offerVirtual({ eventId: off.id, requestIds: [b], adminId: admin, recordingsOn: true })).map((r) => !r.ok && r.code), ["NOT_FOUND"], "another event's request");
  assert.equal(sent.length, 0);
  assert.equal((await declineRequest({ requestId: a, reason: "NOT_ELIGIBLE_FOR_EVENT", adminId: admin })).ok, true, "declining still works with the switch off");
});

test("the requests page splits targeted events, and the offer is disabled with its reason until virtual is ready", () => {
  const row = (id: string, o: Partial<RequestRow> = {}): RequestRow => ({
    id, name: `Name ${id}`, status: "pending", source: "modal", createdAt: new Date().toISOString(), language: "en", partySize: 1,
    matchesTargeting: false, phoneOnly: false, noEmail: false, inPersonBlock: null, virtualBlock: null, canWaitlist: true, ...o,
  });
  const router = { push() {}, replace() {}, refresh() {}, back() {}, forward() {}, prefetch() {} };
  const render_ = (rows: RequestRow[], targeted: boolean, offerReady: boolean) => unescapeHtml(renderToString(createElement(
    AppRouterContext.Provider, { value: router },
    createElement(RequestsManager, { eventId: "e", rows, history: [], capacity: { max: null, taken: 0, remaining: null }, virtual: { enabled: offerReady, recordingsOn: true }, targeted, offerReady }),
  )));
  const t = requestsPageText.en;
  const rows = [row("m1", { matchesTargeting: true }), row("o1"), row("o2"), row("o3", { noEmail: true, phoneOnly: true })];
  const buttons = (html: string) => html.match(new RegExp(`<button[^>]*>${t.offer}</button>`, "g")) ?? [];

  const off = render_(rows, true, false);
  assert.ok(off.includes(t.matches(1)) && off.includes(t.other(3)), "both groups, counted");
  assert.ok(off.indexOf("Name m1") < off.indexOf(t.other(3)) && off.indexOf("Name o1") > off.indexOf(t.other(3)), "each in its group");
  assert.ok(off.includes(t.notReady) && /add the Meet and YouTube links/.test(off));
  assert.equal(buttons(off).length, 2);
  assert.ok(buttons(off).every((b) => b.includes('disabled=""')), "disabled");
  assert.ok(off.includes(t.noEmail) && off.includes(">Decline</button>"));

  const on = render_(rows, true, true);
  assert.ok(!on.includes(t.notReady));
  assert.ok(buttons(on).every((b) => !b.includes('disabled=""')), "enabled");
  assert.equal(on.split(t.noEmail).length - 1, 1, "only the family with no email is a phone call");

  const plain = render_(rows, false, true);
  assert.ok(!plain.includes(t.offer) && !plain.includes(t.other(3)) && !plain.includes(t.noEmail), "untargeted: unchanged");
  assert.ok(plain.includes("Confirm virtual"));
  for (const k of Object.keys(requestsPageText.en)) assert.ok(k in requestsPageText.es, `ES ${k}`);
});

test("without canManageEvents, online RSVPs of a condition-targeted event are not counted or listed; in person ones are", async () => {
  const admin = await board();
  const events_ = {
    condition: await mkEvent({ virtual: true, targetConditions: ["hemophilia_a"] }),
    age: await mkEvent({ virtual: true, targetAgeGroups: ["6_12"] }),
    open: await mkEvent({ virtual: true }),
  };
  for (const [kind, ev] of Object.entries(events_)) {
    const inPerson = await mkFamily({ diagnoses: ["hemophilia_a"] }), online = await mkFamily();
    await confirmRequest({ requestId: await ask(ev.id, inPerson.id), type: "in_person", adminId: admin, recordingsOn: true });
    await confirmRequest({ requestId: await ask(ev.id, online.id), type: "virtual", adminId: admin, recordingsOn: true });
    for (const p of [inPerson, online]) await prisma.checkIn.create({ data: { eventId: ev.id, patientId: p.id, attendeeRole: "patient", sessionToken: generateToken(), sessionExpiresAt: new Date(Date.now() + 864e5) } });

    for (const manages of [true, false]) {
      const can = (perm: string) => manages && perm === "canManageEvents";
      const seen = kind === "condition" && !manages ? [inPerson.id] : [inPerson.id, online.id].sort();
      const rsvps = await prisma.rsvp.findMany({ where: { eventId: ev.id, ...visibleRsvps(can) } });
      assert.deepEqual(rsvps.map((r) => r.patientId).sort(), seen, `${kind} rsvps, manages=${manages}`);
      const counted = await prisma.event.findUniqueOrThrow({ where: { id: ev.id }, include: { _count: { select: { rsvps: { where: { cancelledAt: null, ...visibleRsvps(can) } } } } } });
      assert.equal(counted._count.rsvps, seen.length, `${kind} count, manages=${manages}`);
      const checkIns = await prisma.checkIn.findMany({ where: { ...(await visibleCheckIns(can, ev.id)), eventId: ev.id } });
      assert.deepEqual(checkIns.map((c) => c.patientId).sort(), seen, `${kind} check-ins, manages=${manages}`);
    }
  }
});

test("call lists never hold a family that asked and didn't match a targeted event", async () => {
  const admin = await board();
  for (const target of [{ targetConditions: ["hemophilia_a"] }, { targetAgeGroups: ["6_12"] }]) {
    const ev = await mkEvent({ virtual: true, ...target });
    const phone = (i: number) => ({ email: null, phone: `915555013${i}` });
    const matchingOnline = await mkFamily({ ...phone(1), diagnoses: ["hemophilia_a"], child: {} });
    const otherOnline = await mkFamily(phone(2));
    const exception = await mkFamily(phone(3));
    await confirmRequest({ requestId: await ask(ev.id, matchingOnline.id), type: "virtual", adminId: admin, recordingsOn: true });
    await confirmRequest({ requestId: await ask(ev.id, otherOnline.id), type: "virtual", adminId: admin, recordingsOn: true });
    await confirmRequest({ requestId: await ask(ev.id, exception.id), type: "in_person", adminId: admin, recordingsOn: true });
    const ids = (await eventCallList(ev.id, { recordingsOn: true })).map((r) => r.patientId);
    assert.ok(ids.includes(matchingOnline.id), "matching, confirmed online: called");
    assert.ok(!ids.includes(otherOnline.id), "offered online: never on a call list");
    assert.ok(ids.includes(exception.id), "confirmed in person: called like anyone attending");
  }
});

// ── one answer per household per event ───────────────────────────────────────────────────────────────────────

/** Run matching, then keep only this file's households on the list, so a send never touches other dev rows. */
async function generateForTest(eventId: string) {
  await generateInvitations(eventId);
  await prisma.invitation.deleteMany({ where: { eventId, patientId: { notIn: patients } } });
}
const rowOf = (eventId: string, patientId: string) => prisma.invitation.findUniqueOrThrow({ where: { eventId_patientId: { eventId, patientId } } });
const mailTo = (email: string | null) => sent.filter((m) => [m.to].flat().includes(email!));
/** Invitation emails are the ones with an unsubscribe link. */
const invitationsTo = (email: string | null) => mailTo(email).filter((m) => m.html.includes("/api/unsubscribe"));

test("registration with a request, household approved, request approved: one QR confirmation, never an invitation", async () => {
  const admin = await board();
  const ev = await mkEvent();
  const fam = await mkPatient({ review: "pending_review" });
  sent.length = 0;
  const id = (await createRegistrationRequest(ev.id, fam.id))!;
  assert.equal(await setReviewStatus(admin, fam.id, "approved", null), true);
  assert.equal((await confirmRequest({ requestId: id, type: "in_person", adminId: admin })).ok, true);
  const qr = mailTo(fam.email).filter((m) => m.html.includes("/api/checkin-qr/"));
  assert.equal(qr.length, 1, "approving in person sends the confirmation with the QR");

  await generateForTest(ev.id);
  await sendInvitations(ev.id, admin, { recordingsOn: false });
  await generateForTest(ev.id); // re-running matching changes nothing
  await sendInvitations(ev.id, admin, { recordingsOn: false });
  assert.equal(invitationsTo(fam.email).length, 0);
  assert.equal(mailTo(fam.email).filter((m) => m.html.includes("/api/checkin-qr/")).length, 1);
  const row = await rowOf(ev.id, fam.id);
  assert.deepEqual([row.status, row.attendanceType, row.sentAt], ["rsvp_yes", "in_person", null]);
});

test("a request open at generation: row says requested, no email, no way around the board; confirm makes it yes, cancel makes it no", async () => {
  const admin = await board();
  const ev = await mkEvent();
  const waiting = await mkPatient({ review: "pending_review" });
  const pend = await mkPatient();
  const waitId = (await createRegistrationRequest(ev.id, waiting.id))!;
  const pendId = await ask(ev.id, pend.id);
  const listed = await mkPatient();
  await waitlistRequest({ requestId: await ask(ev.id, listed.id), adminId: admin });
  sent.length = 0;
  await generateForTest(ev.id);
  await sendInvitations(ev.id, admin, { recordingsOn: false });
  // matching only takes approved households: one still waiting for review gets no row and no email yet
  assert.equal(await prisma.invitation.count({ where: { eventId: ev.id, patientId: waiting.id } }), 0);
  await setReviewStatus(admin, waiting.id, "approved", null);
  await generateForTest(ev.id);
  await sendInvitations(ev.id, admin, { recordingsOn: false });
  for (const p of [waiting, pend, listed]) {
    assert.equal((await rowOf(ev.id, p.id)).status, "requested");
    assert.equal(invitationsTo(p.email).length, 0);
  }
  // the mirrored row is not an invitation: asking again returns the same open request, and a direct RSVP is refused
  const again = await rsvpOrRequest({ eventId: ev.id, patientId: pend.id, source: "portal", selection: SEL });
  assert.equal(again.kind === "request" && again.requestId, pendId);
  assert.equal((await rsvpYes({ eventId: ev.id, patientId: pend.id, selection: SEL, source: "portal" })).ok, false);
  await prisma.event.update({ where: { id: ev.id }, data: { eventDate: new Date(Date.now() + 3_600_000) } }); // soonest, so it is in the family page's first 20
  const open = await openEventsFor(pend.id);
  assert.equal(open.find((e) => e.id === ev.id)?.asRequest, true);

  for (const [p, requestId] of [[waiting, waitId], [pend, pendId]] as const) {
    assert.equal((await confirmRequest({ requestId, type: "in_person", adminId: admin })).ok, true);
    assert.equal((await rowOf(ev.id, p.id)).status, "rsvp_yes");
  }
  assert.equal((await audits([pend.id])).filter((a) => a.action === "RSVP_APPROVAL_OVERRIDDEN").length, 0, "a normal confirm is not an override");

  assert.equal((await withdrawRequest({ requestId: pendId, patientId: pend.id })).ok, true);
  assert.equal((await rowOf(ev.id, pend.id)).status, "rsvp_no");
  await sendInvitations(ev.id, admin, { recordingsOn: false });
  assert.equal(invitationsTo(pend.email).length, 0);
});

test("a decided or withdrawn request mirrors as no, before or after the row exists, and never as an invitation", async () => {
  const admin = await board();
  const ev = await mkEvent();
  const early = await mkPatient(), late = await mkPatient(), gone = await mkPatient(), online = await mkPatient();
  const virtualEv = await mkEvent({ virtual: true });
  // decided before matching
  await declineRequest({ requestId: await ask(ev.id, early.id), reason: "OTHER", adminId: admin });
  const goneId = await ask(ev.id, gone.id);
  await withdrawRequest({ requestId: goneId, patientId: gone.id });
  // decided after the row exists
  const lateId = await ask(ev.id, late.id);
  sent.length = 0;
  await generateForTest(ev.id);
  assert.equal((await rowOf(ev.id, late.id)).status, "requested");
  await declineRequest({ requestId: lateId, reason: "OTHER", adminId: admin });
  await sendInvitations(ev.id, admin, { recordingsOn: false });
  for (const p of [early, late, gone]) {
    assert.equal((await rowOf(ev.id, p.id)).status, "rsvp_no");
    assert.equal(invitationsTo(p.email).length, 0);
  }
  assert.equal((await rsvpOrRequest({ eventId: ev.id, patientId: early.id, source: "portal", selection: SEL })).kind, "blocked");
  assert.equal((await rsvpYes({ eventId: ev.id, patientId: early.id, selection: SEL, source: "portal" })).ok, false);

  await confirmRequest({ requestId: await ask(virtualEv.id, online.id), type: "virtual", adminId: admin, recordingsOn: true });
  await generateForTest(virtualEv.id);
  const row = await rowOf(virtualEv.id, online.id);
  assert.deepEqual([row.status, row.attendanceType], ["rsvp_yes", "virtual"]);
});

test("a row still waiting to be sent is settled by an answer that arrived later (RSVP or request)", async () => {
  const admin = await board();
  const ev = await mkEvent();
  const answered = await mkPatient(), asked = await mkPatient({ review: "pending_review" });
  await invite(ev.id, answered.id, { status: "pending" });
  await invite(ev.id, asked.id, { status: "pending" });
  await rsvpYes({ eventId: ev.id, patientId: answered.id, selection: SEL, source: "manual", boardOverride: true });
  await ask(ev.id, asked.id);
  assert.equal((await rowOf(ev.id, answered.id)).status, "rsvp_yes");
  assert.equal((await rowOf(ev.id, asked.id)).status, "requested");
  // rows left unanswered by older code are put right before anything is sent
  await prisma.invitation.updateMany({ where: { eventId: ev.id }, data: { status: "pending" } });
  sent.length = 0;
  const r = await sendInvitations(ev.id, admin, { recordingsOn: false });
  assert.equal(r.sent, 0);
  assert.equal(invitationsTo(answered.email).length + invitationsTo(asked.email).length, 0);
});

test("adding a family that already answered is refused, in English and Spanish", async () => {
  const ev = await mkEvent();
  const fam = await mkPatient(), other = await mkPatient();
  await ask(ev.id, fam.id);
  assert.equal((await householdAnswers(ev.id, fam.id)).size, 1);
  assert.equal((await householdAnswers(ev.id, other.id)).size, 0);
  const route = readFileSync(join(process.cwd(), "src/app/api/admin/events/[id]/invitations/route.ts"), "utf8");
  assert.ok(/householdAnswers\(params\.id, patientId\)[^\n]*already_answered[^\n]*409/.test(route));
  assert.equal(invitationErrorsTranslation.en.already_answered, "This family already answered for this event.");
  assert.equal(invitationErrorsTranslation.es.already_answered, "Esta familia ya respondió para este evento.");
});
