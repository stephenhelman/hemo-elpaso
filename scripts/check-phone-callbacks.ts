/**
 * Callbacks (phase 6). Run: npm run check:phone-callbacks
 * (db-guard refuses production; DEV database; the dialer switch, routing and every row made here are put back or deleted.
 * Nothing rings and Twilio is never contacted: calls go through a stand-in, TWILIO_MODE is "allowlist" only so the TwiML
 * holds a <Dial> for the made-up numbers, and email is captured.)
 *  - the rules (eligibility, states, outcomes) and the named exception to canUseDialer
 *  - assigning, reassigning, unassigning: every refusal, audited with ids only, the notice email (language, recipient, nothing else)
 *  - the switches: no assigning, picker or notice while off; what is assigned stays and can't be dialed
 *  - eligibility again at call time and at the moment before dialing (role, pledge, language tag)
 *  - three tries per assignment, a skipped result still counts, reassigning starts again, two starts at once can't pass
 *  - results: once, yours only, reached or wrong number ends it, saved after a reassignment or a deletion
 *  - deleting the voicemail ends the assignment and leaves no number anywhere
 *  - THE NUMBER NEVER REACHES THE ASSIGNEE: responses, static imports, the email, audit rows and logs
 *  - retention (1 year), the unsent notice sent again by the daily job, releases when someone leaves the board
 */
import "./_load-env";
import assert from "node:assert/strict";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "../src/lib/db";
import { PLEDGE_VERSION } from "../src/content/legal/pledge";
import { canDialFor, outcomesFor, DIAL_PURPOSES, type DialOutcome } from "../src/lib/dialer/rules";
import { CALLBACK_DONE_OUTCOMES, CALLBACK_OUTCOMES, MAX_CALLBACK_ATTEMPTS, callbackGaps, callbackState, triesLeft } from "../src/lib/phone/callback-rules";
import { callbackAccess, callbackNumber, callableNumber, issueCallbackToken, saveCallbackOutcome, startCallback, callbackSummary } from "../src/lib/dialer/callback";
import { assignCallback, assigneeOptions, callbackList, sendCallbackNotice, unassignCallback } from "../src/lib/phone/callbacks";
import { encryptCaller, callerHash, decryptCaller } from "../src/lib/phone/caller";
import { OPTIONS, emptyRouting } from "../src/lib/phone/definitions";
import { ROUTING_KEY } from "../src/lib/phone/store";
import { removeBoardRole } from "../src/lib/board/remove";
import { onOrgEmailChange } from "../src/lib/phone/members";
import { deleteVoicemail, runVoicemailRetention, type VoicemailDeps } from "../src/lib/phone/voicemail";
import { voicemailView } from "../src/lib/phone/voicemail-board";
import { purgeBoardCallRecords } from "../src/lib/retention";
import { clearEmailOutbox, emailOutbox } from "../src/lib/email/send";
import { clearTwilioOutbox } from "../src/lib/twilio/outbox";
import { twilioIdentity } from "../src/lib/dialer/rules";
import type { OutboundCall, RecordingStore } from "../src/lib/twilio/client";
import { DialerController, type DialerApi, type DialerDeps } from "../src/lib/dialer/controller";
import { POST as browserRoute } from "../src/app/api/twilio/voice/dialer/route";
import { POST as answerRoute } from "../src/app/api/twilio/voice/dialer/answer/route";
import { POST as connectRoute } from "../src/app/api/twilio/voice/dialer/connect/route";
import { restoreFlag, saveFlag, setFlag } from "./_phone-flag";

const tag = `cb${Date.now()}`;
const startedAt = new Date();
const HOEP = "+19155550100", OWN_A = "+19155550171", OWN_B = "+19155550172";
// distinctive digits so a leak is easy to see; none of them appears in anything else this file makes
const CALLER = "+19155554817", CALLER2 = "+19155554826", CALLER3 = "+19155554835", ABROAD = "+526565554844", TOLLFREE = "+18005554853", HOEP_ITSELF = HOEP;
const SECRET_PIECES = ["9155554817", "5554817", "555-4817", "•••-4817", "(915) 555", "9155554826", "5554826", "9155554835", "5554835", "6565554844", "8005554853"];
const SID = `AC${"6".repeat(32)}`, APP = `AP${"6".repeat(32)}`, TOKEN = "callbacks-check-token", BASE = "https://hemoelpaso.org";
const KEY = randomBytes(32).toString("hex");
const ENV = {
  TWILIO_MODE: "allowlist", TWILIO_DEV_ALLOWLIST: [OWN_A, OWN_B, CALLER, CALLER2, CALLER3].join(","), TWILIO_ACCOUNT_SID: SID, TWILIO_AUTH_TOKEN: TOKEN, TWILIO_PHONE_NUMBER: HOEP,
  TWILIO_API_KEY_SID: `SK${"6".repeat(32)}`, TWILIO_API_KEY_SECRET: "check-secret", TWILIO_TWIML_APP_SID: APP, NEXT_PUBLIC_SITE_URL: BASE, PHONE_DATA_KEY: KEY,
};
Object.assign(process.env, ENV);
delete process.env.NEXT_PUBLIC_EMAIL_DOMAIN;
const ALLOWLIST_ALL = ENV.TWILIO_DEV_ALLOWLIST, ALLOWLIST_OWN_ONLY = [OWN_A, OWN_B].join(",");

const patients: string[] = [], voicemails: string[] = [];
const sid = () => `CA${randomBytes(16).toString("hex")}`;
const placed: OutboundCall[] = [];
const deps = { createCall: async (_c: unknown, call: OutboundCall) => { placed.push(call); return { sid: sid() }; } };
const logs: string[] = [];
const realConsole = { log: console.log, info: console.info, warn: console.warn, error: console.error };
let switchBefore: Awaited<ReturnType<typeof saveFlag>>, lineBefore: Awaited<ReturnType<typeof saveFlag>>;
let routingBefore: Prisma.JsonValue | undefined;

let president = "", coordinator = "", spanish = "", bilingual = "", unpledged = "", outsider = "";

async function person(first: string, o: { role?: "EVENTS_COORDINATOR" | "SECRETARY" | "PRESIDENT" | null; en?: boolean; es?: boolean; pledge?: boolean; email?: string } = {}) {
  const role = o.role === undefined ? "EVENTS_COORDINATOR" : o.role;
  const p = await prisma.patient.create({
    data: {
      email: o.email ?? `${tag}.${first}@hemoelpaso.org`, role: role ? "board" : "patient", source: "web", contactProfile: { create: { firstName: first, lastName: tag } },
      ...(role ? { boardRoles: { create: [{ role, assignedBy: "test" }] } } : {}),
    },
  });
  patients.push(p.id);
  if (o.en || o.es) await prisma.phoneMember.create({ data: { patientId: p.id, speaksEn: !!o.en, speaksEs: !!o.es } });
  if (o.pledge !== false && role) await prisma.confidentialityPledge.create({ data: { patientId: p.id, version: PLEDGE_VERSION, language: "en", signedName: first, personName: tag } });
  return p.id;
}

/** A message that is there to be returned. */
async function voicemail(o: { number?: string | null; language?: string; mailbox?: string; status?: string } = {}) {
  const number = o.number === undefined ? CALLER : o.number;
  const callSid = sid();
  const row = await prisma.phoneVoicemail.create({
    data: {
      callSid, recordingSid: `RE${randomBytes(16).toString("hex")}`, mailbox: o.mailbox ?? "events", language: o.language ?? "en", status: o.status ?? "ready", durationSeconds: 20,
      callerEnc: number ? encryptCaller(number) : null, callerHash: callerHash(number), receivedAt: new Date(),
    },
  });
  voicemails.push(row.id);
  return row.id;
}
const vm = (id: string) => prisma.phoneVoicemail.findUniqueOrThrow({ where: { id } });
const errorOf = (r: { ok: boolean; error?: string }) => (r.ok ? "ok" : r.error);
const CAPTURE = () => { process.env.TWILIO_DEV_ALLOWLIST = ALLOWLIST_OWN_ONLY; };
const REAL = () => { process.env.TWILIO_DEV_ALLOWLIST = ALLOWLIST_ALL; };
const setRouting = async (numbers: { ownerId: string; number: string }[]) => {
  const routing = emptyRouting();
  routing.numbers = numbers.map((n, i) => ({ id: `n${i}`, ownerId: n.ownerId, number: n.number, addedAt: new Date().toISOString(), verifiedAt: new Date().toISOString(), challenge: null }));
  await prisma.appSetting.upsert({ where: { key: ROUTING_KEY }, create: { key: ROUTING_KEY, value: routing as unknown as Prisma.InputJsonValue }, update: { value: routing as unknown as Prisma.InputJsonValue } });
};
const leaks = (text: string) => SECRET_PIECES.filter((p) => text.includes(p));
const assertNoLeak = (what: string, value: unknown) => assert.deepEqual(leaks(typeof value === "string" ? value : JSON.stringify(value)), [], `${what} must not carry the number`);
const stubStore: RecordingStore = {
  async list() { return { ok: true, items: [] }; }, async remove() { return { ok: true }; }, async media() { return { ok: false, error: "not_found" }; }, async openToPublic() { return null; },
};
const vdeps: VoicemailDeps = { recordings: stubStore, sleep: async () => {} };

before(async () => {
  for (const k of ["log", "info", "warn", "error"] as const) console[k] = (...a: unknown[]) => { logs.push(a.map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join(" ")); };
  switchBefore = await saveFlag("phone_dialer");
  await setFlag("phone_dialer", true);
  lineBefore = await saveFlag("phone_system");
  await setFlag("phone_system", true);
  routingBefore = (await prisma.appSetting.findUnique({ where: { key: ROUTING_KEY } }))?.value;
  president = await person("Pres", { role: "PRESIDENT", en: true, es: true });
  coordinator = await person("Coord", { en: true });                       // holds no dialer permission
  spanish = await person("Spanish", { role: "SECRETARY", es: true });
  bilingual = await person("Both", { en: true, es: true });
  unpledged = await person("NoPledge", { en: true, pledge: false });
  outsider = await person("Outsider", { role: null, en: true });
  await setRouting([{ ownerId: coordinator, number: OWN_A }, { ownerId: spanish, number: OWN_B }]);
  clearEmailOutbox(); clearTwilioOutbox();
});
after(async () => {
  for (const k of ["log", "info", "warn", "error"] as const) console[k] = realConsole[k];
  await restoreFlag("phone_dialer", switchBefore);
  await restoreFlag("phone_system", lineBefore);
  await prisma.appSetting.deleteMany({ where: { key: ROUTING_KEY } });
  if (routingBefore !== undefined) await prisma.appSetting.create({ data: { key: ROUTING_KEY, value: routingBefore as Prisma.InputJsonValue } });
  await prisma.phoneCall.deleteMany({ where: { OR: [{ userId: { in: patients } }, { voicemailId: { in: voicemails } }] } });
  await prisma.auditLog.deleteMany({ where: { OR: [{ patientId: { in: patients } }, { resourceId: { in: [...patients, ...voicemails] } }, { resourceType: "PhoneCall", createdAt: { gte: startedAt } }] } });
  await prisma.appSetting.deleteMany({ where: { key: { startsWith: "ratelimit." }, OR: patients.map((p) => ({ key: { endsWith: p } })) } });
  await prisma.phoneVoicemail.deleteMany({ where: { id: { in: voicemails } } });
  await prisma.emailLog.deleteMany({ where: { sentAt: { gte: startedAt }, templateType: "CALLBACK_NOTICE" } });
  // pledges outlive their record: removed by hand (found by the tag when the record is already gone)
  await prisma.confidentialityPledge.deleteMany({ where: { OR: [{ patientId: { in: patients } }, { personName: { contains: tag } }] } });
  await prisma.patient.deleteMany({ where: { id: { in: patients } } });
  await prisma.$disconnect();
});

const sign = (url: string, params: Record<string, string>) => createHmac("sha1", TOKEN).update(url + Object.keys(params).sort().map((k) => k + params[k]).join("")).digest("base64");
async function hit(handler: (r: NextRequest) => Promise<Response>, path: string, params: Record<string, string>) {
  const all = { AccountSid: SID, ...params };
  const res = await handler(new NextRequest(`${BASE}${path}`, { method: "POST", body: new URLSearchParams(all).toString(), headers: { "content-type": "application/x-www-form-urlencoded", "x-twilio-signature": sign(`${BASE}${path}`, all) } }));
  return { status: res.status, text: await res.text() };
}
const browserHit = (callId: string, userId: string, CallSid: string) => hit(browserRoute, "/api/twilio/voice/dialer", { CallSid, From: `client:${twilioIdentity(userId)}`, ApplicationSid: APP, callId });
async function startFor(userId: string, voicemailId: string, mode: "browser" | "phone" = "browser") {
  const r = await startCallback(userId, { voicemailId, mode }, deps);
  return r;
}
/** Assign and fake that the call ended, so the next one may start. */
const endCalls = (voicemailId: string) => prisma.phoneCall.updateMany({ where: { voicemailId, endedAt: null }, data: { endedAt: new Date(), dialStatus: "completed" } });

// ───────────────────────── the rules ─────────────────────────
test("rules: who may be asked, what ends it, what the buttons are", () => {
  const f = (o: Partial<{ onBoard: boolean; pledged: boolean; speaksEn: boolean; speaksEs: boolean }> = {}) => ({ onBoard: true, pledged: true, speaksEn: false, speaksEs: false, ...o });
  assert.deepEqual(callbackGaps(f({ speaksEn: true }), "en"), []);
  assert.deepEqual(callbackGaps(f({ speaksEs: true }), "en"), ["no_language"]);
  assert.deepEqual(callbackGaps(f({ speaksEs: true }), "es"), []);
  assert.deepEqual(callbackGaps(f({ speaksEn: true }), "en+es"), []);
  assert.deepEqual(callbackGaps(f({ speaksEs: true }), "en+es"), []);
  assert.deepEqual(callbackGaps(f(), "en+es"), ["no_language"]);
  assert.deepEqual(callbackGaps(f({ speaksEn: true }), "fr"), ["no_language"], "an unknown language matches nobody");
  assert.deepEqual(callbackGaps(f({ onBoard: false, pledged: false, speaksEn: true }), "en"), ["not_board", "no_pledge"]);
  // deliberately NOT asked (unlike ringing): a verified number, "available for calls", hours: the facts have no such fields
  assert.deepEqual(Object.keys(f()).sort(), ["onBoard", "pledged", "speaksEn", "speaksEs"]);
  assert.equal(MAX_CALLBACK_ATTEMPTS, 3);
  assert.deepEqual([0, 1, 2, 3, 4].map(triesLeft), [3, 2, 1, 0, 0]);
  assert.equal(callbackState({ doneAt: null, attempts: 2, gaps: [] }), "assigned");
  assert.equal(callbackState({ doneAt: null, attempts: 3, gaps: [] }), "limit");
  assert.equal(callbackState({ doneAt: null, attempts: 0, gaps: ["no_pledge"] }), "ineligible");
  assert.equal(callbackState({ doneAt: new Date(), attempts: 3, gaps: ["no_pledge"] }), "done");
  assert.deepEqual([...CALLBACK_OUTCOMES], ["REACHED", "VOICEMAIL", "NO_ANSWER", "WRONG_NUMBER"]);
  assert.deepEqual([...CALLBACK_DONE_OUTCOMES], ["REACHED", "WRONG_NUMBER"]);
  assert.deepEqual([...outcomesFor("callback")], [...CALLBACK_OUTCOMES]);
  assert.ok(DIAL_PURPOSES.includes("callback"));
  assert.equal(canDialFor(() => true, true, "callback"), false, "no permission, held or not, allows a callback: only the assignment does");
});

// ───────────────────────── assigning ─────────────────────────
test("assigning: every refusal, then success with the notice and an audit row of ids only", async () => {
  const A = await voicemail();
  assert.equal(errorOf(await assignCallback(A, undefined, president)), "bad_request");
  assert.equal(errorOf(await assignCallback(A, 42, president)), "bad_request");
  assert.equal(errorOf(await assignCallback("nope", coordinator, president)), "not_found");
  assert.equal(errorOf(await assignCallback(await voicemail({ status: "pending" }), coordinator, president)), "not_found", "only a message that is there");
  assert.equal(errorOf(await assignCallback(await voicemail({ status: "deleted" }), coordinator, president)), "not_found");
  assert.equal(errorOf(await assignCallback(await voicemail({ number: null }), coordinator, president)), "no_number", "hidden number: stays with the President and Vice President");
  for (const [n, why] of [[ABROAD, "outside the US"], [TOLLFREE, "toll-free"], [HOEP_ITSELF, "HOEP's own"]] as const) {
    assert.equal(errorOf(await assignCallback(await voicemail({ number: n }), coordinator, president)), "not_callable", why);
  }
  assert.equal(errorOf(await assignCallback(A, outsider, president)), "not_eligible", "not on the board");
  assert.equal(errorOf(await assignCallback(A, unpledged, president)), "not_eligible", "no pledge");
  assert.equal(errorOf(await assignCallback(A, spanish, president)), "not_eligible", "speaks only Spanish, an English message");
  assert.equal(errorOf(await assignCallback(A, "nobody", president)), "not_eligible");
  await prisma.confidentialityPledge.updateMany({ where: { patientId: bilingual }, data: { voidedAt: new Date(), voidReason: "ORG_EMAIL_CHANGED" } });
  assert.equal(errorOf(await assignCallback(A, bilingual, president)), "not_eligible", "a voided pledge");
  await prisma.confidentialityPledge.updateMany({ where: { patientId: bilingual }, data: { voidedAt: null, voidReason: null } });
  await prisma.confidentialityPledge.updateMany({ where: { patientId: coordinator }, data: { version: "v-old" } });
  assert.equal(errorOf(await assignCallback(A, coordinator, president)), "not_eligible", "the CURRENT pledge version, as for ringing");
  await prisma.confidentialityPledge.updateMany({ where: { patientId: coordinator }, data: { version: PLEDGE_VERSION } });
  assert.equal((await vm(A)).callbackAssigneeId, null, "nothing was written by a refusal");

  clearEmailOutbox();
  assert.equal(errorOf(await assignCallback(A, coordinator, president)), "ok", "someone without the dialer permission");
  const row = await vm(A);
  assert.deepEqual([row.callbackAssigneeId, row.callbackAssignedById, row.callbackDoneAt], [coordinator, president, null]);
  assert.ok(row.callbackAssignedAt && row.callbackNoticeSentAt, "the notice went out");
  const audit = await prisma.auditLog.findMany({ where: { resourceId: A, action: "VOICEMAIL_CALLBACK_ASSIGNED" } });
  assert.equal(audit.length, 1);
  assert.deepEqual(audit[0].changes, { assigneeId: coordinator, from: null });
  assertNoLeak("the audit row", audit);
  // the other language and en+es
  assert.equal(errorOf(await assignCallback(await voicemail({ language: "es" }), spanish, president)), "ok");
  assert.equal(errorOf(await assignCallback(await voicemail({ language: "es" }), coordinator, president)), "not_eligible");
  assert.equal(errorOf(await assignCallback(await voicemail({ language: "en+es" }), coordinator, president)), "ok", "en+es: either language");
  assert.equal(errorOf(await assignCallback(await voicemail({ language: "en+es" }), spanish, president)), "ok");
});

test("the picker lists only people who could be asked", async () => {
  const names = (await assigneeOptions()).map((o) => o.id);
  for (const id of [president, coordinator, spanish, bilingual]) assert.ok(names.includes(id), id);
  for (const id of [unpledged, outsider]) assert.ok(!names.includes(id), id);
});

test("reassigning starts again and tells the new person; unassigning takes it back; a second take-back finds nothing", async () => {
  const A = await voicemail({ language: "en+es" });
  assert.equal(errorOf(await assignCallback(A, coordinator, president)), "ok");
  CAPTURE();
  try {
    assert.equal(errorOf(await startFor(coordinator, A)), "ok");
    assert.equal(errorOf(await startFor(coordinator, A)), "ok");
  } finally { REAL(); }
  clearEmailOutbox();
  assert.equal(errorOf(await assignCallback(A, spanish, president)), "ok");
  assert.equal(emailOutbox().filter((m) => m.kind === "CALLBACK_NOTICE").length, 1, "the new person is told");
  assert.equal(errorOf(await startFor(coordinator, A)), "not_assigned", "the first person can no longer call");
  const re = await prisma.auditLog.findMany({ where: { resourceId: A, action: "VOICEMAIL_CALLBACK_ASSIGNED" }, orderBy: { createdAt: "asc" } });
  assert.deepEqual(re.map((r) => r.changes), [{ assigneeId: coordinator, from: null }, { assigneeId: spanish, from: coordinator }]);
  assert.equal(await unassignCallback(A, president), true);
  const row = await vm(A);
  assert.deepEqual([row.callbackAssigneeId, row.callbackAssignedAt, row.callbackNoticeSentAt, row.callbackDoneAt], [null, null, null, null]);
  assert.equal(await unassignCallback(A, president), false);
  assert.equal(await prisma.auditLog.count({ where: { resourceId: A, action: "VOICEMAIL_CALLBACK_UNASSIGNED" } }), 1);
  assert.equal(errorOf(await startFor(spanish, A)), "not_assigned");
});

// ───────────────────────── the notice ─────────────────────────
test("the notice says only that a callback is waiting: nothing about the message, the caller or the number; the right language and address", async () => {
  const mine = async (first: string, lang: "en" | "es" | null, email: string) => {
    const id = await person(first, { en: true, email });
    await prisma.patient.update({ where: { id }, data: { boardLanguage: lang } });
    return id;
  };
  const en = await mine("LangEn", "en", `${tag}.langen@hemoelpaso.org`);
  const es = await mine("LangEs", "es", `${tag}.langes@hemoelpaso.org`);
  const both = await mine("LangNone", null, `${tag}.langnone@hemoelpaso.org`);
  const record = await mine("PlainEmail", "en", `${tag}.plain@example.org`);
  const A = await voicemail({ mailbox: "officer", language: "en" });
  const outbox = (to: string) => emailOutbox().filter((m) => m.kind === "CALLBACK_NOTICE" && m.to === to);
  const want = async (id: string, to: string) => {
    clearEmailOutbox();
    assert.equal(errorOf(await assignCallback(A, id, president)), "ok");
    const mails = outbox(to);
    assert.equal(mails.length, 1, to);
    return mails[0];
  };
  const mEn = await want(en, `${tag}.langen@hemoelpaso.org`), mEs = await want(es, `${tag}.langes@hemoelpaso.org`), mBoth = await want(both, `${tag}.langnone@hemoelpaso.org`);
  assert.equal(mEn.subject, "A callback is waiting");
  assert.ok(mEn.html.includes("A callback is waiting for you") && !mEn.html.includes("Tiene una"));
  assert.equal(mEs.subject, "Hay una devolución de llamada pendiente");
  assert.ok(mEs.html.includes("Tiene una devolución") && !mEs.html.includes("A callback is waiting for you"));
  assert.equal(mBoth.subject, "A callback is waiting / Hay una devolución de llamada pendiente", "no language chosen: both");
  assert.ok(mBoth.html.includes("A callback is waiting for you") && mBoth.html.includes("Tiene una"));
  assert.ok(mEn.html.includes(`${BASE}/admin/callbacks`) && !mEn.html.includes(A), "a link to the page, with no id");
  // nothing of the message: no option, language, caller or number, no word about voicemail
  for (const m of [mEn, mEs, mBoth]) {
    const text = (m.subject + m.html).toLowerCase();
    assertNoLeak("the email", text);
    for (const word of ["officer", "english", "spanish", "inglés", "español", "voicemail", "mensaje de voz", "events", A.toLowerCase(), "caller"]) assert.ok(!text.includes(word), word);
  }
  // an address that is not a HOEP one: the record's email
  const mail = await want(record, `${tag}.plain@example.org`);
  assert.ok(mail.subject.length > 0);
  // the HOEP sign-in address wins when the record has another email
  const swapped = await mine("Swapped", "en", `${tag}.swapped@example.org`);
  await prisma.userIdentity.create({ data: { auth0Sub: `google-oauth2|${tag}`, provider: "google-oauth2", email: `${tag}.swapped.work@hemoelpaso.org`, emailVerified: true, patientId: swapped } });
  const w = await want(swapped, `${tag}.swapped.work@hemoelpaso.org`);
  assert.ok(w.html.includes("callback"));
  await prisma.userIdentity.deleteMany({ where: { auth0Sub: `google-oauth2|${tag}` } });
});

test("the daily job sends a notice that never went out, once", async () => {
  const A = await voicemail();
  assert.equal(errorOf(await assignCallback(A, coordinator, president)), "ok");
  await prisma.phoneVoicemail.update({ where: { id: A }, data: { callbackNoticeSentAt: null, callbackAssignedAt: new Date(Date.now() - 20 * 60_000) } });
  clearEmailOutbox();
  const first = await runVoicemailRetention(new Date(), vdeps);
  assert.ok(first.callbackNotices >= 1);
  assert.equal(emailOutbox().filter((m) => m.kind === "CALLBACK_NOTICE").length, 1);
  assert.ok((await vm(A)).callbackNoticeSentAt);
  clearEmailOutbox();
  await runVoicemailRetention(new Date(), vdeps);
  assert.equal(emailOutbox().filter((m) => m.kind === "CALLBACK_NOTICE").length, 0, "not again");
});

// ───────────────────────── eligibility, again at call time ─────────────────────────
test("eligibility is read fresh at every step: role, pledge, language tag", async () => {
  const who = await person("Fresh", { en: true });
  const A = await voicemail();
  assert.equal(errorOf(await assignCallback(A, who, president)), "ok");
  assert.equal(errorOf(await callbackAccess(who, A)), "ok");
  assert.equal((await callbackList(who)).length, 1);
  const cases: [string, () => Promise<unknown>, () => Promise<unknown>][] = [
    ["pledge voided", () => prisma.confidentialityPledge.updateMany({ where: { patientId: who }, data: { voidedAt: new Date() } }), () => prisma.confidentialityPledge.updateMany({ where: { patientId: who }, data: { voidedAt: null } })],
    ["language tag removed", () => prisma.phoneMember.update({ where: { patientId: who }, data: { speaksEn: false } }), () => prisma.phoneMember.update({ where: { patientId: who }, data: { speaksEn: true } })],
    ["board role removed", () => prisma.boardRole.updateMany({ where: { patientId: who }, data: { active: false } }), () => prisma.boardRole.updateMany({ where: { patientId: who }, data: { active: true } })],
  ];
  for (const [name, off, on] of cases) {
    await off();
    assert.equal(errorOf(await callbackAccess(who, A)), "not_assigned", name);
    assert.equal(errorOf(await startFor(who, A)), "not_assigned", name);
    assert.equal(errorOf(await issueCallbackToken(who)), name === "board role removed" ? "forbidden" : "not_assigned", `${name}: no token`);
    assert.equal(await callbackNumber(who, A), null, `${name}: nothing to dial`);
    assert.deepEqual(await callbackList(who), [], `${name}: not on their list`);
    await on();
    assert.equal(errorOf(await callbackAccess(who, A)), "ok", `${name} (back)`);
  }
  // not ONLY what is read at the start: between pressing Call and the provider asking for the number
  const started = await startFor(who, A);
  assert.ok(started.ok);
  const row = await prisma.phoneCall.findUniqueOrThrow({ where: { id: started.ok ? started.callId : "" } });
  await prisma.confidentialityPledge.updateMany({ where: { patientId: who }, data: { voidedAt: new Date() } });
  const refused = await browserHit(row.id, who, sid());
  assert.ok(refused.text.includes("<Hangup/>") && !refused.text.includes("<Dial") && !refused.text.includes("<Number"), "the call is not placed");
  assertNoLeak("the refusal", refused.text);
  assert.equal((await prisma.phoneCall.findUniqueOrThrow({ where: { id: row.id } })).dialStatus, "refused");
  await prisma.confidentialityPledge.updateMany({ where: { patientId: who }, data: { voidedAt: null } });
});

test("a board member with nothing assigned, or someone else's callback, gets nothing: no token, no call", async () => {
  const A = await voicemail();
  assert.equal(errorOf(await assignCallback(A, coordinator, president)), "ok");
  for (const who of [bilingual, spanish, president, outsider, "nobody"]) {
    assert.equal(errorOf(await startFor(who, A)), "not_assigned", who);
  }
  assert.equal(errorOf(await issueCallbackToken(bilingual)), "not_assigned", "board member, nothing assigned");
  assert.equal(errorOf(await issueCallbackToken(outsider)), "forbidden", "not on the board");
  for (const bad of [{}, { voicemailId: A }, { voicemailId: A, mode: "carrier" }, { voicemailId: 5, mode: "browser" }, null]) {
    assert.equal(errorOf(await startCallback(coordinator, bad, deps)), "bad_request", JSON.stringify(bad));
  }
  assert.equal(errorOf(await callbackSummary(bilingual, "x")), "not_found");
});

// ───────────────────────── the dialer's switch ─────────────────────────
test("the dialer switch off: no token, no call", async () => {
  const A = await voicemail();
  assert.equal(errorOf(await assignCallback(A, coordinator, president)), "ok");
  await setFlag("phone_dialer", false);
  try {
    assert.equal(errorOf(await issueCallbackToken(coordinator)), "dialer_off");
    assert.equal(errorOf(await startFor(coordinator, A)), "dialer_off");
  } finally { await setFlag("phone_dialer", true); }
});

test("a switch off: no assigning or reassigning, nobody to pick, no email; what is assigned stays and can't be dialed", async () => {
  const A = await voicemail({ language: "en+es" }), free = await voicemail();
  assert.equal(errorOf(await assignCallback(A, coordinator, president)), "ok");
  // a notice that never went out, old enough for the daily job to send it again
  await prisma.phoneVoicemail.update({ where: { id: A }, data: { callbackNoticeSentAt: null, callbackAssignedAt: new Date(Date.now() - 20 * 60_000) } });
  const before = await vm(A);
  const audits = () => prisma.auditLog.count({ where: { resourceId: { in: [A, free] }, action: "VOICEMAIL_CALLBACK_ASSIGNED" } });
  const auditsBefore = await audits();
  for (const [flag, error] of [["phone_dialer", "dialer_off"], ["phone_system", "line_off"]] as const) {
    await setFlag(flag, false);
    try {
      assert.equal(errorOf(await assignCallback(free, coordinator, president)), error, `${flag}: assign`);
      assert.equal(errorOf(await assignCallback(A, spanish, president)), error, `${flag}: reassign`);
      assert.deepEqual(await assigneeOptions(), [], `${flag}: the picker`);
      const view = await voicemailView();
      assert.deepEqual([view.callbacksOff, view.assignees], [error, []], `${flag}: the page has no Assign button to draw`);
      assert.equal((await vm(free)).callbackAssigneeId, null);
      const after = await vm(A);
      assert.deepEqual([after.callbackAssigneeId, after.callbackAssignedAt], [before.callbackAssigneeId, before.callbackAssignedAt], `${flag}: the assignment stays`);
      assert.equal(await audits(), auditsBefore, `${flag}: nothing audited as assigned`);
    } finally { await setFlag(flag, true); }
  }
  assert.equal((await voicemailView()).callbacksOff, null);

  await setFlag("phone_dialer", false);
  try {
    clearEmailOutbox();
    assert.equal(await sendCallbackNotice(A), false);
    await runVoicemailRetention(new Date(), vdeps);
    assert.equal(emailOutbox().filter((m) => m.kind === "CALLBACK_NOTICE").length, 0, "no email while the dialer is off");
    assert.equal((await vm(A)).callbackNoticeSentAt, null, "and not marked sent");
    assert.equal(errorOf(await issueCallbackToken(coordinator)), "dialer_off");
    assert.equal(errorOf(await startFor(coordinator, A)), "dialer_off");
    assert.ok((await callbackList(coordinator)).some((c) => c.id === A), "still on their page, under the switched-off notice");
  } finally { await setFlag("phone_dialer", true); }
  clearEmailOutbox();
  await runVoicemailRetention(new Date(), vdeps);
  assert.ok((await vm(A)).callbackNoticeSentAt, "sent by the daily job once it is on again");

  await setFlag("phone_dialer", false);
  try {
    assert.equal(await unassignCallback(A, president), true, "taking one back always works");
  } finally { await setFlag("phone_dialer", true); }
  // the route answers with the code, and the page words it in both languages
  assert.match(readFileSync("src/app/api/admin/voicemails/[id]/callback/route.ts", "utf8"), /dialer_off: 409, line_off: 409/);
  const page = readFileSync("src/app/admin/voicemails/VoicemailsClient.tsx", "utf8");
  assert.ok(page.includes('dialer_off: "Callbacks need the dialer switch on."') && page.includes("view.callbacksOff ?"));
  assert.match(readFileSync("src/app/admin/callbacks/page.tsx", "utf8"), /dialerOn=\{await isFeatureEnabled\("phone_dialer"\)\}/);
});

// ───────────────────────── calling ─────────────────────────
test("a browser callback: a token without the dialer permission, the number looked up on the server and only in the signed TwiML", async () => {
  const A = await voicemail();
  assert.equal(errorOf(await assignCallback(A, coordinator, president)), "ok");
  const t = await issueCallbackToken(coordinator);
  assert.ok(t.ok && t.token && t.ttlSeconds === 600);
  const payload = JSON.parse(Buffer.from(t.token!.split(".")[1], "base64url").toString());
  assert.equal(payload.grants.identity, twilioIdentity(coordinator));
  assert.equal(payload.grants.voice.outgoing.application_sid, APP);
  assertNoLeak("the token", t);
  const r = await startFor(coordinator, A);
  assert.ok(r.ok && !r.captured);
  assertNoLeak("start's answer", r);
  assert.deepEqual(Object.keys(r).sort(), ["callId", "captured", "ok"]);
  const call = await prisma.phoneCall.findUniqueOrThrow({ where: { id: r.ok ? r.callId : "" } });
  assert.deepEqual([call.purpose, call.householdId, call.voicemailId, call.userId, call.mode, call.memberId, call.eventId], ["callback", null, A, coordinator, "browser", null, null]);
  const CallSid = sid();
  const wrong = await browserHit(call.id, president, CallSid);
  assert.ok(wrong.text.includes("<Hangup/>") && !wrong.text.includes("<Dial"), "somebody else's call id does nothing");
  const dial = await browserHit(call.id, coordinator, CallSid);
  assert.ok(dial.text.includes(`callerId="${HOEP}"`) && dial.text.includes(`>${CALLER}</Number>`) && !/record/i.test(dial.text), "from HOEP's number, to the number, nothing recorded");
  const summary = await callbackSummary(coordinator, call.id);
  assert.ok(summary.ok);
  assertNoLeak("the summary", summary);
  assert.equal(summary.call.purpose, "callback");
  assert.equal(summary.call.householdId, null);
  assert.equal(summary.call.name, `${OPTIONS.events.label.en} / ${OPTIONS.events.label.es}`, "the option's label, not who called");
  assert.equal(summary.call.stage, "calling");
  assert.equal(errorOf(await startFor(coordinator, A)), "callback_busy", "one attempt at a time");
});

test('"Ring my phone": the assignee\'s own verified number rings, they press 1, then the caller; nothing about the caller before that', async () => {
  const A = await voicemail();
  assert.equal(errorOf(await assignCallback(A, coordinator, president)), "ok");
  assert.equal(errorOf(await startFor(bilingual, A, "phone")), "not_assigned");
  await setRouting([]);
  assert.equal(errorOf(await startFor(coordinator, A, "phone")), "no_duty_number");
  await setRouting([{ ownerId: coordinator, number: OWN_A }, { ownerId: spanish, number: OWN_B }]);
  placed.length = 0;
  const r = await startFor(coordinator, A, "phone");
  assert.ok(r.ok);
  assert.equal(placed.length, 1);
  assert.equal(placed[0].to, OWN_A, "their own number, never somebody else's or the caller's");
  const callId = r.ok ? r.callId : "";
  const CallSid = (await prisma.phoneCall.findUniqueOrThrow({ where: { id: callId } })).callSid!;
  const asked = await hit(answerRoute, `/api/twilio/voice/dialer/answer?c=${callId}`, { CallSid, To: OWN_A });
  assert.ok(asked.text.includes("<Gather") && !asked.text.includes("<Dial"));
  assertNoLeak("the question", asked.text);
  const connected = await hit(connectRoute, `/api/twilio/voice/dialer/connect?c=${callId}`, { CallSid, Digits: "1", To: OWN_A });
  assert.ok(connected.text.includes(`callerId="${HOEP}"`) && connected.text.includes(`>${CALLER}</Number>`) && !connected.text.includes(OWN_A));
  // taken back between the question and the 1: nothing is dialed
  const B = await voicemail();
  assert.equal(errorOf(await assignCallback(B, coordinator, president)), "ok");
  const r2 = await startFor(coordinator, B, "phone");
  const id2 = r2.ok ? r2.callId : "";
  const sid2 = (await prisma.phoneCall.findUniqueOrThrow({ where: { id: id2 } })).callSid!;
  await hit(answerRoute, `/api/twilio/voice/dialer/answer?c=${id2}`, { CallSid: sid2, To: OWN_A });
  assert.equal(await unassignCallback(B, president), true);
  const stopped = await hit(connectRoute, `/api/twilio/voice/dialer/connect?c=${id2}`, { CallSid: sid2, Digits: "1", To: OWN_A });
  assert.ok(!stopped.text.includes("<Dial") && !stopped.text.includes("<Number"));
  assertNoLeak("the refusal", stopped.text);
});

// ───────────────────────── tries ─────────────────────────
test("three tries per assignment; a skipped result still counts; reassigning starts again", async () => {
  const w = await person("Tries", { en: true, es: true });
  const A = await voicemail({ language: "en+es" });
  assert.equal(errorOf(await assignCallback(A, w, president)), "ok");
  CAPTURE();
  try {
    for (let i = 0; i < 3; i++) assert.equal(errorOf(await startFor(w, A)), "ok", `try ${i + 1}`);   // none of them has a result saved: "skipped"
    assert.equal(errorOf(await startFor(w, A)), "callback_limit", "the fourth");
    assert.deepEqual((await callbackList(w)).map((c) => c.triesLeft), [0]);
    const view = (await voicemailView()).items.find((i) => i.id === A)!;
    assert.equal(view.callback?.state, "limit");
    assert.equal(view.callback?.attempts, 3);
    assert.ok(view.callback!.list.every((a) => a.outcome === null), 'every attempt shows as "no result recorded"');
    assert.equal(errorOf(await assignCallback(A, w, president)), "ok", "the same person again");
    assert.equal(errorOf(await startFor(w, A)), "ok", "three new tries");
    assert.deepEqual((await callbackList(w)).map((c) => c.triesLeft), [2]);
  } finally { REAL(); }
});

test("two starts at once, and five: the limit and the single open attempt hold", async () => {
  const w = await person("Racer", { en: true });
  const A = await voicemail();
  assert.equal(errorOf(await assignCallback(A, w, president)), "ok");
  const two = await Promise.all([startFor(w, A), startFor(w, A)]);
  assert.deepEqual(two.map(errorOf).sort(), ["callback_busy", "ok"], "exactly one call goes out");
  assert.equal(await prisma.phoneCall.count({ where: { voicemailId: A } }), 1);
  const B = await voicemail();
  assert.equal(errorOf(await assignCallback(B, w, president)), "ok");
  CAPTURE();
  try {
    const five = await Promise.all(Array.from({ length: 5 }, () => startFor(w, B)));
    assert.equal(five.filter((r) => r.ok).length, 3, "never more than three");
    assert.equal(five.filter((r) => !r.ok && r.error === "callback_limit").length, 2);
    assert.equal(await prisma.phoneCall.count({ where: { voicemailId: B } }), 3);
  } finally { REAL(); }
});

// ───────────────────────── results ─────────────────────────
test("results: once, yours only, after the number was dialed; reached or wrong number ends it, the rest don't", async () => {
  const save = (userId: string, callSid: string | null, outcome: unknown) => saveCallbackOutcome(userId, { callSid, outcome });
  for (const [outcome, ends] of [["REACHED", true], ["VOICEMAIL", false], ["NO_ANSWER", false], ["WRONG_NUMBER", true]] as const) {
    const A = await voicemail();
    assert.equal(errorOf(await assignCallback(A, coordinator, president)), "ok");
    CAPTURE();
    let callSid = "";
    try {
      const r = await startFor(coordinator, A);
      assert.ok(r.ok && r.captured);
      callSid = (await prisma.phoneCall.findUniqueOrThrow({ where: { id: r.ok ? r.callId : "" } })).callSid!;
    } finally { REAL(); }
    assert.equal(errorOf(await save(spanish, callSid, outcome)), "not_found", "somebody else's attempt");
    assert.equal(errorOf(await save(coordinator, callSid, "CALLBACK_NEEDED")), "bad_request", "not one of the four");
    assert.equal(errorOf(await save(coordinator, callSid, "REACHED_CONFIRMED")), "bad_request");
    assert.equal(errorOf(await save(coordinator, null, outcome)), "bad_request");
    assert.equal(errorOf(await save(coordinator, callSid, outcome)), "ok", outcome);
    assert.equal(errorOf(await save(coordinator, callSid, outcome)), "already_saved");
    const row = await vm(A);
    assert.equal(!!row.callbackDoneAt, ends, outcome);
    assert.equal(row.callbackDoneOutcome, ends ? outcome : null);
    assert.equal(await prisma.auditLog.count({ where: { resourceId: A, action: "VOICEMAIL_CALLBACK_DONE" } }), ends ? 1 : 0);
    if (ends) {
      assert.equal(errorOf(await startFor(coordinator, A)), "not_assigned", "done: nothing more to call");
      assert.ok(!(await callbackList(coordinator)).some((c) => c.id === A), "and it leaves the list");
      assert.equal((await voicemailView()).items.find((i) => i.id === A)!.callback?.state, "done");
    } else {
      assert.equal((await voicemailView()).items.find((i) => i.id === A)!.callback?.list[0].outcome, outcome);
    }
  }
  // an attempt that never dialed has nothing to record
  const A = await voicemail();
  assert.equal(errorOf(await assignCallback(A, coordinator, president)), "ok");
  const r = await startFor(coordinator, A);
  const id = r.ok ? r.callId : "";
  await prisma.phoneCall.update({ where: { id }, data: { callSid: sid() } });
  const callSid = (await prisma.phoneCall.findUniqueOrThrow({ where: { id } })).callSid!;
  assert.equal(errorOf(await saveCallbackOutcome(coordinator, { callSid, outcome: "REACHED" })), "not_dialed");
});

test("a result saved after a reassignment still counts as the call's result but never ends the new assignment; after a deletion it still saves", async () => {
  const A = await voicemail({ language: "en+es" });
  assert.equal(errorOf(await assignCallback(A, coordinator, president)), "ok");
  CAPTURE();
  let callSid = "";
  try {
    const r = await startFor(coordinator, A);
    callSid = (await prisma.phoneCall.findUniqueOrThrow({ where: { id: r.ok ? r.callId : "" } })).callSid!;
  } finally { REAL(); }
  assert.equal(errorOf(await assignCallback(A, coordinator, president)), "ok", "the same person, a new assignment");
  assert.equal(errorOf(await saveCallbackOutcome(coordinator, { callSid, outcome: "REACHED" })), "ok");
  assert.equal((await vm(A)).callbackDoneAt, null, "an attempt of the OLD assignment doesn't end the new one");
  assert.equal((await prisma.phoneCall.findFirstOrThrow({ where: { callSid } })).outcome, "REACHED");

  const B = await voicemail();
  assert.equal(errorOf(await assignCallback(B, coordinator, president)), "ok");
  CAPTURE();
  let sid2 = "";
  try {
    const r = await startFor(coordinator, B);
    sid2 = (await prisma.phoneCall.findUniqueOrThrow({ where: { id: r.ok ? r.callId : "" } })).callSid!;
  } finally { REAL(); }
  assert.equal((await deleteVoicemail(B, { reason: "manual", actorId: president }, vdeps)).ok, true);
  assert.equal(errorOf(await saveCallbackOutcome(coordinator, { callSid: sid2, outcome: "NO_ANSWER" })), "ok", "the call happened");
});

test("a callback never touches an event's call list, and the permission-based result route can't save one", async () => {
  const A = await voicemail();
  const who = await person("NoLog", { en: true });
  assert.equal(errorOf(await assignCallback(A, who, president)), "ok");
  const logsBefore = await prisma.invitationCallLog.count();
  CAPTURE();
  let callSid = "";
  try {
    const r = await startFor(who, A);
    callSid = (await prisma.phoneCall.findUniqueOrThrow({ where: { id: r.ok ? r.callId : "" } })).callSid!;
  } finally { REAL(); }
  assert.equal(errorOf(await saveCallbackOutcome(who, { callSid, outcome: "VOICEMAIL" })), "ok");
  assert.equal(await prisma.invitationCallLog.count(), logsBefore, "no invitation call log entry");
  // the dialer's own result route (needs canUseDialer and a household) finds nothing: a callback has neither
  const { saveOutcome } = await import("../src/lib/dialer/service");
  const { loadActor } = await import("../src/lib/dialer/actor");
  const officer = (await loadActor(president))!;
  assert.equal(errorOf(await saveOutcome(officer, { callSid, householdId: president, outcome: "REACHED" })), "not_found");
  const { startCall, callSummary } = await import("../src/lib/dialer/service");
  assert.equal(errorOf(await startCall(officer, { householdId: president, purpose: "callback", mode: "browser" }, deps)), "bad_request", "no household call can be made with the callback purpose");
  const call = await prisma.phoneCall.findFirstOrThrow({ where: { callSid } });
  assert.equal(errorOf(await callSummary(officer, call.id)), "not_found", "even for the President: it is the assignee's own attempt");
});

// ───────────────────────── deleting ─────────────────────────
test("deleting the voicemail ends the callback and leaves the number nowhere", async () => {
  const solo = await person("Solo", { en: true });
  const A = await voicemail();
  assert.equal(errorOf(await assignCallback(A, solo, president)), "ok");
  const r = await startFor(solo, A);
  assert.ok(r.ok);
  const callId = r.ok ? r.callId : "";
  assert.equal((await deleteVoicemail(A, { reason: "manual", actorId: president }, vdeps)).ok, true);
  const row = await vm(A);
  assert.deepEqual(
    [row.status, row.callerEnc, row.callerHash, row.callbackAssigneeId, row.callbackAssignedById, row.callbackAssignedAt, row.callbackNoticeSentAt, row.callbackDoneAt, row.callbackDoneOutcome],
    ["deleted", null, null, null, null, null, null, null, null],
  );
  assert.equal(errorOf(await startFor(solo, A)), "not_assigned");
  assert.equal(errorOf(await issueCallbackToken(solo)), "not_assigned", "and no token: nothing is assigned to them now");
  assert.deepEqual(await callbackList(solo), []);
  assert.equal(await callbackNumber(solo, A), null);
  // the attempt that was already made: its TwiML refuses; nothing dialed
  const refused = await browserHit(callId, solo, sid());
  assert.ok(!refused.text.includes("<Dial") && !refused.text.includes("<Number"));
  assertNoLeak("a call after the message is gone", refused.text);
  // what stays of the attempt is ids, codes and times
  const call = await prisma.phoneCall.findUniqueOrThrow({ where: { id: callId } });
  assertNoLeak("the attempt's row", call);
  assert.equal(errorOf(await assignCallback(A, solo, president)), "not_found", "and it can't be handed out again");
});

test("the CHECK keeps the two kinds of call apart: a callback has a voicemail and no household, every other call the reverse", async () => {
  const A = await voicemail();
  const base = { id: randomUUID(), mode: "browser", userId: coordinator };
  await assert.rejects(prisma.phoneCall.create({ data: { ...base, purpose: "callback", householdId: null, voicemailId: null } }), /phone_calls_target_check|check constraint/i, "a callback needs its voicemail");
  await assert.rejects(prisma.phoneCall.create({ data: { ...base, id: randomUUID(), purpose: "callback", householdId: president, voicemailId: A } }), /phone_calls_target_check|check constraint/i, "and has no household");
  await assert.rejects(prisma.phoneCall.create({ data: { ...base, id: randomUUID(), purpose: "verification", householdId: null, voicemailId: A } }), /phone_calls_target_check|check constraint/i, "a household call has one");
  await assert.rejects(prisma.phoneCall.create({ data: { ...base, id: randomUUID(), purpose: "verification", householdId: president, voicemailId: A } }), /phone_calls_target_check|check constraint/i);
});

// ───────────────────────── leaving the board and the like ─────────────────────────
test("when someone leaves the board, loses their pledge to an email change, or their record is deleted, their callbacks go back", async () => {
  const gone = await person("Leaver", { en: true });
  const A = await voicemail();
  assert.equal(errorOf(await assignCallback(A, gone, president)), "ok");
  const role = await prisma.boardRole.findFirstOrThrow({ where: { patientId: gone } });
  assert.deepEqual(await removeBoardRole({ roleId: role.id, admin: { id: president, email: `${tag}.pres@hemoelpaso.org` } }), { ok: true, demoted: true });
  assert.equal((await vm(A)).callbackAssigneeId, null, "left the board: back to the officers");
  assert.deepEqual((await prisma.auditLog.findFirstOrThrow({ where: { resourceId: A, action: "VOICEMAIL_CALLBACK_UNASSIGNED" } })).changes, { from: gone, reason: "left_board" });

  const changed = await person("Changer", { en: true });
  const B = await voicemail();
  assert.equal(errorOf(await assignCallback(B, changed, president)), "ok");
  const before = (await prisma.patient.findUniqueOrThrow({ where: { id: changed } })).email!;
  await prisma.$transaction(async (tx) => {
    await tx.patient.update({ where: { id: changed }, data: { email: `${tag}.changed.new@hemoelpaso.org` } });
    await onOrgEmailChange(tx, { patientId: changed, before, after: `${tag}.changed.new@hemoelpaso.org`, actor: { type: "system", id: null } });
  });
  assert.equal((await vm(B)).callbackAssigneeId, null, "organization email changed: back to the officers");

  // the other two: written in the same transaction (read, because they need the whole app to run)
  assert.ok(readFileSync("src/app/api/admin/patients/[id]/route.ts", "utf8").includes('releaseCallbacksOf(tx, existing.id, "record_deleted")'));
  assert.ok(readFileSync("src/lib/identity/merge.ts", "utf8").includes("callbackAssigneeId: dropId"));
});

// ───────────────────────── what the President and Vice President see ─────────────────────────
test("the list for the officers: who, the tries, each attempt's result or none; whether a number can be handed over; never the number", async () => {
  const hidden = await voicemail({ number: null });
  const foreign = await voicemail({ number: ABROAD });
  const fine = await voicemail();
  const view = await voicemailView();
  const by = (id: string) => view.items.find((i) => i.id === id)!;
  assert.deepEqual([by(hidden).callable, by(foreign).callable, by(fine).callable], [false, false, true]);
  assert.equal(by(fine).callback, null);
  assert.ok(view.assignees.some((a) => a.id === coordinator));
  assert.ok(!view.assignees.some((a) => a.id === outsider));
  const body = JSON.stringify(view);
  assert.deepEqual(leaks(body.replace(/"caller":"\(•••\) •••-\d{4}"/g, '"caller":"masked"')), [], "only the masked form, which the President and VP already had");
});

// ───────────────────────── THE NUMBER NEVER REACHES THE ASSIGNEE ─────────────────────────
test("the assignee's list, answers and summaries carry no caller field and no number", async () => {
  const A = await voicemail({ mailbox: "officer", language: "en+es" });
  assert.equal(errorOf(await assignCallback(A, coordinator, president)), "ok");
  const list = await callbackList(coordinator);
  assert.deepEqual(Object.keys(list[0]).sort(), ["id", "label", "language", "triesLeft"], "the label, the language, the tries left, and the id the button sends");
  assertNoLeak("the list", list);
  for (const key of Object.keys(list[0])) assert.ok(!/caller|number|phone|recording|hash|transcript|note|name/i.test(key), key);
  const r = await startFor(coordinator, A);
  assertNoLeak("start", r);
  const sum = await callbackSummary(coordinator, r.ok ? r.callId : "");
  assertNoLeak("summary", sum);
  const tok = await issueCallbackToken(coordinator);
  assertNoLeak("token", tok);
  const call = await prisma.phoneCall.findUniqueOrThrow({ where: { id: r.ok ? r.callId : "" } });
  await prisma.phoneCall.update({ where: { id: call.id }, data: { dialedAt: new Date(), callSid: call.callSid ?? sid() } });
  const saved = await saveCallbackOutcome(coordinator, { callSid: (await prisma.phoneCall.findUniqueOrThrow({ where: { id: call.id } })).callSid, outcome: "NO_ANSWER" });
  assertNoLeak("the saved result", saved);
  for (const bad of [{ voicemailId: "x", mode: "browser" }]) assertNoLeak("a refusal", await startCallback(coordinator, bad, deps));
});

test("static: nothing the assignee touches can read the number, the recording, a name or a note", () => {
  const walk = (d: string): string[] => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : /\.tsx?$/.test(n) ? [join(d, n)] : []));
  const FORBIDDEN = /decryptCaller|maskedCaller|displayNumber|revealCaller|callerEnc|callerHash|recordingSid|playVoicemail|voicemail-board|findByCaller|typedNumber|callerNumber/;
  const assigneeFiles = [
    ...walk("src/app/admin/callbacks"), ...walk("src/app/api/admin/callbacks"), "src/lib/phone/callbacks.ts", "src/lib/phone/callback-rules.ts", "src/lib/phone/callback-release.ts",
    "src/lib/phone/voicemail-labels.ts", "src/translation/callbacks.ts",
  ];
  for (const f of assigneeFiles) assert.ok(!FORBIDDEN.test(readFileSync(f, "utf8")), `${f} must not read the number or the recording`);
  // the files that DO read callerEnc / decrypt
  const using = (re: RegExp) => walk("src").filter((f) => re.test(readFileSync(f, "utf8"))).sort();
  assert.deepEqual(using(/\bdecryptCaller\b/), ["src/lib/dialer/callback.ts", "src/lib/phone/caller.ts", "src/lib/phone/voicemail-board.ts"]);
  assert.deepEqual(using(/\bcallerEnc\b/), ["src/lib/dialer/callback.ts", "src/lib/phone/voicemail-board.ts", "src/lib/phone/voicemail.ts"]);
  assert.ok(!using(/\bcallerEnc\b/).some((f) => /callbacks|admin\/callbacks|webhooks/.test(f)), "no assignee file, and not even the webhooks, touch the stored number");
  // and the dialer's browser code never names a number for a callback
  const cb = readFileSync("src/lib/dialer/callback.ts", "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/[^\n]*/g, "$1");
  assert.ok(!/NextResponse|console\.(log|info|warn|error)\([^)]*number/.test(cb), "the number is never in a response or a log line");
  assert.equal((cb.match(/decryptCaller\(/g) ?? []).length, 2, "decrypted in exactly two places: can it be dialed, and the number to dial");
  // the assignee's page is the only place the Call button is wired for a callback; it carries an id and a label
  const page = readFileSync("src/app/admin/callbacks/CallbacksClient.tsx", "utf8");
  assert.ok(/voicemailId: c\.id, purpose: "callback", name: c\.label\[locale\]/.test(page));
  assert.ok(!/\.caller|\.number|m\.caller/.test(page));
  // routing: a callback's calls go to the callbacks routes, never the permission-based ones
  const deps = readFileSync("src/components/dialer/browser-deps.ts", "utf8");
  assert.ok(deps.includes("/api/admin/callbacks/start") && deps.includes('"/api/admin/callbacks"'));
  assert.match(readFileSync("src/app/admin/layout.tsx", "utf8"), /hasLiveCallback\(admin\.id\)/);
  assert.ok(readFileSync("src/translation/adminSidebar.ts", "utf8").includes('["/admin/my-phone", "/admin/callbacks"]'));
  assert.match(readFileSync("src/app/admin/callbacks/page.tsx", "utf8"), /!isBoardMember\(admin\)\) redirect/);
});

test("the notice, the audit rows and the logs of this whole run never held the number", async () => {
  assertNoLeak("every email kept", emailOutbox().map((m) => ({ s: m.subject, h: m.html })));
  const rows = await prisma.auditLog.findMany({ where: { createdAt: { gte: startedAt }, OR: [{ resourceType: "PhoneVoicemail" }, { resourceType: "PhoneCall" }] } });
  assert.ok(rows.length > 10);
  assertNoLeak("every audit row", rows.map((r) => ({ d: r.details, c: r.changes })));
  for (const a of rows.filter((r) => r.action.startsWith("VOICEMAIL_CALLBACK") || r.action.startsWith("PHONE_DIALER"))) {
    for (const k of Object.keys((a.changes ?? {}) as object)) assert.ok(["assigneeId", "from", "reason", "outcome", "voicemailId", "purpose", "mode", "captured"].includes(k), `${a.action}: ${k}`);
  }
  const mails = await prisma.emailLog.findMany({ where: { sentAt: { gte: startedAt }, templateType: "CALLBACK_NOTICE" } });
  assert.ok(mails.length > 0);
  assertNoLeak("the email log", mails);
  assertNoLeak("everything logged to the console", logs);
  assert.ok(logs.every((l) => !l.includes(CALLER2) && !l.includes(CALLER3)));
  // and the stored form really is encrypted: the key is what protects it
  const any = await prisma.phoneVoicemail.findFirstOrThrow({ where: { id: { in: voicemails }, callerEnc: { not: null } } });
  assertNoLeak("the stored number", any.callerEnc);
  assert.ok(decryptCaller(any.callerEnc)!.startsWith("+1"));
  assert.equal(callableNumber(any.callerEnc), "ok");
});

// ───────────────────────── the call bar's controller ─────────────────────────
test("the call bar for a callback: an id and a label, its own routes, remembered as a callback, a skipped result leaves the result empty", async () => {
  const log: string[] = [];
  let remembered: string | null = null;
  const summary = { callId: "c1", callSid: `CA${"a".repeat(32)}`, mode: "browser" as const, purpose: "callback" as const, householdId: null, voicemailId: "v1", memberId: null, eventId: null, name: "Events", stage: "ended" as const, dialed: true, dialStatus: "completed" as const, durationSeconds: 30, outcome: null };
  const api: DialerApi = {
    async start(body) { log.push(`start ${JSON.stringify(body)}`); return { ok: true, callId: "c1", captured: true }; },
    async token(purpose) { log.push(`token ${purpose}`); return { ok: true, token: null }; },
    async summary(callId, purpose) { log.push(`summary ${callId} ${purpose}`); return { ok: true, call: summary }; },
    async outcome(body) { log.push(`outcome ${JSON.stringify(body)}`); return { ok: true }; },
  };
  const d: DialerDeps = {
    api, microphone: async () => "ok", openBrowserLine: async () => { throw new Error("not used: captured"); },
    memory: { read: () => remembered, write: (v) => { remembered = v; } }, wait: async () => {}, now: () => 0,
  };
  const c = new DialerController(d);
  assert.equal(c.choose({ voicemailId: "v1", purpose: "callback", name: "Events" }), true);
  await c.call("browser");
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
  assert.equal(log[0], 'start {"voicemailId":"v1","purpose":"callback","mode":"browser"}', "an id, never a number or a household");
  assert.ok(log.some((l) => l === "summary c1 callback"));
  c.selectResult("NO_ANSWER");
  await c.saveResult();
  assert.ok(log.includes(`outcome {"callSid":"${summary.callSid}","outcome":"NO_ANSWER","purpose":"callback"}`));
  // skipping: no result is saved
  c.close();
  const skipLog: string[] = [];
  const c3 = new DialerController({ ...d, api: { ...api, async outcome(body) { skipLog.push(JSON.stringify(body)); return { ok: true }; } }, memory: { read: () => null, write: () => {} } });
  assert.equal(c3.choose({ voicemailId: "v1", purpose: "callback", name: "Events" }), true);
  await c3.call("browser");
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
  c3.skipResult();
  assert.equal(skipLog.length, 0, "a skipped attempt saves nothing (the server still counts it, and shows it as no result recorded)");
  assert.equal(c3.getState(), null);
  const c2 = new DialerController({ ...d, memory: { read: () => "callback:c1", write: () => {} } });
  await c2.resume();
  assert.ok(log.includes("summary c1 callback"), "after a reload the callback's own route is asked");
  c2.dispose();
  assert.ok(!log.some((l) => /householdId/.test(l)));
});

// ───────────────────────── 1 year ─────────────────────────
test("callback attempts are kept 1 year like every call record", async () => {
  const A = await voicemail();
  const mk = (days: number) => prisma.phoneCall.create({ data: { id: randomUUID(), callSid: sid(), mode: "browser", userId: coordinator, householdId: null, voicemailId: A, purpose: "callback", createdAt: new Date(Date.now() - days * 864e5) } });
  const old = await mk(400), fresh = await mk(10);
  await purgeBoardCallRecords();
  assert.equal(await prisma.phoneCall.count({ where: { id: old.id } }), 0);
  assert.equal(await prisma.phoneCall.count({ where: { id: fresh.id } }), 1);
});
