/**
 * The closed switch: "send every call to voicemail until an end date". Run: npm run check:phone-closed
 * (db-guard refuses production; DEV database; the stored row and the phone_system switch are put back afterwards.
 * Nothing rings and no email is sent: TWILIO_MODE and EMAIL_MODE are forced to capture.)
 *  - the end date: tomorrow to today + 14 (El Paso calendar); enforced when the call arrives, no cron
 *  - a row that can't be read (or hand-edited) is NOT closed; the line keeps answering
 *  - what the caller hears: opening in English then Spanish, the notice in both, the voicemail notices in both, the beep
 *  - messages are filed under "closed", en+es; daily limits apply; the phone_system switch still wins
 *  - set and clear: audited with ids and dates only, all four officers emailed; an expired row is cleared quietly
 */
import "./_load-env";
import assert from "node:assert/strict";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "../src/lib/db";
import { backgroundSettled } from "../src/lib/background";
import { addDaysToKey, siteDateKey } from "../src/lib/datetime";
import { emailDomain } from "../src/lib/site";
import { clearEmailOutbox, emailOutbox } from "../src/lib/email/send";
import { VoiceTwiml } from "../src/lib/twilio/twiml";
import { reachFrom } from "../src/lib/twilio/mode";
import { CLOSED_KEY, CLOSED_MAILBOX, CLOSED_MAX_DAYS, checkEndDate, closedRow, readClosed, spokenDay, untilOf } from "../src/lib/phone/closed-rules";
import { CLOSED_PATHS, closedOpening, closedVoicemail, closedVoicemailDone } from "../src/lib/phone/closed-call";
import { clearClosed, closedNow, closedView, setClosed } from "../src/lib/phone/closed";
import { restorePhoneSystem, savePhoneSystem, setPhoneSystem } from "./_phone-flag";
import { holdsPhoneNumber } from "./_no-numbers";
import { POST as voice } from "../src/app/api/twilio/voice/route";
import { POST as closedVoicemailRoute } from "../src/app/api/twilio/voice/closed/voicemail/route";
import { POST as closedDoneRoute } from "../src/app/api/twilio/voice/closed/voicemail/done/route";
import { POST as closedRecordingRoute } from "../src/app/api/twilio/voice/closed/voicemail/recording/route";

const HOEP = "+19155550100", FALLBACK = "+19155550149";
const SID = `AC${"8".repeat(32)}`, TOKEN = "closed-check-token", BASE = "https://hemoelpaso.org";
Object.assign(process.env, { TWILIO_ACCOUNT_SID: SID, TWILIO_AUTH_TOKEN: TOKEN, TWILIO_PHONE_NUMBER: HOEP, NEXT_PUBLIC_SITE_URL: BASE, PHONE_DATA_KEY: randomBytes(32).toString("hex") });
delete process.env.NEXT_PUBLIC_EMAIL_DOMAIN;

const startedAt = new Date();
const patients: string[] = [], callSids: string[] = [];
let rowBefore: Prisma.JsonValue | undefined;
let switchBefore: Awaited<ReturnType<typeof savePhoneSystem>>;
const NOON = new Date("2026-12-10T19:00:00Z"); // a Thursday, noon in El Paso (winter time)
const live = (extra: Record<string, string> = {}) => new VoiceTwiml(reachFrom({ TWILIO_MODE: "allowlist", TWILIO_DEV_ALLOWLIST: FALLBACK, ...extra }));

before(async () => {
  switchBefore = await savePhoneSystem();
  await setPhoneSystem(true);
  rowBefore = (await prisma.appSetting.findUnique({ where: { key: CLOSED_KEY } }))?.value;
  await prisma.appSetting.deleteMany({ where: { key: CLOSED_KEY } });
});
after(async () => {
  await restorePhoneSystem(switchBefore);
  await prisma.appSetting.deleteMany({ where: { key: CLOSED_KEY } });
  if (rowBefore !== undefined) await prisma.appSetting.create({ data: { key: CLOSED_KEY, value: rowBefore as Prisma.InputJsonValue } });
  await prisma.auditLog.deleteMany({ where: { OR: [{ resourceType: "PhoneClosed", createdAt: { gte: startedAt } }, { patientId: { in: patients } }] } });
  await prisma.phoneVoicemail.deleteMany({ where: { callSid: { in: callSids } } });
  await prisma.emailLog.deleteMany({ where: { sentAt: { gte: startedAt }, templateType: "ADMIN_CHANGE_NOTICE" } });
  await prisma.patient.deleteMany({ where: { id: { in: patients } } });
  await prisma.$disconnect();
});

const sign = (url: string, params: Record<string, string>) => createHmac("sha1", TOKEN).update(url + Object.keys(params).sort().map((k) => k + params[k]).join("")).digest("base64");
async function hit(handler: (r: NextRequest) => Promise<Response>, path: string, params: Record<string, string> = {}, mode: "allowlist" | "capture" = "capture") {
  const all = { AccountSid: SID, CallSid: `CA${randomUUID().replace(/-/g, "")}`, From: "+19155550177", ...params };
  const keep = process.env.TWILIO_MODE;
  process.env.TWILIO_MODE = mode; // allowlist only so that the TwiML holds <Record>; these routes ask the provider for nothing
  try {
    const res = await handler(new NextRequest(`${BASE}${path}`, {
      method: "POST", body: new URLSearchParams(all).toString(),
      headers: { "content-type": "application/x-www-form-urlencoded", "x-twilio-signature": sign(`${BASE}${path}`, all) },
    }));
    assert.equal(res.status, 200, path);
    return { text: await res.text(), callSid: all.CallSid };
  } finally {
    process.env.TWILIO_MODE = keep;
  }
}
const row = (callSid: string) => prisma.phoneVoicemail.findUnique({ where: { callSid } });
const setRow = (value: unknown) => prisma.appSetting.upsert({ where: { key: CLOSED_KEY }, create: { key: CLOSED_KEY, value: value as Prisma.InputJsonValue }, update: { value: value as Prisma.InputJsonValue } });
const noticeMails = () => emailOutbox().filter((m) => m.kind === "ADMIN_CHANGE_NOTICE");
const officers = ["president", "vicepresident", "secretary", "treasurer"].map((l) => `${l}@${emailDomain()}`).sort();
const order = (s: string, ...parts: string[]) => parts.map((p) => s.indexOf(p)).every((at, i, all) => at >= 0 && (i === 0 || at > all[i - 1]));

// ───────────────────────── the rules ─────────────────────────
test("the end date: tomorrow up to today + 14 days, El Paso calendar", () => {
  assert.equal(siteDateKey(NOON), "2026-12-10");
  assert.deepEqual(checkEndDate("2026-12-11", NOON), { ok: true, endDate: "2026-12-11" });
  assert.deepEqual(checkEndDate("2026-12-24", NOON), { ok: true, endDate: "2026-12-24" }, "today + 14 is the last allowed");
  assert.deepEqual([checkEndDate("2026-12-10", NOON), checkEndDate("2026-12-09", NOON)], [{ ok: false, error: "too_early" }, { ok: false, error: "too_early" }], "today is not allowed");
  assert.deepEqual(checkEndDate("2026-12-25", NOON), { ok: false, error: "too_late" });
  for (const bad of [undefined, null, "", "tomorrow", "2026-02-30", "2026-13-01", "2026-12-24T00:00:00Z", 20261224, {}]) assert.deepEqual(checkEndDate(bad, NOON), { ok: false, error: "bad_date" }, String(bad));
  // late evening in El Paso is already the next day in UTC: the calendar is El Paso's
  const lateEvening = new Date("2026-12-11T05:30:00Z"); // 22:30 on the 10th, El Paso
  assert.equal(siteDateKey(lateEvening), "2026-12-10");
  assert.equal(checkEndDate("2026-12-11", lateEvening).ok, true);
  assert.equal(CLOSED_MAX_DAYS, 14);
});

test("it ends by itself: decided when the call arrives, at midnight after the end date, summer or winter", () => {
  const row = closedRow("2026-12-12", "someone", NOON);
  assert.equal(row.until, "2026-12-13T07:00:00.000Z", "midnight El Paso (UTC-7) after the 12th");
  const at = (iso: string) => readClosed(row, new Date(iso)).state;
  assert.deepEqual([at("2026-12-10T19:00:00Z"), at("2026-12-13T06:59:59Z"), at("2026-12-13T07:00:00Z"), at("2026-12-20T00:00:00Z")], ["closed", "closed", "expired", "expired"]);
  // the clocks change on 1 November 2026: the day after the 31st starts at 06:00Z, the day after the 1st at 07:00Z
  assert.equal(untilOf("2026-10-31").toISOString(), "2026-11-01T06:00:00.000Z");
  assert.equal(untilOf("2026-11-01").toISOString(), "2026-11-02T07:00:00.000Z");
  assert.equal(untilOf("2027-03-13").toISOString(), "2027-03-14T07:00:00.000Z", "spring: the day after is only 23 hours long, but it starts at midnight");
  assert.deepEqual(readClosed(undefined, NOON), { state: "open" });
  assert.deepEqual(readClosed(null, NOON), { state: "open" });
});

test("a row that can't be read is never 'closed'", () => {
  const good = closedRow("2026-12-12", "x", NOON);
  const cases: unknown[] = [
    "closed", 5, [], {}, { ...good, endDate: "2026-02-30" }, { ...good, endDate: 20261212 }, { ...good, until: "2026-12-13" }, { ...good, until: "2027-12-13T07:00:00.000Z" },
    { ...good, setAt: "yesterday" }, { ...good, setById: 5 },
    // a hand-edited row can't push the end date past 14 days from when it was set, or put it in the past
    closedRow("2027-06-01", "x", NOON), { ...closedRow("2026-12-09", "x", NOON) },
  ];
  for (const c of cases) assert.deepEqual(readClosed(c, NOON), { state: "damaged" }, JSON.stringify(c));
  assert.deepEqual(readClosed(good, NOON), { state: "closed", endDate: "2026-12-12", until: new Date("2026-12-13T07:00:00.000Z"), setAt: NOON });
});

test("spoken dates: the calendar day, in each language, never shifted by a time zone", () => {
  assert.equal(spokenDay("2026-12-18", "en"), "Friday, December 18");
  assert.equal(spokenDay("2026-12-18", "es"), "viernes, 18 de diciembre");
  assert.equal(spokenDay("2027-01-01", "en"), "Friday, January 1");
});

// ───────────────────────── what the caller hears ─────────────────────────
test("closed call: opening in English then Spanish, the notice in both, then voicemail", () => {
  const xml = closedOpening(live(), "2026-12-18").toString();
  assert.ok(order(xml,
    "Thank you for calling", "9 1 1", "Gracias por llamar", "llame al 9 1 1",
    "We are not taking calls through Friday, December 18. To leave a message, stay on the line.",
    "No atenderemos llamadas hasta el viernes, 18 de diciembre, inclusive. Para dejar un mensaje, permanezca en la línea.",
    `<Redirect method="POST">${CLOSED_PATHS.voicemail}</Redirect>`), xml);
  assert.ok(!xml.includes("<Gather") && !xml.includes("<Dial") && !xml.includes("<Record"), "no menu, nobody rung, nothing recorded yet");
  assert.equal((xml.match(/<Say /g) ?? []).length, 6);
});

test("closed voicemail: the notices in both languages, the beep, 'we did not get a message'; over a limit it is told to call back", () => {
  const xml = closedVoicemail(live(), true).toString();
  assert.ok(order(xml, "It will be recorded.", "Su mensaje se grabará.", "<Record ", "We did not get a message", "No recibimos ningún mensaje", "<Hangup/>"), xml);
  assert.match(xml, new RegExp(`<Record [^>]*action="${CLOSED_PATHS.done}"[^>]*recordingStatusCallback="${CLOSED_PATHS.recording}"`));
  assert.ok(!xml.includes("Nobody can answer right now"), "the closed notice replaces the shared opening sentence");
  const over = closedVoicemail(live(), false).toString();
  assert.ok(over.includes("We cannot take your call right now") && !over.includes("<Record"));
  assert.ok(closedVoicemailDone(live(), "12").toString().includes("Your message was recorded") && closedVoicemailDone(live(), "1").toString().includes("We did not get a message"));
  assert.equal(closedVoicemail(new VoiceTwiml(reachFrom({ TWILIO_MODE: "capture" })), true).toString().includes("Test mode. No message is recorded."), true, "capture mode records nothing");
});

// ───────────────────────── the switch, stored ─────────────────────────
test("a person who can't be read as closed leaves the line open: unreadable database, slow database, damaged row", async () => {
  const quiet = console.error; const logged: string[] = [];
  console.error = (...a: unknown[]) => { logged.push(String(a[0])); };
  try {
    assert.deepEqual(await closedNow(NOON, async () => { throw new Error("db down"); }), { state: "open" });
    assert.deepEqual(await closedNow(NOON, () => new Promise(() => {}), 20), { state: "open" });
    assert.deepEqual(await closedNow(NOON, async () => ({ endDate: "nonsense" })), { state: "damaged" });
  } finally {
    console.error = quiet;
  }
  assert.equal(logged.filter((l) => /closed switch/.test(l)).length, 3, "each one is logged");
});

async function actor(name: string) {
  const p = await prisma.patient.create({ data: { email: `closed${Date.now()}.${name}@hemoelpaso.org`, role: "board", source: "web", contactProfile: { create: { firstName: name, lastName: "Closed" } } } });
  patients.push(p.id);
  return { id: p.id, name: `${name} Closed` };
}

test("set: end date checked, row and audit written, all four officers emailed in both languages", async () => {
  const who = await actor("Setter");
  clearEmailOutbox();
  const today = siteDateKey(new Date());
  for (const bad of [today, addDaysToKey(today, 15), "nope"]) assert.equal((await setClosed(who, bad)).ok, false, bad);
  await backgroundSettled();
  assert.equal(noticeMails().length, 0, "a refused change emails nobody");
  assert.equal(await prisma.appSetting.findUnique({ where: { key: CLOSED_KEY } }), null, "and stores nothing");

  const end = addDaysToKey(today, 3);
  assert.deepEqual(await setClosed(who, end), { ok: true });
  await backgroundSettled();
  const stored = await prisma.appSetting.findUnique({ where: { key: CLOSED_KEY } });
  assert.equal((stored!.value as { endDate: string }).endDate, end);
  assert.equal(stored!.updatedBy, who.id);
  assert.equal((await closedNow()).state, "closed");
  assert.deepEqual((await closedView()).state, "closed");

  const mails = noticeMails();
  assert.deepEqual(mails.map((m) => m.to).sort(), officers, "all four officers");
  assert.match(mails[0].html, /closed the phone line through/);
  assert.match(mails[0].html, /cerró la línea telefónica hasta el/);
  assert.ok(mails[0].html.includes(who.name) && mails[0].html.includes(spokenDay(end, "en")));

  const audit = await prisma.auditLog.findMany({ where: { action: "PHONE_CLOSED_SET", createdAt: { gte: startedAt } } });
  assert.equal(audit.length, 1);
  assert.deepEqual([audit[0].patientId, audit[0].resourceType, audit[0].changes], [who.id, "PhoneClosed", { endDate: end, previousEndDate: null }]);
});

test("changing the date is a set again: emailed, and the audit entry says what it replaced", async () => {
  const who = await actor("Changer");
  clearEmailOutbox();
  const today = siteDateKey(new Date());
  const before = (await closedView()).endDate;
  const end = addDaysToKey(today, 5);
  assert.equal((await setClosed(who, end)).ok, true);
  await backgroundSettled();
  assert.equal(noticeMails().length, 4);
  assert.match(noticeMails()[0].subject, /\(changed\) \/ .*\(cambió\)/);
  const audit = await prisma.auditLog.findFirst({ where: { action: "PHONE_CLOSED_SET", patientId: who.id } });
  assert.deepEqual(audit!.changes, { endDate: end, previousEndDate: before });
});

test("clear: the row goes, audited, all four officers emailed; clearing an expired or damaged row is quiet; nothing to clear is refused", async () => {
  const who = await actor("Clearer");
  clearEmailOutbox();
  assert.deepEqual(await clearClosed(who), { ok: true });
  await backgroundSettled();
  assert.equal(await prisma.appSetting.findUnique({ where: { key: CLOSED_KEY } }), null);
  assert.deepEqual(noticeMails().map((m) => m.to).sort(), officers);
  assert.match(noticeMails()[0].html, /reopened the phone line/);
  assert.match(noticeMails()[0].html, /volvió a abrir la línea telefónica/);
  const audit = await prisma.auditLog.findFirst({ where: { action: "PHONE_CLOSED_CLEARED", patientId: who.id } });
  assert.equal((audit!.changes as { was: string }).was, "closed");

  assert.deepEqual(await clearClosed(who), { ok: false, error: "not_closed" });

  // expired: a row set three days ago for yesterday
  clearEmailOutbox();
  const threeAgo = new Date(Date.now() - 3 * 864e5);
  await setRow(closedRow(addDaysToKey(siteDateKey(threeAgo), 1), null, threeAgo));
  assert.equal((await closedNow()).state, "expired");
  assert.equal((await closedView()).state, "expired");
  assert.deepEqual(await clearClosed(who), { ok: true });
  await setRow({ endDate: "garbage" });
  assert.equal((await closedView()).state, "damaged");
  assert.deepEqual(await clearClosed(who), { ok: true });
  await backgroundSettled();
  assert.equal(noticeMails().length, 0, "tidying a row that wasn't holding anything back emails nobody");
});

test("no audit row about the closed switch holds an email address or a phone number", async () => {
  const rows = await prisma.auditLog.findMany({ where: { resourceType: "PhoneClosed", createdAt: { gte: startedAt } } });
  assert.ok(rows.length >= 4);
  for (const r of rows) assert.ok(!holdsPhoneNumber(r) && !/@/.test(JSON.stringify(r.changes) + (r.details ?? "")), r.action);
});

// ───────────────────────── the line, end to end ─────────────────────────
test("the entry route: closed goes to the closed notice; open, expired, damaged and unreadable go to the menu as before", async () => {
  const who = await actor("Route");
  const end = addDaysToKey(siteDateKey(new Date()), 2);
  assert.equal((await setClosed(who, end)).ok, true);
  const closed = (await hit(voice, "/api/twilio/voice")).text;
  assert.ok(closed.includes("We are not taking calls through") && closed.includes(CLOSED_PATHS.voicemail) && !closed.includes("<Gather"), closed);

  await clearClosed(who);
  assert.equal((await hit(voice, "/api/twilio/voice")).text, readFileSync("scripts/fixtures/phone-fixed/greeting-1.xml", "utf8"), "open: the menu, byte for byte as before");

  const threeAgo = new Date(Date.now() - 3 * 864e5);
  await setRow(closedRow(addDaysToKey(siteDateKey(threeAgo), 1), null, threeAgo));
  assert.match((await hit(voice, "/api/twilio/voice")).text, /<Gather[^>]*menu\?try=1/, "an expired row no longer counts: nothing ran to switch it off");

  await setRow({ endDate: addDaysToKey(siteDateKey(new Date()), 60), until: "x", setAt: "y", setById: null });
  const quiet = console.error; console.error = () => {};
  try { assert.match((await hit(voice, "/api/twilio/voice")).text, /<Gather[^>]*menu\?try=1/, "damaged: not closed"); } finally { console.error = quiet; }
  await prisma.appSetting.deleteMany({ where: { key: CLOSED_KEY } });
});

test("the phone_system switch still wins: while it is off the fallback is rung, closed or not", async () => {
  const who = await actor("Off");
  process.env.TWILIO_FALLBACK_NUMBER = FALLBACK;
  assert.equal((await setClosed(who, addDaysToKey(siteDateKey(new Date()), 2))).ok, true);
  await setPhoneSystem(false);
  try {
    const xml = (await hit(voice, "/api/twilio/voice", {}, "capture")).text;
    assert.ok(!xml.includes("We are not taking calls through") && !xml.includes("voicemail"), xml);
    assert.match((await hit(closedVoicemailRoute, CLOSED_PATHS.voicemail)).text, /cannot take your call/, "and no message is taken");
  } finally {
    delete process.env.TWILIO_FALLBACK_NUMBER;
    await setPhoneSystem(true);
    await clearClosed(who);
    await backgroundSettled();
  }
});

test("messages taken while closed are filed under 'closed', en+es, no menu version; the recording callback keeps them", async () => {
  const offered = await hit(closedVoicemailRoute, CLOSED_PATHS.voicemail, {}, "allowlist");
  callSids.push(offered.callSid);
  assert.match(offered.text, /<Record [^>]*closed\/voicemail\/done/);
  assert.ok(order(offered.text, "It will be recorded.", "Su mensaje se grabará.", "<Record "));
  const r = await row(offered.callSid);
  assert.deepEqual([r!.mailbox, r!.language, r!.menuVersionId, r!.status], [CLOSED_MAILBOX, "en+es", null, "pending"]);

  assert.match((await hit(closedDoneRoute, CLOSED_PATHS.done, { CallSid: offered.callSid, RecordingDuration: "12" })).text, /Your message was recorded[\s\S]*Su mensaje quedó grabado/);
  assert.match((await hit(closedDoneRoute, CLOSED_PATHS.done, { CallSid: offered.callSid, RecordingDuration: "0" })).text, /We did not get a message[\s\S]*No recibimos ningún mensaje/);
  // a recording whose row was never saved is still kept, under the same tag
  const lost = `CA${randomBytes(16).toString("hex")}`; callSids.push(lost);
  const cb = await hit(closedRecordingRoute, CLOSED_PATHS.recording, { CallSid: lost, RecordingSid: `RE${randomBytes(16).toString("hex")}`, RecordingStatus: "completed", RecordingDuration: "12" });
  assert.ok(cb.text.endsWith("<Response></Response>"));
  const k = await row(lost);
  assert.deepEqual([k!.mailbox, k!.language, k!.menuVersionId], [CLOSED_MAILBOX, "en+es", null]);
  clearEmailOutbox();
});

test("the daily limits apply to closed messages like any other", async () => {
  const { VOICEMAIL_DAILY_LIMIT } = await import("../src/lib/phone/definitions");
  const from = "+19155550188";
  await prisma.phoneVoicemail.deleteMany({ where: { callSid: { in: callSids } } });
  for (let i = 0; i < VOICEMAIL_DAILY_LIMIT; i++) {
    const r = await hit(closedVoicemailRoute, CLOSED_PATHS.voicemail, { From: from }, "allowlist");
    callSids.push(r.callSid);
    assert.match(r.text, /<Record /, `message ${i + 1}`);
  }
  const over = await hit(closedVoicemailRoute, CLOSED_PATHS.voicemail, { From: from }, "allowlist");
  callSids.push(over.callSid);
  assert.match(over.text, /cannot take your call/);
  assert.equal(await row(over.callSid), null);
});

// ───────────────────────── who ─────────────────────────
test("the closed route and the settings page are for admin@, the President and the Vice President, and check first", () => {
  const route = readFileSync("src/app/api/admin/settings/phone-closed/route.ts", "utf8");
  const handlers = Array.from(route.matchAll(/export async function (GET|PUT|DELETE)/g));
  assert.equal(handlers.length, 3);
  for (const h of handlers) {
    const body = route.slice(h.index!);
    const guard = /requireAnyPermission\(\["canManagePhoneRouting", "canSwapPhoneDuty"\]\)/.exec(body);
    assert.ok(guard && guard.index < 220, h[1]);
  }
  assert.ok(!/requirePermission\(/.test(route));
  assert.match(readFileSync("src/app/admin/settings/phone/page.tsx", "utf8"), /!canManage && !admin\.can\("canSwapPhoneDuty"\)\) redirect/);
});
