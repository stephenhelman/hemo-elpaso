/**
 * The board dialer, server side. Run: npm run check:phone-dialer
 * (db-guard refuses production; DEV database; the switch, routing and permission rows are put back, throw-away rows
 * deleted. Nothing rings and Twilio is never contacted: calls are placed through a stand-in, and TWILIO_MODE is set to
 * allowlist here only so that the TwiML holds a <Dial> for the made-up numbers.)
 *  - who may: canUseDialer by default for President, VP and Member at Large, assignable to any board role; the switch;
 *    the current pledge; tokens
 *  - board members who aren't officers: invitation and confirmation calls from the number-free call list, only about
 *    open events, never a review call; every limit checked again before dialing
 *  - the server looks the number up and refuses withdrawn consent, merged records and anything but a strict US number
 *  - browser calls and "Ring my phone" end to end with signed webhooks; checks are repeated before dialing
 *  - a result is saved only for your own call and that household, once; call list and review history
 *  - no health information for reviewers; no phone number in a record or the audit log
 *  - general calls (from the household record): President and Vice President only, with a reason code, to the primary
 *    contact; checked again before dialing; the reason never in the audit log
 *  - capture mode, retention (1 year) and household merges
 */
import "./_load-env";
import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { after, before, test } from "node:test";
import { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "../src/lib/db";
import { cellLock, resolveMatrix } from "../src/lib/permission-rules";
import { PLEDGE_VERSION } from "../src/content/legal/pledge";
import { callerView, mayDialEvent } from "../src/lib/dialer/caller-list";
import { removeBoardRole } from "../src/lib/board/remove";
import { backgroundSettled } from "../src/lib/background";
import { DEFAULT_MATRIX, ROLE_KEYS, type Matrix, type Permission } from "../src/lib/permission-catalog";
import { RATE_LIMIT_PREFIX } from "../src/lib/rate-limit";
import { loadActor, dutyNumberFor, type DialerActor } from "../src/lib/dialer/actor";
import { resolveTarget } from "../src/lib/dialer/target";
import { generalCallHistory, generalCallState } from "../src/lib/dialer/general";
import { callSummary, issueToken, saveOutcome, startCall } from "../src/lib/dialer/service";
import { CALL_LIMIT, GENERAL_REASONS, START_TTL_MS, outcomesFor, twilioIdentity } from "../src/lib/dialer/rules";
import { ROUTING_KEY } from "../src/lib/phone/store";
import { emptyRouting } from "../src/lib/phone/definitions";
import { phoneDialerOn } from "../src/lib/phone/system";
import { loadReviewHistory } from "../src/lib/review/history";
import { loadReviewQueue } from "../src/lib/review/queue";
import { setReviewStatus } from "../src/lib/review/service";
import { eventCallList } from "../src/lib/rsvp/call-list";
import { purgeBoardCallRecords } from "../src/lib/retention";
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
let president = "", secretary = "", coordinator = "", adminAccount = "", atLarge = "";
let switchBefore: Awaited<ReturnType<typeof saveFlag>>;
let routingBefore: Prisma.JsonValue | undefined;
type Cell = { role: string; permission: string; granted: boolean; updatedBy: string | null };
let cellsBefore: Cell[] = [];
const placed: OutboundCall[] = [];
const deps = { createCall: async (_c: unknown, call: OutboundCall) => { placed.push(call); return { sid: sid() }; } };

async function boardMember(name: string, role: "PRESIDENT" | "VICE_PRESIDENT" | "TREASURER" | "SECRETARY" | "EVENTS_COORDINATOR" | "BOARD_MEMBER_AT_LARGE", patientRole = "board") {
  const p = await prisma.patient.create({
    data: { email: `${tag}.${name}@hemoelpaso.org`, role: patientRole, source: "web", contactProfile: { create: { firstName: name, lastName: tag } }, boardRoles: { create: [{ role, assignedBy: "test" }] } },
  });
  patients.push(p.id);
  await sign_pledge(p.id);
  return p.id;
}
const sign_pledge = (patientId: string, version: string = PLEDGE_VERSION) =>
  prisma.confidentialityPledge.create({ data: { patientId, version, language: "en", signedName: "Check", personName: tag } });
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
  atLarge = await boardMember("AtLarge", "BOARD_MEMBER_AT_LARGE");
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
  await backgroundSettled();
  // pledges outlive their record: removed by hand (found by the tag when the record is already gone)
  await prisma.confidentialityPledge.deleteMany({ where: { OR: [{ patientId: { in: patients } }, { personName: { contains: tag } }] } });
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
test("canUseDialer: President, VP and Member at Large by default; any board role can be given it; admin@ never", () => {
  const holders = (m: Matrix, p: Permission) => ROLE_KEYS.filter((r) => m[r].includes(p)).sort();
  assert.deepEqual(holders(DEFAULT_MATRIX, "canUseDialer"), ["BOARD_MEMBER_AT_LARGE", "PRESIDENT", "VICE_PRESIDENT"]);
  const all = resolveMatrix(ROLE_KEYS.map((role) => ({ role, permission: "canUseDialer", granted: true })));
  assert.deepEqual(holders(all, "canUseDialer"), ROLE_KEYS.filter((r) => r !== "ADMIN").sort());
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
  assert.equal(await call(secretary, { householdId: ok.id, purpose: "invitation", eventId: "e" }), "forbidden", "an event that does not exist");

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
  assert.ok(x.text.includes(`>${h.phone}</Number>`) && !x.text.includes("5552199") && !/record/i.test(x.text));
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

test("kept 1 year: dialer records and every call list entry, hand-logged ones too", async () => {
  const h = await household("retention");
  const now = new Date(), old = new Date(now.getTime() - 366 * DAY), recent = new Date(now.getTime() - 364 * DAY);
  const make = (createdAt: Date, callSid: string | null) => prisma.phoneCall.create({ data: { mode: "browser", userId: president, householdId: h.id, purpose: "verification", createdAt, callSid } });
  const [, kept, , justAsked] = await Promise.all([make(old, sid()), make(recent, sid()), make(new Date(now.getTime() - 2 * DAY), null), make(now, null)]);
  const e = await prisma.event.create({ data: { slug: `${tag}-old`, titleEn: "En", titleEs: "Es", eventDate: old, location: "Hall", status: "published", category: "FAMILY_SUPPORT" } });
  events.push(e.id);
  const log = (source: string, calledAt: Date) => prisma.invitationCallLog.create({ data: { eventId: e.id, patientId: h.id, purpose: "invitation", outcome: "REACHED", source, calledAt } });
  const [, newDialer, , newManual] = await Promise.all([log("dialer", old), log("dialer", recent), log("manual", old), log("manual", recent)]);
  const counts = await purgeBoardCallRecords(now);
  assert.ok(counts.dialerCalls >= 2 && counts.callLogs >= 2);
  assert.deepEqual((await prisma.phoneCall.findMany({ where: { householdId: h.id }, select: { id: true } })).map((c) => c.id).sort(), [kept.id, justAsked.id].sort());
  assert.deepEqual((await prisma.invitationCallLog.findMany({ where: { patientId: h.id }, select: { id: true } })).map((c) => c.id).sort(), [newDialer.id, newManual.id].sort());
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

// ───────────────────────── general calls, from the household record ─────────────────────────
const clearLimit = (userId: string) => prisma.appSetting.deleteMany({ where: { key: { startsWith: RATE_LIMIT_PREFIX, endsWith: userId } } });
const REASON_VALUE = new RegExp(`"(${GENERAL_REASONS.join("|")})"`);
let vicePresident = "";
const theVicePresident = async () => (vicePresident ||= await boardMember("Vice", "VICE_PRESIDENT"));

test("general calls: the President and Vice President, each reason, both ways; saved, in the history, never a number", async () => {
  const vp = await theVicePresident();
  const numbers: string[] = [];
  for (const who of [president, vp]) {
    await clearLimit(who);
    await ownNumberFor(who);
    const h = await household(`gen-${who.slice(0, 6)}`, { status: "approved" });
    numbers.push(h.phone);
    const state = await generalCallState(await actor(who), h.id);
    assert.equal(state.state, "ready");
    noNumber("the panel state", state, [h.phone]);
    let i = 0;
    for (const mode of ["browser", "phone"] as const) {
      for (const reason of GENERAL_REASONS) {
        const what = `${mode} ${reason}`;
        const call = await dialThrough(who, { householdId: h.id, purpose: "general", reason }, mode);
        noNumber(`${what}: start`, call.started, [h.phone]);
        assert.ok(call.answer.text.includes(`>${h.phone}</Number>`) && call.answer.text.includes(`callerId="${HOEP}"`), what);
        const summary = await callSummary(await actor(who), call.started.callId);
        assert.ok(summary.ok && summary.call.purpose === "general" && summary.call.reason === reason && summary.call.eventId === null, what);
        noNumber(`${what}: summary`, summary, [h.phone]);
        await hit(doneRoute, `/api/twilio/voice/dialer/done?c=${call.started.callId}`, { CallSid: call.CallSid, DialCallStatus: "completed", DialCallDuration: "20" });
        const outcome = outcomesFor("general")[i++ % outcomesFor("general").length];
        assert.equal(errorOf(await saveOutcome(await actor(who), { callSid: call.CallSid, householdId: h.id, outcome })), "ok", what);
        const row = await rowOf(call.started.callId);
        assert.deepEqual([row.purpose, row.reason, row.outcome, row.eventId, row.memberId], ["general", reason, outcome, null, null], what);
        noNumber(`${what}: call row`, row, [h.phone]);
      }
    }
    assert.equal(await prisma.invitationCallLog.count({ where: { patientId: h.id } }), 0, "never the event call log");
    const history = await generalCallHistory(h.id);
    assert.equal(history.length, 8);
    assert.deepEqual(Array.from(new Set(history.map((e) => e.reason))).sort(), [...GENERAL_REASONS].sort());
    assert.ok(history.every((e) => e.by?.endsWith(tag) && e.outcome && e.dialStatus === "completed" && e.durationSeconds === 20));
    assert.deepEqual(history.map((e) => e.at), history.map((e) => e.at).sort().reverse(), "newest first");
    noNumber("the history", history, [h.phone]);
    assert.ok(!/hemophilia|diagnos/i.test(JSON.stringify([state, history])));
    assert.deepEqual(await loadReviewHistory(h.id), [], "not part of the review history");
  }
  const audits = await prisma.auditLog.findMany({ where: { patientId: { in: [president, vp] }, action: { in: ["PHONE_DIALER_CALL", "PHONE_DIALER_OUTCOME"] }, createdAt: { gte: startedAt } } });
  const mine = audits.filter((a) => (a.changes as { purpose?: string }).purpose === "general");
  assert.equal(mine.length, 32, "a start and a result for each call");
  noNumber("audit rows", mine, numbers);
  for (const a of mine) {
    const text = `${a.details} ${JSON.stringify(a.changes)}`;
    assert.ok(!REASON_VALUE.test(text) && !/reason/i.test(text), "the reason stays out of the audit log");
  }
});

test("general calls are refused to everyone else, at the start and before dialing, even with the dialer permission", async () => {
  const treasurer = await boardMember("Treas", "TREASURER");
  const h = await household("gen-refused", { status: "approved" });
  await setCell("SECRETARY", "canUseDialer", true);
  await setCell("TREASURER", "canUseDialer", true);
  try {
    for (const who of [atLarge, secretary, treasurer, coordinator, adminAccount]) {
      if ([atLarge, secretary, treasurer].includes(who)) assert.ok((await actor(who)).can("canUseDialer"));
      assert.deepEqual(await generalCallState(await actor(who), h.id), { state: "hidden" });
      assert.equal(errorOf(await startCall(await actor(who), { householdId: h.id, purpose: "general", reason: "other", mode: "browser" }, deps)), "forbidden");
      // a row that exists anyway is never dialed
      const row = await prisma.phoneCall.create({ data: { mode: "browser", userId: who, householdId: h.id, purpose: "general", reason: "other" } });
      const x = await browserHit(row.id, who, sid());
      assert.ok(!x.text.includes("<Dial") && !x.text.includes(digits(h.phone)));
      assert.equal((await rowOf(row.id)).dialStatus, "refused");
      assert.equal(errorOf(await callSummary(await actor(who), row.id)), "forbidden");
      const own = sid();
      const phone = await prisma.phoneCall.create({ data: { mode: "phone", userId: who, householdId: h.id, purpose: "general", reason: "other", callSid: own } });
      assert.ok(!(await hit(connectRoute, `/api/twilio/voice/dialer/connect?c=${phone.id}`, { CallSid: own, Digits: "1" })).text.includes("<Dial"));
    }
  } finally {
    await setCell("SECRETARY", "canUseDialer", false);
    await prisma.rolePermission.deleteMany({ where: { role: { in: ["SECRETARY", "TREASURER"] }, permission: "canUseDialer" } });
  }
});

test("a general call needs a listed reason and takes no event or member; the database holds the same rules", async () => {
  await clearLimit(president);
  const h = await household("gen-input", { status: "approved" });
  const e = await event("gen-input");
  const me = await actor(president);
  const body = { householdId: h.id, purpose: "general", mode: "browser" };
  for (const [why, extra] of [
    ["no reason", {}], ["empty", { reason: "" }], ["unlisted", { reason: "fundraising" }], ["free text", { reason: "Follow-up" }],
    ["an event", { reason: "other", eventId: e }], ["a member", { reason: "other", memberId: "m1" }],
  ] as const) assert.equal(errorOf(await startCall(me, { ...body, ...extra }, deps)), "bad_request", why);
  assert.equal(errorOf(await startCall(me, { householdId: h.id, purpose: "verification", mode: "browser", reason: "other" }, deps)), "bad_request", "a reason on a review call");
  assert.equal(errorOf(await startCall(me, { householdId: h.id, purpose: "invitation", eventId: e, mode: "browser", reason: "other" }, deps)), "bad_request", "a reason on an event call");
  assert.equal(await prisma.phoneCall.count({ where: { householdId: h.id } }), 0);

  const data = { mode: "browser", userId: president, householdId: h.id };
  await assert.rejects(prisma.phoneCall.create({ data: { ...data, purpose: "general" } }), /phone_calls_reason_check|check constraint/i, "no reason");
  await assert.rejects(prisma.phoneCall.create({ data: { ...data, purpose: "general", reason: "fundraising" } }), /phone_calls_reason_check|check constraint/i, "unlisted");
  await assert.rejects(prisma.phoneCall.create({ data: { ...data, purpose: "verification", reason: "other" } }), /phone_calls_reason_check|check constraint/i, "a reason elsewhere");
  await assert.rejects(prisma.phoneCall.create({ data: { ...data, purpose: "general", reason: "other", eventId: e } }), /phone_calls_event_check|check constraint/i, "an event");
  await assert.rejects(prisma.phoneCall.create({ data: { ...data, purpose: "general", reason: "other", outcome: "REACHED_CONFIRMED" } }), /phone_calls_outcome_check|check constraint/i, "a review result");
});

test("the household's consent and number decide the panel: each blocked state, and the start refuses the same way", async () => {
  await clearLimit(president);
  const me = await actor(president);
  const cases = [
    ["no_consent", await household("gen-noconsent", { consent: false })],
    ["no_consent", await household("gen-neverasked", { consent: null })],
    ["no_phone", await household("gen-nophone", { phone: null })],
    ["bad_number", await household("gen-bad", { phone: "915-555-2199" })],
  ] as const;
  for (const [error, h] of cases) {
    const state = await generalCallState(me, h.id);
    assert.deepEqual(state, { state: "blocked", error });
    assert.equal(errorOf(await startCall(me, { householdId: h.id, purpose: "general", reason: "other", mode: "browser" }, deps)), error);
  }
  const fine = await household("gen-states");
  assert.deepEqual(await generalCallState(me, fine.id, { switchOn: async () => false }), { state: "hidden" }, "switched off: no panel");
  await prisma.confidentialityPledge.updateMany({ where: { patientId: president }, data: { voidedAt: new Date() } });
  try {
    assert.deepEqual(await generalCallState(me, fine.id), { state: "no_pledge" });
    assert.equal(errorOf(await startCall(me, { householdId: fine.id, purpose: "general", reason: "other", mode: "browser" }, deps)), "no_pledge");
  } finally { await prisma.confidentialityPledge.deleteMany({ where: { patientId: president } }); await sign_pledge(president); }
});

test("a general call is checked again before dialing: pledge, switch, consent and role", async () => {
  await clearLimit(president);
  await ownNumberFor(president);
  const changes: [string, (householdId: string) => Promise<unknown>, () => Promise<unknown>][] = [
    ["pledge voided", () => prisma.confidentialityPledge.updateMany({ where: { patientId: president }, data: { voidedAt: new Date() } }), async () => { await prisma.confidentialityPledge.deleteMany({ where: { patientId: president } }); await sign_pledge(president); }],
    ["switch off", () => setFlag("phone_dialer", false), () => setFlag("phone_dialer", true)],
    ["consent withdrawn", (id) => prisma.consentRecord.create({ data: { patientId: id, type: "data_and_contact", granted: false, textVersion: "v3", method: "phone", createdAt: new Date(Date.now() + 1000) } }), async () => {}],
  ];
  let n = 0;
  for (const mode of ["browser", "phone"] as const) {
    for (const [why, change, undo] of changes) {
      const h = await household(`gen-late-${n++}`);
      try {
        const call = await dialThrough(president, { householdId: h.id, purpose: "general", reason: "follow_up" }, mode, () => change(h.id));
        assert.ok(!call.answer.text.includes("<Dial") && !call.answer.text.includes(digits(h.phone)), `${why} ${mode}`);
        const row = await rowOf(call.started.callId);
        assert.deepEqual([row.dialStatus, row.dialedAt], ["refused", null], `${why} ${mode}`);
      } finally { await undo(); }
    }
    // the role removed after the start (a Vice President made for this, so the others keep theirs)
    const leaving = await boardMember(`Leaving-${mode}`, "VICE_PRESIDENT");
    await ownNumberFor(leaving);
    const h = await household(`gen-late-${n++}`);
    const call = await dialThrough(leaving, { householdId: h.id, purpose: "general", reason: "follow_up" }, mode, async () => {
      const role = await prisma.boardRole.findFirstOrThrow({ where: { patientId: leaving, active: true } });
      assert.ok((await removeBoardRole({ roleId: role.id, admin: { id: adminAccount, email: "admin" } })).ok);
    });
    assert.ok(!call.answer.text.includes("<Dial"), `role removed ${mode}`);
    assert.deepEqual([(await rowOf(call.started.callId)).dialStatus, (await rowOf(call.started.callId)).dialedAt], ["refused", null], `role removed ${mode}`);
    await ownNumberFor(president);
  }
});

// ───────────────────────── board members who aren't officers ─────────────────────────
const digits = (n: string) => n.slice(2);
/** Nothing handed to the caller may hold any of these numbers, in any of the usual forms. */
function noNumber(what: string, value: unknown, numbers: string[]) {
  const text = JSON.stringify(value);
  for (const n of numbers) {
    const d = digits(n);
    for (const form of [d, `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`, `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`, `${d.slice(3, 6)}-${d.slice(6)}`]) assert.ok(!text.includes(form), `${what} holds a phone number`);
  }
}
async function event(name: string, o: { status?: string; days?: number; targeting?: Prisma.EventTargetingCreateWithoutEventInput } = {}) {
  const e = await prisma.event.create({
    data: {
      slug: `${tag}-${name}`, titleEn: `En ${name}`, titleEs: `Es ${name}`, eventDate: new Date(Date.now() + (o.days ?? 10) * DAY), location: "Hall", status: o.status ?? "published", category: "FAMILY_SUPPORT",
      ...(o.targeting ? { targeting: { create: o.targeting } } : {}),
    },
  });
  events.push(e.id);
  return e.id;
}
/** An approved household with no email, on this event's list to be invited, or (confirm) to be told its RSVP is confirmed. */
async function listed(eventId: string, name: string, o: { confirm?: boolean; consent?: boolean | null } = {}) {
  const h = await household(name, { status: "approved", email: null, consent: o.consent });
  if (o.confirm) {
    const rsvp = await prisma.rsvp.create({ data: { eventId, patientId: h.id, attendeeCount: 1 } });
    await prisma.rsvpRequest.create({ data: { eventId, patientId: h.id, source: "board", status: "confirmed_in_person", partySize: 1, rsvpId: rsvp.id } });
  } else await prisma.invitation.create({ data: { eventId, patientId: h.id, tokenHash: `${tag}-${name}-${eventId}`, status: "pending" } });
  return h;
}
const viewOf = async (who: string, eventId: string | null) => callerView(await actor(who), eventId);
const rowsOf = async (who: string, eventId: string) => {
  const v = await viewOf(who, eventId);
  assert.equal(v.state, "ok");
  return v.state === "ok" ? v : assert.fail();
};
async function ownNumberFor(userId: string) {
  const routing = emptyRouting();
  routing.numbers = [{ id: "n1", ownerId: userId, number: OWN, addedAt: new Date().toISOString(), verifiedAt: new Date().toISOString(), challenge: null }];
  await prisma.appSetting.upsert({ where: { key: ROUTING_KEY }, create: { key: ROUTING_KEY, value: routing as unknown as Prisma.InputJsonValue }, update: { value: routing as unknown as Prisma.InputJsonValue } });
}
/** Press Call, then let the provider ask for the number, in either mode. `between` runs after the start, before dialing. */
async function dialThrough(who: string, body: Record<string, unknown>, mode: "browser" | "phone", between: () => Promise<unknown> = async () => {}) {
  const started = await startCall(await actor(who), { ...body, mode }, deps);
  assert.ok(started.ok, JSON.stringify(started));
  if (mode === "browser") {
    await between();
    const CallSid = sid();
    return { started, CallSid, answer: await browserHit(started.callId, who, CallSid) };
  }
  const CallSid = (await rowOf(started.callId)).callSid!;
  const asked = await hit(answerRoute, `/api/twilio/voice/dialer/answer?c=${started.callId}`, { CallSid, To: OWN });
  await between();
  return { started, CallSid, asked, answer: await hit(connectRoute, `/api/twilio/voice/dialer/connect?c=${started.callId}`, { CallSid, Digits: "1", To: OWN }) };
}

test("a Member at Large dials an invitation and a confirmation about an open event, both ways, and saves the result; never a number", async () => {
  await prisma.appSetting.deleteMany({ where: { key: { startsWith: RATE_LIMIT_PREFIX, endsWith: atLarge } } });
  await ownNumberFor(atLarge);
  const e = await event("open");
  const invite = await listed(e, "al-invite"), confirm = await listed(e, "al-confirm", { confirm: true });
  const silent = await listed(e, "al-noconsent", { consent: false, confirm: true });
  const numbers = [invite.phone, confirm.phone, silent.phone];

  const view = await rowsOf(atLarge, e);
  assert.ok(view.events.some((x) => x.id === e));
  // an untargeted event also lists the other matched households with no email, as the invitation call list does
  const mine = [invite.id, confirm.id, silent.id];
  assert.deepEqual(view.rows.filter((r) => mine.includes(r.householdId)).map((r) => [r.householdId, r.purpose]).sort(), [[confirm.id, "confirmation"], [invite.id, "invitation"]].sort(), "no consent: not offered");
  const shown = view.rows.length;
  assert.deepEqual(Object.keys(view.rows[0]).sort(), ["attendanceType", "familySize", "householdId", "language", "lastCall", "name", "purpose", "script"]);
  noNumber("the call list", view, numbers);
  assert.ok(!/hemophilia|diagnos|willebrand/i.test(JSON.stringify(view)), "nothing about health");

  const token = await issueToken(await actor(atLarge));
  assert.ok(token.ok && token.token);
  noNumber("the token", [token, Buffer.from(token.token!.split(".")[1], "base64url").toString()], numbers);

  for (const [h, purpose, mode] of [[invite, "invitation", "browser"], [invite, "invitation", "phone"], [confirm, "confirmation", "browser"], [confirm, "confirmation", "phone"]] as const) {
    const what = `${purpose} ${mode}`;
    const call = await dialThrough(atLarge, { householdId: h.id, purpose, eventId: e }, mode);
    noNumber(`${what}: start`, call.started, numbers);
    assert.ok(call.answer.text.includes(`>${h.phone}</Number>`) && call.answer.text.includes(`callerId="${HOEP}"`), what);
    const summary = await callSummary(await actor(atLarge), call.started.callId);
    assert.ok(summary.ok, what);
    noNumber(`${what}: summary`, summary, numbers);
    await hit(doneRoute, `/api/twilio/voice/dialer/done?c=${call.started.callId}`, { CallSid: call.CallSid, DialCallStatus: "completed", DialCallDuration: "20" });
    assert.equal(errorOf(await saveOutcome(await actor(atLarge), { callSid: call.CallSid, householdId: h.id, outcome: "REACHED" })), "ok", what);
  }
  const logs = await prisma.invitationCallLog.findMany({ where: { eventId: e, calledByPatientId: atLarge } });
  assert.deepEqual(logs.map((l) => `${l.purpose} ${l.source}`).sort(), ["confirmation dialer", "confirmation dialer", "invitation dialer", "invitation dialer"]);
  const after = await rowsOf(atLarge, e);
  assert.equal(after.rows.find((r) => r.householdId === invite.id)?.lastCall?.outcome, "REACHED");
  noNumber("the list afterwards", after, numbers);

  const audits = await prisma.auditLog.findMany({ where: { patientId: atLarge } });
  noNumber("audit rows", audits, numbers);
  const views = audits.filter((a) => a.action === "CALL_LIST_VIEWED");
  assert.equal(views.length, 2, "one for each time the households were shown");
  assert.deepEqual(views.map((v) => [v.resourceType, v.resourceId, v.changes]), [["Event", e, { eventId: e, rows: shown }], ["Event", e, { eventId: e, rows: shown }]]);
  await viewOf(atLarge, null);
  assert.equal(await prisma.auditLog.count({ where: { patientId: atLarge, action: "CALL_LIST_VIEWED" } }), 2, "the list of events alone shows no family: no row");
});

test("refused: the review queue and verification calls, even with review access", async () => {
  const queued = await household("al-queue");
  const body = { householdId: queued.id, purpose: "verification", mode: "browser" };
  assert.equal(errorOf(await startCall(await actor(atLarge), body, deps)), "forbidden");
  await setCell("BOARD_MEMBER_AT_LARGE", "canReviewRegistrations", true);
  try {
    assert.ok((await actor(atLarge)).can("canReviewRegistrations"));
    assert.equal(errorOf(await startCall(await actor(atLarge), body, deps)), "forbidden", "not an officer");
    assert.equal(await prisma.phoneCall.count({ where: { householdId: queued.id } }), 0);
    // a row that exists anyway is still never dialed
    const row = await prisma.phoneCall.create({ data: { mode: "browser", userId: atLarge, householdId: queued.id, purpose: "verification" } });
    assert.ok(!(await browserHit(row.id, atLarge, sid())).text.includes("<Dial"));
    assert.equal(errorOf(await callSummary(await actor(atLarge), row.id)), "forbidden");
  } finally { await prisma.rolePermission.deleteMany({ where: { role: "BOARD_MEMBER_AT_LARGE", permission: "canReviewRegistrations" } }); }
});

test("values left in the unused severity and inhibitor columns don't make an event targeted", async () => {
  const e = await event("old-columns", { targeting: { targetConditions: [], targetSeverity: ["severe"], requireInhibitors: true } });
  assert.equal(await mayDialEvent((await actor(atLarge)).can, e), true);
});

test("refused: targeted, draft and ended events, at the start and again before dialing; the President still may", async () => {
  await ownNumberFor(atLarge);
  const cases: [string, Parameters<typeof event>[1]][] = [
    ["condition", { targeting: { targetConditions: ["hemophilia_a"] } }], ["draft", { status: "draft" }], ["ended", { days: -2 }],
  ];
  await setCell("SECRETARY", "canUseDialer", true);
  for (const [name, o] of cases) {
    const e = await event(`no-${name}`, o);
    const h = await listed(e, `no-${name}`, { confirm: true });
    const body = { householdId: h.id, purpose: "confirmation", eventId: e };
    for (const who of [atLarge, secretary]) {
      assert.equal(await mayDialEvent((await actor(who)).can, e), false, name);
      assert.equal(errorOf(await startCall(await actor(who), { ...body, mode: "browser" }, deps)), "forbidden", name);
      const v = await rowsOf(who, e);
      assert.deepEqual([v.event, v.rows], [null, []], `${name}: no households, even by its address`);
      assert.ok(!v.events.some((x) => x.id === e), `${name}: not listed`);
    }
    assert.equal(await mayDialEvent((await actor(president)).can, e), true, name);
    assert.equal(errorOf(await startCall(await actor(president), { ...body, mode: "browser" }, deps)), "ok", `${name}: the President`);
    assert.equal(await prisma.auditLog.count({ where: { action: "CALL_LIST_VIEWED", resourceId: e } }), 0);
  }
  // an event that is targeted, unpublished or over AFTER the Call button was pressed
  const changes: [string, (e: string) => Promise<unknown>][] = [
    ["targeted", (e) => prisma.eventTargeting.create({ data: { eventId: e, targetConditions: ["von_willebrand"] } })],
    ["draft", (e) => prisma.event.update({ where: { id: e }, data: { status: "draft" } })],
    ["ended", (e) => prisma.event.update({ where: { id: e }, data: { eventDate: new Date(Date.now() - 3 * DAY) } })],
  ];
  for (const [name, change] of changes) {
    for (const mode of ["browser", "phone"] as const) {
      const e = await event(`late-${name}-${mode}`);
      const h = await listed(e, `late-${name}-${mode}`);
      const call = await dialThrough(atLarge, { householdId: h.id, purpose: "invitation", eventId: e }, mode, () => change(e));
      assert.ok(!call.answer.text.includes("<Dial") && !call.answer.text.includes(digits(h.phone)), `${name} ${mode}: nothing dialed`);
      assert.deepEqual([(await rowOf(call.started.callId)).dialStatus, (await rowOf(call.started.callId)).dialedAt], ["refused", null], `${name} ${mode}`);
    }
  }
});

test("the pledge: missing, an older version or voided refuses the token, the start and the dialing; officers too", async () => {
  await prisma.appSetting.deleteMany({ where: { key: { startsWith: RATE_LIMIT_PREFIX, endsWith: atLarge } } });
  const e = await event("pledge");
  const h = await listed(e, "pledge");
  const queued = await household("pledge-queue");
  const event_call = { householdId: h.id, purpose: "invitation", eventId: e };
  for (const [who, body] of [[atLarge, event_call], [president, { householdId: queued.id, purpose: "verification" }]] as const) {
    const mine = { patientId: who };
    const states: [string, () => Promise<unknown>][] = [
      ["missing", () => prisma.confidentialityPledge.deleteMany({ where: mine })],
      ["version 1 only", async () => { await prisma.confidentialityPledge.deleteMany({ where: mine }); await sign_pledge(who, "1"); }],
      ["voided", async () => { await prisma.confidentialityPledge.deleteMany({ where: mine }); await sign_pledge(who); await prisma.confidentialityPledge.updateMany({ where: mine, data: { voidedAt: new Date() } }); }],
    ];
    const restore = async () => { await prisma.confidentialityPledge.deleteMany({ where: mine }); await sign_pledge(who); };
    try {
      for (const [name, set] of states) {
        await set();
        assert.equal(errorOf(await issueToken(await actor(who))), "no_pledge", name);
        assert.equal(errorOf(await startCall(await actor(who), { ...body, mode: "browser" }, deps)), "no_pledge", name);
        const v = await viewOf(who, e);
        assert.deepEqual(v, { state: "no_pledge" }, `${name}: no names`);
      }
      for (const mode of ["browser", "phone"] as const) {
        await restore();
        await ownNumberFor(who);
        const call = await dialThrough(who, body, mode, () => prisma.confidentialityPledge.updateMany({ where: mine, data: { voidedAt: new Date() } }));
        assert.ok(!call.answer.text.includes("<Dial"), `voided after the start, ${mode}`);
        assert.deepEqual([(await rowOf(call.started.callId)).dialStatus, (await rowOf(call.started.callId)).dialedAt], ["refused", null], mode);
      }
    } finally { await restore(); }
  }
});

test("the switch off shows no names; taking the permission or the role away stops the next call", async () => {
  const e = await event("removal");
  const h = await listed(e, "removal");
  const body = { householdId: h.id, purpose: "invitation", eventId: e };
  assert.deepEqual(await callerView(await actor(atLarge), e, { switchOn: async () => false }), { state: "off" });
  await setFlag("phone_dialer", false);
  try { assert.deepEqual(await viewOf(atLarge, e), { state: "off" }); } finally { await setFlag("phone_dialer", true); }

  const refusedNow = async (why: string) => {
    assert.equal(errorOf(await issueToken(await actor(atLarge))), "forbidden", why);
    assert.equal(errorOf(await startCall(await actor(atLarge), { ...body, mode: "browser" }, deps)), "forbidden", why);
    assert.deepEqual(await viewOf(atLarge, e), { state: "forbidden" }, why);
  };
  const away = () => setCell("BOARD_MEMBER_AT_LARGE", "canUseDialer", false);
  const back = () => prisma.rolePermission.deleteMany({ where: { role: "BOARD_MEMBER_AT_LARGE", permission: "canUseDialer" } });
  try {
    const call = await dialThrough(atLarge, body, "browser", away);
    assert.ok(!call.answer.text.includes("<Dial"), "permission removed before dialing");
    await refusedNow("permission removed");
  } finally { await back(); }

  const call = await dialThrough(atLarge, body, "browser", async () => {
    const role = await prisma.boardRole.findFirstOrThrow({ where: { patientId: atLarge, role: "BOARD_MEMBER_AT_LARGE", active: true } });
    assert.ok((await removeBoardRole({ roleId: role.id, admin: { id: adminAccount, email: "admin" } })).ok);
  });
  assert.ok(!call.answer.text.includes("<Dial"), "role removed before dialing");
  await refusedNow("role removed");
});
