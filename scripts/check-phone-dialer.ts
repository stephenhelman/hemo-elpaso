/**
 * The board dialer, server side. Run: npm run check:phone-dialer
 * (db-guard refuses production; DEV database; the switch, routing and permission rows are put back, throw-away rows
 * deleted. Nothing rings and Twilio is never contacted: calls are placed through a stand-in, and TWILIO_MODE is set to
 * allowlist here only so that the TwiML holds a <Dial> for the made-up numbers.)
 *  - who may: canUseDialer by default for President and VP, assignable to Secretary and Treasurer; the switch; tokens
 *  - the server looks the number up and refuses withdrawn consent, merged records and anything but a strict US number
 *  - browser calls and "Ring my phone" end to end with signed webhooks; checks are repeated before dialing
 *  - a result is saved only for your own call and that household, once; call list and review history
 *  - no health information for reviewers; no phone number in a record or the audit log
 *  - capture mode, retention (1 year) and household merges
 */
import "./_load-env";
import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { after, before, test } from "node:test";
import { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "../src/lib/db";
import { cellLock, resolveMatrix, validateMatrix } from "../src/lib/permission-rules";
import { DEFAULT_MATRIX, ROLE_KEYS, type Matrix, type Permission } from "../src/lib/permission-catalog";
import { RATE_LIMIT_PREFIX } from "../src/lib/rate-limit";
import { loadActor, dutyNumberFor, type DialerActor } from "../src/lib/dialer/actor";
import { resolveTarget } from "../src/lib/dialer/target";
import { callSummary, issueToken, saveOutcome, startCall } from "../src/lib/dialer/service";
import { CALL_LIMIT, START_TTL_MS, twilioIdentity } from "../src/lib/dialer/rules";
import { ROUTING_KEY } from "../src/lib/phone/store";
import { emptyRouting } from "../src/lib/phone/definitions";
import { phoneDialerOn } from "../src/lib/phone/system";
import { loadReviewHistory } from "../src/lib/review/history";
import { loadReviewQueue } from "../src/lib/review/queue";
import { setReviewStatus } from "../src/lib/review/service";
import { eventCallList } from "../src/lib/rsvp/call-list";
import { purgeDialerCalls } from "../src/lib/retention";
import { mergePeople } from "../src/lib/identity/merge";
import { clearTwilioOutbox, twilioOutbox } from "../src/lib/twilio/outbox";
import type { OutboundCall } from "../src/lib/twilio/client";
import { POST as browserRoute } from "../src/app/api/twilio/voice/dialer/route";
import { POST as answerRoute } from "../src/app/api/twilio/voice/dialer/answer/route";
import { POST as connectRoute } from "../src/app/api/twilio/voice/dialer/connect/route";
import { POST as statusRoute } from "../src/app/api/twilio/voice/dialer/status/route";
import { POST as doneRoute } from "../src/app/api/twilio/voice/dialer/done/route";
import { POST as lineRoute } from "../src/app/api/twilio/voice/dialer/line/route";
import { restoreFlag, saveFlag, setFlag } from "./_phone-flag";

const tag = `dial${Date.now()}`;
const startedAt = new Date();
const HOEP = "+19155550100", OWN = "+19155550170";
const FAMILY = Array.from({ length: 12 }, (_, i) => `+1915555${String(2100 + i)}`);
const SID = `AC${"8".repeat(32)}`, APP = `AP${"8".repeat(32)}`, TOKEN = "dialer-check-token", BASE = "https://hemoelpaso.org";
const ENV = {
  TWILIO_MODE: "allowlist", TWILIO_DEV_ALLOWLIST: [OWN, ...FAMILY].join(","), TWILIO_ACCOUNT_SID: SID, TWILIO_AUTH_TOKEN: TOKEN, TWILIO_PHONE_NUMBER: HOEP,
  TWILIO_API_KEY_SID: `SK${"8".repeat(32)}`, TWILIO_API_KEY_SECRET: "check-secret", TWILIO_TWIML_APP_SID: APP, NEXT_PUBLIC_SITE_URL: BASE,
};
Object.assign(process.env, ENV);

const patients: string[] = [], events: string[] = [];
const sid = () => `CA${randomBytes(16).toString("hex")}`;
const DAY = 864e5;
let president = "", secretary = "", coordinator = "", adminAccount = "";
let switchBefore: Awaited<ReturnType<typeof saveFlag>>;
let routingBefore: Prisma.JsonValue | undefined;
type Cell = { role: string; permission: string; granted: boolean; updatedBy: string | null };
let cellsBefore: Cell[] = [];
const placed: OutboundCall[] = [];
const deps = { createCall: async (_c: unknown, call: OutboundCall) => { placed.push(call); return { sid: sid() }; } };

async function boardMember(name: string, role: "PRESIDENT" | "SECRETARY" | "EVENTS_COORDINATOR", patientRole = "board") {
  const p = await prisma.patient.create({
    data: { email: `${tag}.${name}@hemoelpaso.org`, role: patientRole, source: "web", contactProfile: { create: { firstName: name, lastName: tag } }, boardRoles: { create: [{ role, assignedBy: "test" }] } },
  });
  patients.push(p.id);
  return p.id;
}
let next = 0;
async function household(name: string, o: { phone?: string | null; consent?: boolean | null; status?: string; email?: string | null } = {}) {
  const p = await prisma.patient.create({
    data: {
      email: o.email === undefined ? `${tag}.${name}@example.org` : o.email, role: "patient", source: "web", reviewStatus: o.status ?? "pending_review", familySize: 1,
      primaryDiagnoses: ["hemophilia_a"], statedDiagnoses: ["hemophilia_a"],
      contactProfile: { create: { firstName: name, lastName: tag, phone: o.phone === undefined ? FAMILY[next++ % FAMILY.length] : o.phone } },
      ...(o.consent === null ? {} : { consentRecords: { create: [{ type: "data_and_contact", granted: o.consent ?? true, textVersion: "v3", method: "web" }] } }),
    },
    include: { contactProfile: true },
  });
  patients.push(p.id);
  return { id: p.id, phone: p.contactProfile!.phone! };
}
const actor = async (id: string): Promise<DialerActor> => (await loadActor(id))!;
const rowOf = (id: string) => prisma.phoneCall.findUniqueOrThrow({ where: { id } });
const setCell = (role: string, permission: string, granted: boolean) =>
  prisma.rolePermission.upsert({ where: { role_permission: { role, permission } }, create: { role, permission, granted }, update: { granted } });

before(async () => {
  switchBefore = await saveFlag("phone_dialer");
  await setFlag("phone_dialer", true);
  routingBefore = (await prisma.appSetting.findUnique({ where: { key: ROUTING_KEY } }))?.value;
  cellsBefore = await prisma.rolePermission.findMany({ where: { permission: { in: ["canUseDialer", "canReviewRegistrations", "canManageEvents", "canManageUsers"] } }, select: { role: true, permission: true, granted: true, updatedBy: true } });
  await prisma.rolePermission.deleteMany({ where: { permission: { in: ["canUseDialer", "canReviewRegistrations", "canManageEvents", "canManageUsers"] } } });
  president = await boardMember("Pres", "PRESIDENT");
  secretary = await boardMember("Sec", "SECRETARY");
  coordinator = await boardMember("Coord", "EVENTS_COORDINATOR");
  adminAccount = await boardMember("Admin", "PRESIDENT", "admin");
});
after(async () => {
  await restoreFlag("phone_dialer", switchBefore);
  await prisma.appSetting.deleteMany({ where: { key: ROUTING_KEY } });
  if (routingBefore !== undefined) await prisma.appSetting.create({ data: { key: ROUTING_KEY, value: routingBefore as Prisma.InputJsonValue } });
  await prisma.rolePermission.deleteMany({ where: { permission: { in: ["canUseDialer", "canReviewRegistrations", "canManageEvents", "canManageUsers"] } } });
  if (cellsBefore.length) await prisma.rolePermission.createMany({ data: cellsBefore });
  await prisma.appSetting.deleteMany({ where: { OR: patients.map((p) => ({ key: { startsWith: RATE_LIMIT_PREFIX, endsWith: p } })) } });
  await prisma.auditLog.deleteMany({ where: { OR: [{ patientId: { in: patients } }, { resourceId: { in: patients } }, { resourceType: "PhoneCall", createdAt: { gte: startedAt } }, { resourceType: "InvitationCallLog", createdAt: { gte: startedAt } }] } });
  await prisma.event.deleteMany({ where: { id: { in: events } } });
  await prisma.invitationCallLog.deleteMany({ where: { patientId: { in: patients } } });
  await prisma.patient.deleteMany({ where: { id: { in: patients } } });
  await prisma.$disconnect();
});

const sign = (url: string, params: Record<string, string>) => createHmac("sha1", TOKEN).update(url + Object.keys(params).sort().map((k) => k + params[k]).join("")).digest("base64");
async function hit(handler: (r: NextRequest) => Promise<Response>, path: string, params: Record<string, string>, signed = true) {
  const all = { AccountSid: SID, ...params };
  const res = await handler(new NextRequest(`${BASE}${path}`, {
    method: "POST", body: new URLSearchParams(all).toString(),
    headers: { "content-type": "application/x-www-form-urlencoded", "x-twilio-signature": signed ? sign(`${BASE}${path}`, all) : "bad" },
  }));
  return { status: res.status, text: await res.text() };
}
const browserHit = (callId: string, userId: string, CallSid: string, extra: Record<string, string> = {}) =>
  hit(browserRoute, "/api/twilio/voice/dialer", { CallSid, From: `client:${twilioIdentity(userId)}`, ApplicationSid: APP, callId, ...extra });
async function start(userId: string, body: Record<string, unknown>) {
  const r = await startCall(await actor(userId), { purpose: "verification", mode: "browser", ...body }, deps);
  assert.ok(r.ok, JSON.stringify(r));
  return r;
}
const errorOf = (r: { ok: boolean; error?: string }) => (r.ok ? "ok" : r.error);

// ───────────────────────── who ─────────────────────────
test("canUseDialer: President and VP by default; Secretary and Treasurer can be given it; nobody else, ever", () => {
  const holders = (m: Matrix, p: Permission) => ROLE_KEYS.filter((r) => m[r].includes(p)).sort();
  assert.deepEqual(holders(DEFAULT_MATRIX, "canUseDialer"), ["PRESIDENT", "VICE_PRESIDENT"]);
  const all = resolveMatrix(ROLE_KEYS.map((role) => ({ role, permission: "canUseDialer", granted: true })));
  assert.deepEqual(holders(all, "canUseDialer"), ["PRESIDENT", "SECRETARY", "TREASURER", "VICE_PRESIDENT"]);
  const given: Matrix = JSON.parse(JSON.stringify(DEFAULT_MATRIX)); given.SECRETARY.push("canUseDialer"); given.TREASURER.push("canUseDialer");
  assert.equal(validateMatrix(given).ok, true);
  for (const role of ["EVENTS_COORDINATOR", "BOARD_MEMBER_AT_LARGE"] as const) {
    const m: Matrix = JSON.parse(JSON.stringify(DEFAULT_MATRIX)); m[role].push("canUseDialer");
    assert.equal(validateMatrix(m).ok, false, role);
  }
  assert.equal(cellLock("ADMIN", "canUseDialer")?.reason, "admin_no_data");
});

test("tokens: only with the permission and the switch on", async () => {
  for (const [who, id] of [["secretary (not assigned)", secretary], ["coordinator", coordinator], ["admin@", adminAccount]] as const) {
    assert.equal(errorOf(await issueToken(await actor(id))), "forbidden", who);
  }
  const t = await issueToken(await actor(president));
  assert.ok(t.ok && t.token && t.ttlSeconds === 600);
  const payload = JSON.parse(Buffer.from(t.token!.split(".")[1], "base64url").toString());
  assert.equal(payload.grants.identity, twilioIdentity(president));
  assert.equal(payload.grants.voice.outgoing.application_sid, APP);
  await setFlag("phone_dialer", false);
  try {
    assert.equal(await phoneDialerOn(), false);
    assert.equal(errorOf(await issueToken(await actor(president))), "dialer_off");
    const h = await household("off");
    assert.equal(errorOf(await startCall(await actor(president), { householdId: h.id, purpose: "verification", mode: "browser" }, deps)), "dialer_off");
  } finally { await setFlag("phone_dialer", true); }
  assert.equal(await phoneDialerOn(async () => { throw new Error("db"); }), false, "unreadable is off");
});

test("starting a call: the right screen's permission, and a family that may be called", async () => {
  const ok = await household("ok");
  const call = async (id: string, body: Record<string, unknown>) => errorOf(await startCall(await actor(id), { purpose: "verification", mode: "browser", ...body }, deps));
  assert.equal(await call(coordinator, { householdId: ok.id }), "forbidden");
  assert.equal(await call(secretary, { householdId: ok.id }), "forbidden", "Secretary has no dialer until it is assigned");
  await setCell("SECRETARY", "canUseDialer", true);
  assert.equal(await call(secretary, { householdId: ok.id }), "ok", "assigned: calls from the review queue");
  assert.equal(await call(secretary, { householdId: ok.id, purpose: "invitation", eventId: "e" }), "forbidden", "but not from a call list");

  for (const [name, o, error] of [
    ["never-consented", { consent: null }, "no_consent"], ["withdrawn", { consent: false }, "no_consent"], ["nophone", { phone: null }, "no_phone"],
    ["dashes", { phone: "915-555-2199" }, "bad_number"], ["mexico", { phone: "+526565552199" }, "bad_number"], ["canada", { phone: "+14165552199" }, "bad_number"],
    ["tollfree", { phone: "+18005552199" }, "bad_number"], ["itself", { phone: HOEP }, "bad_number"], ["approved", { status: "approved" }, "not_in_queue"],
  ] as const) assert.equal(await call(president, { householdId: (await household(name, o)).id }), error, name);
  // consent is the newest record
  const again = await household("again", { consent: false });
  await prisma.consentRecord.create({ data: { patientId: again.id, type: "data_and_contact", granted: true, textVersion: "v3", method: "phone", createdAt: new Date(Date.now() + 1000) } });
  assert.equal(await call(president, { householdId: again.id }), "ok");
  const merged = await household("merged");
  await prisma.patient.update({ where: { id: merged.id }, data: { role: "merged", mergedIntoId: ok.id, mergedAt: new Date() } });
  assert.equal(await call(president, { householdId: merged.id }), "merged");
  assert.equal(await call(president, { householdId: "nobody" }), "not_found");
  assert.equal(await call(president, { householdId: coordinator }), "not_found", "a board-only record is not a household");
  for (const body of [{}, { householdId: ok.id, mode: "carrier" }, { householdId: ok.id, purpose: "sales" }, { householdId: ok.id, eventId: "e" }, { householdId: ok.id, purpose: "invitation" }]) {
    assert.equal(await call(president, body), "bad_request", JSON.stringify(body));
  }
});

test("an adult member is called on their own number, only once confirmed and consenting", async () => {
  const h = await household("home");
  const member = await prisma.householdMember.create({ data: { patientId: h.id, firstName: "Adult", lastName: tag, relationship: "spouse_partner", ageGroup: "18_plus", status: "confirmed", phone: FAMILY[11] } });
  assert.equal(errorOf(await resolveTarget(h.id, member.id)), "no_consent");
  await prisma.consentRecord.create({ data: { householdMemberId: member.id, type: "data_and_contact", granted: true, textVersion: "v3", method: "web" } });
  const t = await resolveTarget(h.id, member.id);
  assert.ok(t.ok && t.number === FAMILY[11] && t.name === `Adult ${tag}`);
  assert.equal(errorOf(await resolveTarget((await household("other")).id, member.id)), "not_found", "a member of another household");
  const r = await start(president, { householdId: h.id, memberId: member.id });
  const x = await browserHit(r.callId, president, sid());
  assert.ok(x.text.includes(FAMILY[11]) && !x.text.includes(h.phone));
});

test("a browser call: the server dials the number on record from HOEP's number, never recorded; one use", async () => {
  const h = await household("browser");
  const r = await start(president, { householdId: h.id, number: "+19155552199", to: "+19155552199" });
  let row = await rowOf(r.callId);
  assert.deepEqual([row.callSid, row.dialedAt, row.userId, row.householdId, row.purpose, row.mode], [null, null, president, h.id, "verification", "browser"]);
  const CallSid = sid();
  const path = "/api/twilio/voice/dialer";
  assert.equal((await hit(browserRoute, path, { CallSid, From: `client:${twilioIdentity(president)}`, ApplicationSid: APP, callId: r.callId }, false)).status, 403, "unsigned");
  for (const [why, x] of [
    ["someone else's call", await browserHit(r.callId, secretary, sid())],
    ["another app", await browserHit(r.callId, president, sid(), { ApplicationSid: `AP${"1".repeat(32)}` })],
    ["from a phone", await hit(browserRoute, path, { CallSid, From: "+19155550161", ApplicationSid: APP, callId: r.callId })],
    ["unknown id", await browserHit("nope", president, sid())],
    ["no id, a number instead", await hit(browserRoute, path, { CallSid, From: `client:${twilioIdentity(president)}`, ApplicationSid: APP, To: FAMILY[0] })],
  ] as const) assert.ok(x.status === 200 && !x.text.includes("<Dial"), why);
  assert.equal((await rowOf(r.callId)).callSid, null, "refusals leave it unused");

  const x = await browserHit(r.callId, president, CallSid, { To: "+19155552199" });
  assert.match(x.text, new RegExp(`<Dial answerOnBridge="true" callerId="\\${HOEP}" timeout="45" timeLimit="3600" action="/api/twilio/voice/dialer/done\\?c=${r.callId}" method="POST">`));
  assert.ok(x.text.includes(`>${h.phone}</Number>`) && !x.text.includes("2199") && !/record/i.test(x.text));
  row = await rowOf(r.callId);
  assert.ok(row.callSid === CallSid && row.startedAt && row.dialedAt && !row.endedAt);
  assert.ok(!(await browserHit(r.callId, president, sid())).text.includes("<Dial"), "a second call can't reuse it");

  const summary = async () => { const s = await callSummary(await actor(president), r.callId); assert.ok(s.ok); return s.call; };
  assert.equal((await summary()).stage, "calling");
  await hit(statusRoute, "/api/twilio/voice/dialer/status", { CallSid: sid(), ParentCallSid: CallSid, CallStatus: "in-progress" });
  assert.equal((await summary()).stage, "connected");
  await hit(statusRoute, "/api/twilio/voice/dialer/status", { CallSid: sid(), ParentCallSid: CallSid, CallStatus: "completed", CallDuration: "73" });
  const done = await hit(doneRoute, `/api/twilio/voice/dialer/done?c=${r.callId}`, { CallSid, DialCallStatus: "no-answer", DialCallDuration: "0" });
  assert.ok(done.text.includes("<Hangup/>") && !done.text.includes("<Say"), "the browser is told by the page, not a voice");
  const s = await summary();
  assert.deepEqual([s.stage, s.dialStatus, s.durationSeconds, s.callSid, s.name], ["ended", "completed", 73, CallSid, `browser ${tag}`]);
  assert.ok(!JSON.stringify(s).includes(h.phone));
  assert.equal(errorOf(await callSummary(await actor(secretary), r.callId)), "not_found", "only your own calls");
});

test("everything is checked again before dialing: consent, permission, the switch, and a short life", async () => {
  const refused = async (why: string, change: () => Promise<unknown>, undo: () => Promise<unknown> = async () => {}, by = secretary) => {
    const h = await household(`re-${why.replace(/\W/g, "")}`);
    const r = await start(by, { householdId: h.id });
    await change.call(null);
    if (why === "withdrawn") await prisma.consentRecord.create({ data: { patientId: h.id, type: "data_and_contact", granted: false, textVersion: "v3", method: "phone", createdAt: new Date(Date.now() + 1000) } });
    try {
      const x = await browserHit(r.callId, by, sid());
      assert.ok(!x.text.includes("<Dial"), why);
      const row = await rowOf(r.callId);
      assert.deepEqual([row.dialStatus, row.dialedAt], ["refused", null], why);
      assert.equal(errorOf(await saveOutcome(await actor(by), { callSid: row.callSid, householdId: h.id, outcome: "NO_ANSWER" })), by === secretary && why === "permission" ? "forbidden" : "not_dialed", why);
    } finally { await undo(); }
  };
  await refused("withdrawn", async () => {});
  await refused("permission", () => setCell("SECRETARY", "canUseDialer", false), () => setCell("SECRETARY", "canUseDialer", true));
  await refused("switch", () => setFlag("phone_dialer", false), () => setFlag("phone_dialer", true));
  const h = await household("stale");
  const r = await start(president, { householdId: h.id });
  await prisma.phoneCall.update({ where: { id: r.callId }, data: { createdAt: new Date(Date.now() - START_TTL_MS - 1000) } });
  assert.ok(!(await browserHit(r.callId, president, sid())).text.includes("<Dial"), "stale");
});

test("a result: only for your call and that household, a purpose's own codes, once; in the review history", async () => {
  const h = await household("result"), other = await household("result-other");
  const r = await start(secretary, { householdId: h.id });
  const CallSid = sid();
  await browserHit(r.callId, secretary, CallSid);
  await hit(doneRoute, `/api/twilio/voice/dialer/done?c=${r.callId}`, { CallSid, DialCallStatus: "completed", DialCallDuration: "12" });
  const me = await actor(secretary);
  const save = async (a: DialerActor, o: Record<string, unknown>) => errorOf(await saveOutcome(a, { callSid: CallSid, householdId: h.id, outcome: "REACHED_CONFIRMED", ...o }));
  assert.equal(await save(await actor(president), {}), "not_found", "another person's call");
  assert.equal(await save(me, { householdId: other.id }), "not_found", "another household");
  assert.equal(await save(me, { callSid: sid() }), "not_found", "an unknown call");
  assert.equal(await save(me, { callSid: undefined }), "bad_request");
  assert.equal(await save(me, { outcome: "VOICEMAIL" }), "bad_request", "a call list code");
  assert.equal(await save(await actor(coordinator), {}), "forbidden");
  const both = await Promise.all([saveOutcome(me, { callSid: CallSid, householdId: h.id, outcome: "REACHED_CONFIRMED" }), saveOutcome(me, { callSid: CallSid, householdId: h.id, outcome: "REACHED_CONFIRMED" })]);
  assert.deepEqual(both.map(errorOf).sort(), ["already_saved", "ok"]);
  assert.equal(await save(me, {}), "already_saved");
  assert.equal(await prisma.invitationCallLog.count({ where: { patientId: h.id } }), 0);
  assert.equal((await prisma.patient.findUniqueOrThrow({ where: { id: h.id } })).reviewStatus, "pending_review", "a result never approves anyone");

  await setReviewStatus(secretary, h.id, "approved", undefined);
  const history = await loadReviewHistory(h.id);
  assert.deepEqual(history.map((e) => (e.kind === "status" ? `status ${e.status}` : `call ${e.outcome} ${e.dialStatus} ${e.durationSeconds}`)), ["status approved", "call REACHED_CONFIRMED completed 12"]);
  assert.equal(history[1].by, `Sec ${tag}`);
  await setReviewStatus(secretary, h.id, "on_hold", "NEEDS_CALL");
  const queue = await loadReviewQueue();
  assert.equal(queue.find((q) => q.id === h.id)?.lastCall?.outcome, "REACHED_CONFIRMED");
  for (const seen of [history, queue.filter((q) => q.id === h.id), await callSummary(me, r.callId), await resolveTarget(h.id)]) {
    assert.ok(!/hemophilia|diagnos/i.test(JSON.stringify(seen)), "nothing a reviewer gets holds health information");
  }
});

test("call list: the result becomes that event's invitation call log, source dialer, with the call id", async () => {
  const h = await household("listed", { status: "approved", email: null }), unlisted = await household("unlisted", { status: "approved" });
  const e = await prisma.event.create({ data: { slug: `${tag}-ev`, titleEn: "En", titleEs: "Es", eventDate: new Date(Date.now() + 10 * DAY), location: "Hall", status: "published", category: "FAMILY_SUPPORT" } });
  events.push(e.id);
  await prisma.invitation.create({ data: { eventId: e.id, patientId: h.id, tokenHash: `${tag}-t`, status: "pending" } });
  assert.ok((await eventCallList(e.id)).some((c) => c.patientId === h.id && c.purpose === "invitation"));
  const body = { householdId: h.id, purpose: "invitation", eventId: e.id };
  const call = async (o: object) => errorOf(await startCall(await actor(president), { mode: "browser", ...body, ...o }, deps));
  assert.equal(await call({ householdId: unlisted.id }), "not_on_call_list");
  assert.equal(await call({ purpose: "confirmation" }), "not_on_call_list");
  assert.equal(await call({ memberId: "m" }), "bad_request");

  const r = await start(president, body);
  const CallSid = sid();
  await browserHit(r.callId, president, CallSid);
  assert.equal(errorOf(await saveOutcome(await actor(president), { callSid: CallSid, householdId: h.id, outcome: "REACHED_CONFIRMED" })), "bad_request");
  assert.equal(errorOf(await saveOutcome(await actor(president), { callSid: CallSid, householdId: h.id, outcome: "VOICEMAIL" })), "ok");
  const logs = await prisma.invitationCallLog.findMany({ where: { patientId: h.id } });
  assert.deepEqual(logs.map((l) => [l.eventId, l.purpose, l.outcome, l.source, l.providerCallId, l.calledByPatientId, !!l.invitationId]), [[e.id, "invitation", "VOICEMAIL", "dialer", CallSid, president, true]]);
  assert.equal((await eventCallList(e.id)).find((c) => c.patientId === h.id)?.lastCall?.outcome, "VOICEMAIL");
  assert.equal((await loadReviewHistory(h.id)).length, 0, "call list calls are not review calls");
});

test('"Ring my phone": the verified duty number only, press 1, then the family, HOEP\'s number on both legs', async () => {
  const h = await household("ring");
  const body = { householdId: h.id, purpose: "verification", mode: "phone" };
  const routing = emptyRouting();
  const put = async (verified: boolean) => {
    routing.numbers = [{ id: "n1", ownerId: president, number: OWN, addedAt: new Date().toISOString(), verifiedAt: verified ? new Date().toISOString() : null, challenge: null }];
    await prisma.appSetting.upsert({ where: { key: ROUTING_KEY }, create: { key: ROUTING_KEY, value: routing as unknown as Prisma.InputJsonValue }, update: { value: routing as unknown as Prisma.InputJsonValue } });
  };
  await put(false);
  assert.equal(await dutyNumberFor(president), null);
  assert.equal(errorOf(await startCall(await actor(president), body, deps)), "no_duty_number");
  await put(true);
  assert.equal(await dutyNumberFor(president), OWN);
  assert.equal(errorOf(await startCall(await actor(secretary), body, deps)), "no_duty_number", "someone else's number is never used");

  placed.length = 0;
  const r = await start(president, body);
  assert.equal(placed.length, 1);
  assert.deepEqual(
    { ...placed[0] },
    { to: OWN, from: HOEP, url: `${BASE}/api/twilio/voice/dialer/answer?c=${r.callId}`, statusCallback: `${BASE}/api/twilio/voice/dialer/line?c=${r.callId}`, timeout: 30, timeLimit: 3720 },
  );
  let row = await rowOf(r.callId);
  const CallSid = row.callSid!;
  assert.ok(CallSid && !row.dialedAt);
  const summary = async () => { const s = await callSummary(await actor(president), r.callId); assert.ok(s.ok); return s.call; };
  assert.equal((await summary()).stage, "waiting");
  const later = await callSummary(await actor(president), r.callId, new Date(Date.now() + 4 * 60_000));
  assert.ok(later.ok && later.call.stage === "ended" && !later.call.dialed, "no report from the provider: shown as over, not ringing for good");

  assert.ok((await hit(answerRoute, `/api/twilio/voice/dialer/answer?c=${r.callId}`, { CallSid: sid() })).text.includes("<Hangup/>"));
  const asked = await hit(answerRoute, `/api/twilio/voice/dialer/answer?c=${r.callId}`, { CallSid, To: OWN });
  assert.match(asked.text, new RegExp(`<Gather input="dtmf" numDigits="1" timeout="8" action="/api/twilio/voice/dialer/connect\\?c=${r.callId}"`));
  assert.ok(!asked.text.includes("<Dial") && !asked.text.includes("ring") && !asked.text.includes(h.phone), "no family, no name, before 1 is pressed");
  const connected = await hit(connectRoute, `/api/twilio/voice/dialer/connect?c=${r.callId}`, { CallSid, Digits: "1", To: OWN });
  assert.ok(connected.text.includes(`callerId="${HOEP}"`) && connected.text.includes(`>${h.phone}</Number>`) && !connected.text.includes(OWN) && !/record/i.test(connected.text));
  assert.equal((await summary()).stage, "calling");
  const busy = await hit(doneRoute, `/api/twilio/voice/dialer/done?c=${r.callId}`, { CallSid, DialCallStatus: "busy" });
  assert.ok(busy.text.includes("The line is busy.") && busy.text.includes("<Hangup/>"));
  await hit(lineRoute, `/api/twilio/voice/dialer/line?c=${r.callId}`, { CallSid, CallStatus: "completed" });
  assert.equal((await summary()).dialStatus, "busy", "the first report stands");
  assert.equal(errorOf(await saveOutcome(await actor(president), { callSid: CallSid, householdId: h.id, outcome: "NO_ANSWER" })), "ok", "same result, same log");

  // not answered, and answered without pressing 1 (a personal voicemail): the family is never dialed
  for (const [how, status, expected] of [["unanswered", "no-answer", "line_not_answered"], ["voicemail", "completed", "not_accepted"]] as const) {
    const a = await start(president, body);
    const legSid = (await rowOf(a.callId)).callSid!;
    if (how === "voicemail") await hit(answerRoute, `/api/twilio/voice/dialer/answer?c=${a.callId}`, { CallSid: legSid });
    await hit(lineRoute, `/api/twilio/voice/dialer/line?c=${a.callId}`, { CallSid: legSid, CallStatus: status });
    row = await rowOf(a.callId);
    assert.deepEqual([row.dialStatus, row.dialedAt], [expected, null], how);
    assert.ok(!(await hit(connectRoute, `/api/twilio/voice/dialer/connect?c=${a.callId}`, { CallSid: legSid, Digits: "1" })).text.includes("<Dial"));
    assert.equal(errorOf(await saveOutcome(await actor(president), { callSid: legSid, householdId: h.id, outcome: "NO_ANSWER" })), "not_dialed");
  }
  const wrong = await start(president, body);
  const wrongSid = (await rowOf(wrong.callId)).callSid!;
  assert.ok(!(await hit(connectRoute, `/api/twilio/voice/dialer/connect?c=${wrong.callId}`, { CallSid: wrongSid, Digits: "2" })).text.includes("<Dial"));
  assert.equal((await rowOf(wrong.callId)).dialStatus, "not_accepted");

  const failed = await startCall(await actor(president), body, { createCall: async () => { throw Object.assign(new Error(`bad ${OWN}`), { code: 21215 }); } });
  assert.equal(errorOf(failed), "call_failed");

  // the officer's number stays in the routing; the family's on its record
  const stored = JSON.stringify([
    await prisma.phoneCall.findMany({ where: { userId: president } }),
    await prisma.auditLog.findMany({ where: { createdAt: { gte: startedAt }, resourceType: { in: ["PhoneCall", "InvitationCallLog"] } } }),
  ]);
  assert.ok(!stored.includes(OWN.slice(2)) && !stored.includes(h.phone.slice(2)));
});

test("test mode: no call is placed, no token exists, and the screens can still be tried", async () => {
  const h = await household("captured");
  Object.assign(process.env, { TWILIO_MODE: "capture" });
  placed.length = 0;
  clearTwilioOutbox();
  try {
    for (const mode of ["browser", "phone"]) {
      const r = await start(president, { householdId: h.id, mode });
      assert.equal(r.captured, true);
      const row = await rowOf(r.callId);
      assert.equal(row.dialStatus, "captured");
      assert.equal(errorOf(await saveOutcome(await actor(president), { callSid: row.callSid, householdId: h.id, outcome: "NO_ANSWER" })), "ok");
    }
    const t = await issueToken(await actor(president));
    assert.ok(t.ok && t.token === null);
    assert.equal(placed.length, 0);
    assert.equal(twilioOutbox().length, 2);
    Object.assign(process.env, { TWILIO_MODE: "allowlist" });
    const outside = await household("outside", { phone: "+19155559999" });
    const r = await start(president, { householdId: outside.id });
    assert.equal(r.captured, true, "allowlist: a number that isn't listed is not rung");
    Object.assign(process.env, { TWILIO_TWIML_APP_SID: "" });
    assert.equal(errorOf(await startCall(await actor(president), { householdId: h.id, purpose: "verification", mode: "browser" }, deps)), "not_configured");
    assert.equal(errorOf(await issueToken(await actor(president))), "not_configured");
  } finally { Object.assign(process.env, ENV); }
});

test("a limit on calls per hour", async () => {
  const h = await household("limit");
  await prisma.appSetting.upsert({
    where: { key: `${RATE_LIMIT_PREFIX}dialer.call.${president}` },
    create: { key: `${RATE_LIMIT_PREFIX}dialer.call.${president}`, value: { start: Date.now(), n: CALL_LIMIT.max } },
    update: { value: { start: Date.now(), n: CALL_LIMIT.max } },
  });
  assert.equal(errorOf(await startCall(await actor(president), { householdId: h.id, purpose: "verification", mode: "browser" }, deps)), "rate_limited");
  await prisma.appSetting.delete({ where: { key: `${RATE_LIMIT_PREFIX}dialer.call.${president}` } });
});

test("kept 1 year: dialer records and the call log entries it wrote; hand-logged entries stay", async () => {
  const h = await household("retention");
  const now = new Date(), old = new Date(now.getTime() - 366 * DAY), recent = new Date(now.getTime() - 364 * DAY);
  const make = (createdAt: Date, callSid: string | null) => prisma.phoneCall.create({ data: { mode: "browser", userId: president, householdId: h.id, purpose: "verification", createdAt, callSid } });
  const [gone, kept, neverStarted, justAsked] = await Promise.all([make(old, sid()), make(recent, sid()), make(new Date(now.getTime() - 2 * DAY), null), make(now, null)]);
  const e = await prisma.event.create({ data: { slug: `${tag}-old`, titleEn: "En", titleEs: "Es", eventDate: old, location: "Hall", status: "published", category: "FAMILY_SUPPORT" } });
  events.push(e.id);
  const log = (source: string, calledAt: Date) => prisma.invitationCallLog.create({ data: { eventId: e.id, patientId: h.id, purpose: "invitation", outcome: "REACHED", source, calledAt } });
  const [oldDialer, newDialer, oldManual] = await Promise.all([log("dialer", old), log("dialer", recent), log("manual", old)]);
  const counts = await purgeDialerCalls(now);
  assert.ok(counts.dialerCalls >= 2 && counts.dialerCallLogs >= 1);
  assert.deepEqual((await prisma.phoneCall.findMany({ where: { householdId: h.id }, select: { id: true } })).map((c) => c.id).sort(), [kept.id, justAsked.id].sort());
  assert.ok(![gone.id, neverStarted.id].includes(kept.id));
  assert.deepEqual((await prisma.invitationCallLog.findMany({ where: { patientId: h.id }, select: { id: true } })).map((c) => c.id).sort(), [newDialer.id, oldManual.id].sort());
  assert.ok(oldDialer.id);
});

test("a household merge moves its dialer records; deleting a household deletes them", async () => {
  const keep = await household("keep"), drop = await household("drop");
  const mine = await prisma.phoneCall.create({ data: { mode: "browser", userId: president, householdId: drop.id, purpose: "verification", callSid: sid() } });
  const merged = await mergePeople(keep.id, drop.id, president, keep.id);
  assert.ok(merged.ok, JSON.stringify(merged));
  assert.equal((await rowOf(mine.id)).householdId, keep.id);
  const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: "PATIENT_MERGED", resourceId: keep.id } });
  assert.deepEqual((audit.changes as { phoneCalls: { moved: string[] } }).phoneCalls.moved, [mine.id]);
  await prisma.patient.delete({ where: { id: keep.id } });
  assert.equal(await prisma.phoneCall.count({ where: { id: mine.id } }), 0);
});
