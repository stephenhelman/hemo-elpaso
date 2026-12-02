/**
 * Backfill: when the person on duty doesn't take the call, backups are rung one at a time before voicemail, and limits keep
 * one caller from ringing board members' phones over and over. Run: npm run check:phone-backfill
 * (db-guard refuses production; DEV database; every row it writes is removed and the settings are put back afterwards.
 * Nothing rings and no email is sent: TWILIO_MODE and EMAIL_MODE are forced to capture.)
 *  - every leg path as TwiML: duty answers, duty then a backup, all decline, the wait used up mid-chain, ineligible backups
 *    skipped, an ineligible duty person, a closed line, an empty list, an address that was changed or copied
 *  - rotation: advances only when a call enters tier 2, atomically
 *  - ring limits: per caller, hidden callers, the day's legs, and counters that never hold a number
 *  - backup lists: validations, audit with ids, four officers emailed, no-change sends nothing, duty and backups exclude
 *    each other under a lock, a merge moves them
 *  - the preflight lists backups and marks a line structural only when nobody could ever ring
 */
import "./_load-env";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import type { Prisma } from "@prisma/client";
import { prisma } from "../src/lib/db";
import { backgroundSettled } from "../src/lib/background";
import { emailDomain } from "../src/lib/site";
import { clearEmailOutbox, emailOutbox } from "../src/lib/email/send";
import { VoiceTwiml } from "../src/lib/twilio/twiml";
import { reachFrom } from "../src/lib/twilio/mode";
import { PLEDGE_VERSION } from "../src/content/legal/pledge";
import type { MenuDefinition } from "../src/lib/phone/menu/definition";
import { BACKUP, MENU_BACKUPS_KEY, backupsInput, readBackups, rotated } from "../src/lib/phone/menu/backups";
import { MENU_DUTY_KEY, MENU_HOURS_KEY } from "../src/lib/phone/menu/lines";
import { setLineBackups } from "../src/lib/phone/menu/backup-service";
import { setLineDuty } from "../src/lib/phone/menu/line-service";
import { repointBackups } from "../src/lib/phone/menu/backup-merge";
import { notifyMenuBackups, notifyMenuDecision, notifyMenuDuty, notifyMenuHours, notifyMenuRolledBack, notifyMenuSubmitted, readSwitch, switchLine } from "../src/lib/phone/menu/notify";
import { MENU_V2_KEY, menuV2Row } from "../src/lib/phone/menu-v2-rules";
import { ROUTING_KEY } from "../src/lib/phone/store";
import { newCallToken } from "../src/lib/phone/v2/token";
import { readRingState, signRingState, listStamp } from "../src/lib/phone/v2/ring-state";
import { advanceRotation } from "../src/lib/phone/v2/rotation";
import { inspectLine, openRing, resolveTarget, ringDeps } from "../src/lib/phone/v2/ring";
import { preflight } from "../src/lib/phone/v2/preflight";
import { V2_PATHS, dialResultStep, optionStep, v2Deps, type V2Deps, type V2Request } from "../src/lib/phone/v2/steps";
import { RING_LIMITS, admitRing, ringLimitCounts, runRingLimitRetention, takeLeg } from "../src/lib/phone/ring-limits";
import { callerHash } from "../src/lib/phone/caller";
import { PROMPT_TEXT } from "../src/lib/phone/prompts";
import { holdsPhoneNumber } from "./_no-numbers";

const HOEP = "+19155550100", FALLBACK = "+19155550149";
const SID = `AC${"8".repeat(32)}`, AUTH = "backfill-check-token", BASE = "https://hemoelpaso.org";
Object.assign(process.env, { TWILIO_ACCOUNT_SID: SID, TWILIO_AUTH_TOKEN: AUTH, TWILIO_PHONE_NUMBER: HOEP, NEXT_PUBLIC_SITE_URL: BASE, PHONE_DATA_KEY: randomBytes(32).toString("hex") });
delete process.env.NEXT_PUBLIC_EMAIL_DOMAIN;

const NOW = new Date("2026-12-10T19:00:00Z"); // a Thursday, noon in El Paso
const FROM_TEST = new Date("2026-12-09T00:00:00Z"); // every row this check writes is at or after this; real traffic on the dev database is not
const VID = "11111111-1111-4111-8111-111111111111";
const HOLD_EN = "Please stay on the line while we try to reach someone.";
const HOLD_ES = "Por favor, permanezca en la línea mientras intentamos comunicarle con alguien.";
const tag = `bf${Date.now().toString(36)}`; // letters and digits mixed: never read as a phone number
const startedAt = new Date();
const patients: string[] = [];
const KEYS = [ROUTING_KEY, MENU_DUTY_KEY, MENU_HOURS_KEY, MENU_BACKUPS_KEY, MENU_V2_KEY];
let stored: { key: string; value: Prisma.JsonValue }[] = [];
let savedRing: Prisma.PhoneRingAttemptCreateManyInput[] = [];

interface Who { id: string; number: string; numberId: string }
const P: Record<string, Who> = {};
const numbers: { id: string; ownerId: string; number: string; addedAt: string; verifiedAt: string | null; challenge: null }[] = [];
let counter = 0;

async function person(name: string, o: { board?: boolean; en?: boolean; es?: boolean; pledge?: boolean; available?: boolean; number?: boolean; hours?: unknown } = {}): Promise<Who> {
  const { board = true, en = true, es = true, pledge = true, available = true, number = true, hours = null } = o;
  const p = await prisma.patient.create({
    data: { email: `${tag}.${name}@hemoelpaso.org`, role: "board", source: "web", contactProfile: { create: { firstName: name, lastName: tag } }, ...(board ? { boardRoles: { create: [{ role: "SECRETARY", assignedBy: "test" }] } } : {}) },
  });
  patients.push(p.id);
  await prisma.phoneMember.create({ data: { patientId: p.id, speaksEn: en, speaksEs: es, available, hours: (hours ?? undefined) as Prisma.InputJsonValue | undefined } });
  if (pledge) await prisma.confidentialityPledge.create({ data: { patientId: p.id, version: PLEDGE_VERSION, language: "en", signedName: name, personName: tag } });
  const n = { id: `n_${name}`, ownerId: p.id, number: `+1915555${String(200 + ++counter).padStart(4, "0")}`, addedAt: "x", verifiedAt: number ? "2026-11-01T00:00:00.000Z" : null, challenge: null };
  numbers.push(n);
  return { id: p.id, number: n.number, numberId: n.id };
}
const saveRouting = () => prisma.appSetting.upsert({
  where: { key: ROUTING_KEY }, create: { key: ROUTING_KEY, value: { numbers, options: {} } as unknown as Prisma.InputJsonValue }, update: { value: { numbers, options: {} } as unknown as Prisma.InputJsonValue },
});
const setRow = (key: string, value: unknown) => prisma.appSetting.upsert({ where: { key }, create: { key, value: value as Prisma.InputJsonValue }, update: { value: value as Prisma.InputJsonValue } });
const lines = (opts: { duty?: unknown; hours?: unknown; backups?: unknown }) => Promise.all([
  opts.duty === undefined ? prisma.appSetting.deleteMany({ where: { key: MENU_DUTY_KEY } }) : setRow(MENU_DUTY_KEY, opts.duty),
  opts.hours === undefined ? prisma.appSetting.deleteMany({ where: { key: MENU_HOURS_KEY } }) : setRow(MENU_HOURS_KEY, opts.hours),
  opts.backups === undefined ? prisma.appSetting.deleteMany({ where: { key: MENU_BACKUPS_KEY } }) : setRow(MENU_BACKUPS_KEY, opts.backups),
]);
/** P.duty on duty for events, in both languages, and these backups. The rotation is left where it is. */
const list = (backups: Who[] = [], lang: "en" | "es" = "en") => lines({ duty: { events: { en: P.duty.numberId, es: P.duty.numberId } }, backups: backups.length ? { events: { [lang]: backups.map((b) => b.id) } } : undefined });
/** The same, with the rotation back at its start. */
const usual = async (backups: Who[] = [], lang: "en" | "es" = "en") => { await prisma.phoneBackupRotation.deleteMany({ where: { optionId: { in: ["events", "plain"] } } }); await list(backups, lang); };
const clearRing = () => prisma.phoneRingAttempt.deleteMany({ where: { createdAt: { gte: FROM_TEST } } });

before(async () => {
  stored = await prisma.appSetting.findMany({ where: { key: { in: KEYS } }, select: { key: true, value: true } });
  savedRing = await prisma.phoneRingAttempt.findMany(); // the retention test deletes by age: whatever was here is put back
  await clearRing();
  await prisma.phoneBackupRotation.deleteMany({ where: { optionId: { in: ["events", "plain"] } } });
  P.admin = await person("Admin", { board: false });
  P.duty = await person("Duty");
  for (const k of [1, 2, 3, 4, 5, 6]) P[`b${k}`] = await person(`B${k}`);
  P.noPledge = await person("NoPledge", { pledge: false });
  P.off = await person("Off", { available: false });
  P.hours = await person("Hours", { hours: { days: [0], start: "09:00", end: "17:00" } });
  P.gone = await person("Gone", { board: false });
  P.noNumber = await person("NoNumber", { number: false });
  P.enOnly = await person("EnOnly", { es: false });
  P.esOnly = await person("EsOnly", { en: false });
  await saveRouting();
});
after(async () => {
  await prisma.phoneRingAttempt.deleteMany({});
  if (savedRing.length) await prisma.phoneRingAttempt.createMany({ data: savedRing, skipDuplicates: true });
  await prisma.phoneBackupRotation.deleteMany({ where: { optionId: { in: ["events", "plain"] } } });
  await prisma.appSetting.deleteMany({ where: { key: { in: KEYS } } });
  for (const row of stored) await prisma.appSetting.create({ data: { key: row.key, value: row.value as Prisma.InputJsonValue } });
  await prisma.auditLog.deleteMany({ where: { OR: [{ patientId: { in: patients } }, { resourceType: "PhoneMenuLine", createdAt: { gte: startedAt } }] } });
  await prisma.emailLog.deleteMany({ where: { sentAt: { gte: startedAt }, templateType: "ADMIN_CHANGE_NOTICE" } });
  // pledges outlive their record: removed by hand (found by the tag when the record is already gone)
  await prisma.confidentialityPledge.deleteMany({ where: { OR: [{ patientId: { in: patients } }, { personName: { contains: tag } }] } });
  await prisma.patient.deleteMany({ where: { id: { in: patients } } });
  await prisma.$disconnect();
});

// ── a menu and the steps, with the database for who to ring and fakes for everything else ───────────────────────
const ring = (id: string) => ({
  id, type: "ring" as const,
  en: { label: `${id} en`, menuText: `For ${id}`, screen: { en: `for the ${id} line`, es: `para la línea ${id}` } },
  es: { label: `${id} es`, menuText: `Para ${id}`, screen: { en: `for the ${id} line`, es: `para la línea ${id}` } },
});
const MENU: MenuDefinition = {
  schema: 1,
  options: [ring("events"), ring("plain"), { id: "leave", type: "voicemail", en: { label: "Leave", menuText: "To leave a message" }, es: { label: "Dejar", menuText: "Para dejar un mensaje" } }],
};
const allowlist = () => numbers.map((n) => n.number).join(",");
const live = () => new VoiceTwiml(reachFrom({ TWILIO_MODE: "allowlist", TWILIO_DEV_ALLOWLIST: `${FALLBACK},${allowlist()}` }));
const sid = () => `CA${randomUUID().replace(/-/g, "")}`;
function deps(over: Partial<V2Deps> = {}): V2Deps {
  return {
    ...v2Deps(),
    loadMenu: async () => MENU, phoneOn: async () => true, fallback: () => FALLBACK, offer: async () => true, report: async () => "stored" as const, answerer: async () => ["en", "es"] as const,
    admit: async () => "ok" as const, takeLeg: async () => true, // the real limits have their own tests below
    ...over,
  };
}
const token = (now: Date = NOW) => newCallToken(VID, AUTH, now);
const at = (secs: number) => new Date(NOW.getTime() + secs * 1000);
const req = (query: Record<string, string>, params: Record<string, string>, now: Date = NOW): V2Request => ({
  params: { From: "+19155550177", ...params }, query: new URLSearchParams(query), authToken: AUTH, callerId: HOEP, twiml: live, now,
});
const decode = (s: string | undefined) => (s ?? "").replace(/&amp;/g, "&");
const says = (xml: string) => Array.from(xml.matchAll(/<Say[^>]*>([^<]*)<\/Say>/g)).map((m) => m[1]);
interface Dial { to: string; timeout: number; action: string; g: string | null; screen: string }
function dial(xml: string): Dial | null {
  const to = />(\+\d+)<\/Number>/.exec(xml)?.[1];
  if (!to) return null;
  const action = decode(/<Dial[^>]* action="([^"]+)"/.exec(xml)?.[1]);
  return { to, timeout: Number(/<Dial[^>]* timeout="(\d+)"/.exec(xml)?.[1]), action, g: new URL(action, BASE).searchParams.get("g"), screen: decode(/<Number url="([^"]+)"/.exec(xml)?.[1]) };
}
const isVoicemail = (xml: string) => xml.includes(`<Redirect method="POST">${V2_PATHS.voicemail}?`) && !xml.includes("<Dial");
const who = (n: string) => Object.entries(P).find(([, v]) => v.number === n)?.[0] ?? n;

/** The caller picks key 1 (events) in a language: the first thing the line does. */
async function start(d: V2Deps, language: "en" | "es" = "en", callSid = sid(), from = "+19155550177", now = NOW, digit = "1") {
  const xml = (await optionStep(req({ m: token(now), l: language, k: "", r: "1", n: "1" }, { Digits: digit, CallSid: callSid, From: from }, now), d)).toString();
  return { xml, callSid, language, d: dial(xml) };
}
/** The leg that was dialled was not taken, `secs` after the call began. */
async function nextAfter(prev: { callSid: string; language: "en" | "es"; d: Dial | null }, secs: number, d: V2Deps, params: Record<string, string> = {}) {
  assert.ok(prev.d, "there was a leg to follow");
  const q = new URL(prev.d!.action, BASE).searchParams;
  const xml = (await dialResultStep(req(Object.fromEntries(q), { CallSid: prev.callSid, DialCallStatus: "no-answer", ...params }, at(secs)), d)).toString();
  return { xml, callSid: prev.callSid, language: prev.language, d: dial(xml) };
}

// ───────────────────────── the rules ─────────────────────────
test("the numbers: 65 seconds, 20 for the person on duty, up to 3 backups at 15, a leg needs 8 s of its own ring time, 6 may be listed", () => {
  assert.deepEqual([BACKUP.budgetSeconds, BACKUP.tier1Seconds, BACKUP.tier2Seconds, BACKUP.rung, BACKUP.minLegSeconds, BACKUP.holdSeconds, BACKUP.listed], [65, 20, 15, 3, 8, 3, 6]);
  assert.deepEqual([RING_LIMITS.callerPerDay, RING_LIMITS.hiddenPerDay, RING_LIMITS.legsPerDay], [3, 10, 100]);
});

test("a stored list: read as stored; anything unreadable means no backups, never somebody else", () => {
  const ok = { events: { en: ["a", "b"] } };
  assert.deepEqual(readBackups(ok, "events", "en"), { ids: ["a", "b"], damaged: false });
  assert.deepEqual(readBackups(ok, "events", "es"), { ids: [], damaged: false });
  assert.deepEqual(readBackups(undefined, "events", "en"), { ids: [], damaged: false });
  for (const bad of ["x", [1], { events: "x" }, { events: { en: "a" } }, { events: { en: ["a", "a"] } }, { events: { en: [1] } }, { events: { en: ["1", "2", "3", "4", "5", "6", "7"] } }]) {
    assert.deepEqual(readBackups(bad, "events", "en"), { ids: [], damaged: true }, JSON.stringify(bad));
  }
  assert.deepEqual(rotated(["a", "b", "c"], 0), ["a", "b", "c"]);
  assert.deepEqual(rotated(["a", "b", "c"], 1), ["b", "c", "a"]);
  assert.deepEqual(rotated(["a", "b", "c"], 7), ["b", "c", "a"]);
  assert.deepEqual(rotated([], 3), []);
  assert.equal(backupsInput({ optionId: "events", language: "en" }), "bad_request");
  assert.equal(backupsInput({ optionId: "events", language: "fr", backups: [] }), "bad_request");
  assert.equal(backupsInput({ optionId: "events", language: "en", backups: ["a", "a"] }), "duplicate");
  assert.equal(backupsInput({ optionId: "events", language: "en", backups: ["1", "2", "3", "4", "5", "6", "7"] }), "too_many");
});

test("the state of a chain is signed, and tied to its call, line and language", () => {
  const s = { tier: 2 as const, next: 1, rung: 1, start: 2, startedAt: 1_800_000_000, stamp: listStamp(["a", "b"]) };
  const bind = { callSid: "CA" + "1".repeat(32), optionId: "events", language: "en" };
  const g = signRingState(s, bind, AUTH);
  assert.deepEqual(readRingState(g, bind, AUTH), s);
  assert.equal(readRingState(g, { ...bind, callSid: "CA" + "2".repeat(32) }, AUTH), null, "another call");
  assert.equal(readRingState(g, { ...bind, optionId: "plain" }, AUTH), null, "another line");
  assert.equal(readRingState(g, { ...bind, language: "es" }, AUTH), null, "another language");
  assert.equal(readRingState(g, bind, "another-token"), null, "another key");
  assert.equal(readRingState(g.replace(/^2\.1\.1/, "2.0.0"), bind, AUTH), null, "a changed field");
  assert.equal(readRingState(null, bind, AUTH), null);
  assert.equal(readRingState("junk", bind, AUTH), null);
  assert.ok(/^[12]\.\d+\.\d\.\d+\.\d{10}\.[0-9a-f]{8}\.[A-Za-z0-9_-]{43}$/.test(g), "integers, a fingerprint and a mac: nothing about anybody");
});

// ───────────────────────── every leg path ─────────────────────────
test("the person on duty is rung first, for 20 seconds; the screen address is today's; the result carries the chain's state", async () => {
  await usual([P.b1]);
  const r = await start(deps());
  assert.deepEqual([r.d?.to, r.d?.timeout], [P.duty.number, 20]);
  assert.ok(r.xml.includes('answerOnBridge="true"') && !says(r.xml).length, "no words before the first leg");
  const screen = new URL(r.d!.screen, BASE).searchParams;
  assert.deepEqual(Array.from(screen.keys()).sort(), ["l", "m", "o"], "screening is exactly as before: no chain state in it");
  assert.ok(r.d!.g, "the result address carries g");
  assert.equal(readRingState(r.d!.g, { callSid: r.callSid, optionId: "events", language: "en" }, AUTH)?.tier, 1);
});

test("duty answers: the call is connected and nothing more is rung", async () => {
  await usual([P.b1, P.b2]);
  const r = await start(deps());
  const xml = (await dialResultStep(req(Object.fromEntries(new URL(r.d!.action, BASE).searchParams), { CallSid: r.callSid, DialBridged: "true", DialCallStatus: "completed" }, at(30)), deps())).toString();
  assert.ok(xml.includes("<Hangup/>") && !xml.includes("<Dial"));
  // a phone answered without pressing 1 is NOT an answer
  const second = await nextAfter(r, 40, deps(), { DialCallStatus: "completed" });
  assert.equal(second.d?.to, P.b1.number);
});

test("duty declines, then backup 2 answers: one hold line, then each backup for 15 seconds, in the stored order from the rotation start", async () => {
  await prisma.phoneBackupRotation.deleteMany({ where: { optionId: "events" } });
  await usual([P.b1, P.b2, P.b3]);
  const d = deps();
  const first = await start(d);
  const one = await nextAfter(first, 22, d);
  assert.deepEqual(says(one.xml), [HOLD_EN], "said once, before the first backup");
  assert.deepEqual([one.d?.to, one.d?.timeout], [P.b1.number, 15]);
  assert.equal(new URL(one.d!.screen, BASE).searchParams.get("g"), null, "screening carries no chain state");
  const two = await nextAfter(one, 38, d);
  assert.deepEqual(says(two.xml), [], "no hold line between backups");
  assert.deepEqual([two.d?.to, two.d?.timeout], [P.b2.number, 15]);
  const answered = (await dialResultStep(req(Object.fromEntries(new URL(two.d!.action, BASE).searchParams), { CallSid: two.callSid, DialBridged: "true" }, at(45)), d)).toString();
  assert.ok(answered.includes("<Hangup/>"));
});

test("a Spanish caller hears the hold line in Spanish", async () => {
  await usual([P.b1], "es");
  const d = deps();
  const first = await start(d, "es");
  const one = await nextAfter(first, 22, d);
  assert.deepEqual(says(one.xml), [HOLD_ES]);
  assert.equal(one.d?.to, P.b1.number);
  assert.equal(PROMPT_TEXT.backup_hold.en, HOLD_EN);
  assert.equal(PROMPT_TEXT.backup_hold.es, HOLD_ES);
});

test("all decline: three backups at most, then voicemail with the same ids and no chain state, and no hold line after the last", async () => {
  await prisma.phoneBackupRotation.deleteMany({ where: { optionId: "events" } });
  await usual([P.b1, P.b2, P.b3, P.b4, P.b5]);
  const d = deps();
  let leg = await start(d);
  const rung: string[] = [];
  for (const secs of [21, 37, 53]) {
    leg = await nextAfter(leg, secs, d);
    assert.ok(leg.d, `a leg at ${secs}`);
    rung.push(leg.d!.to);
  }
  assert.deepEqual(rung, [P.b1.number, P.b2.number, P.b3.number], "three backups, in order");
  const end = await nextAfter(leg, 60, d);
  assert.ok(isVoicemail(end.xml) && !says(end.xml).length);
  const to = new URL(decode(/<Redirect method="POST">([^<]+)</.exec(end.xml)![1]), BASE).searchParams;
  assert.deepEqual(Array.from(to.keys()).sort(), ["l", "m", "o"]);
  assert.equal(to.get("o"), "events");
});

test("the wait: a leg starts only when its OWN ring time, min(15, time left less the hold line when it is said), is at least 8 s; a leg that has begun is never cut", async () => {
  await usual([P.b1, P.b2, P.b3]);
  const d = deps();
  const first = await start(d);
  const early = await nextAfter(first, 21, d);
  const mid = await nextAfter(early, 36, d);
  // a backup after a backup: no hold line, so the time left is the ring time (up to 15)
  const cases: [number, number | null][] = [[40, 15], [50, 15], [51, 14], [53, 12], [56, 9], [57, 8], [58, null], [64, null]];
  for (const [secs, timeout] of cases) {
    const r = await nextAfter(mid, secs, d);
    if (timeout === null) assert.ok(isVoicemail(r.xml), `at ${secs} s: voicemail`);
    else assert.deepEqual([r.d?.to, r.d?.timeout, says(r.xml)], [P.b3.number, timeout, []], `at ${secs} s`);
  }
  // the first backup, after the person on duty: the hold line (3 s) comes off the time left
  for (const [secs, timeout] of [[30, 15], [47, 15], [50, 12], [53, 9], [54, 8]] as const) {
    const r = await nextAfter(first, secs, d);
    // (each of these is a new entry to tier 2, so the rotation moves: which backup is first is not what is checked)
    assert.deepEqual([[P.b1.number, P.b2.number, P.b3.number].includes(r.d?.to ?? ""), r.d?.timeout, says(r.xml)], [true, timeout, [HOLD_EN]], `after the duty person, at ${secs} s`);
  }
  for (const secs of [55, 59, 64]) assert.ok(isVoicemail((await nextAfter(first, secs, d)).xml), `after the duty person, at ${secs} s: voicemail, and no hold line`);
  assert.ok(!says((await nextAfter(first, 55, d)).xml).length);
});

test("a backup that is not eligible is skipped, not rung, and does not count toward the three", async () => {
  const gone = [P.noPledge, P.off, P.hours, P.noNumber, P.enOnly];
  void gone;
  await usual([P.noPledge, P.off, P.hours, P.noNumber, P.enOnly, P.b1], "es");
  const d = deps();
  const first = await start(d, "es");
  const one = await nextAfter(first, 21, d);
  assert.equal(one.d?.to, P.b1.number, "the first leg is the only eligible one");
  const none = await nextAfter(one, 36, d);
  assert.ok(isVoicemail(none.xml), "nobody else");
  // the same list for an English caller: the Spanish-only and English-only people differ by side
  await usual([P.esOnly, P.enOnly, P.b2]);
  const en = await start(d, "en");
  const second = await nextAfter(en, 21, d);
  assert.equal(second.d?.to, P.enOnly.number, "English-only speaks English");
  const third = await nextAfter(second, 36, d);
  assert.equal(third.d?.to, P.b2.number, "Spanish-only is skipped for an English caller");
  // the person on duty is never rung as their own backup
  await lines({ duty: { events: { en: P.duty.numberId, es: P.duty.numberId } }, backups: { events: { en: [P.duty.id, P.b1.id] } } });
  const x = await nextAfter(await start(d), 21, d);
  assert.equal(x.d?.to, P.b1.number);
  const insp = await inspectLine("events", "en", NOW);
  assert.deepEqual(insp.backups.map((b) => [b.would, b.why]), [[false, "is_duty"], [true, null]]);
});

test("each reason a backup is skipped, as the panel words it", async () => {
  await usual([P.noPledge, P.off, P.hours, P.noNumber, P.enOnly, P.b1], "es");
  const insp = await inspectLine("events", "es", NOW);
  assert.deepEqual(insp.backups.map((b) => b.why), ["no_pledge", "switched_off", "outside_hours", "no_number", "language", null]);
  await lines({ duty: { events: { en: P.duty.numberId, es: P.duty.numberId } }, backups: { events: { en: [P.gone.id] } } });
  assert.equal((await inspectLine("events", "en", NOW)).backups[0].why, "not_board");
});

test("an ineligible duty person goes straight to the backups, with the hold line", async () => {
  await prisma.phoneBackupRotation.deleteMany({ where: { optionId: "events" } });
  await lines({ duty: { events: { en: P.noPledge.numberId, es: P.noPledge.numberId } }, backups: { events: { en: [P.b1.id, P.b2.id] } } });
  const d = deps();
  const r = await start(d);
  assert.deepEqual(says(r.xml), [HOLD_EN]);
  assert.deepEqual([r.d?.to, r.d?.timeout], [P.b1.number, 15]);
  const state = readRingState(r.d!.g, { callSid: r.callSid, optionId: "events", language: "en" }, AUTH)!;
  assert.deepEqual([state.tier, state.rung], [2, 1]);
  const more = await nextAfter(r, 18, d);
  assert.deepEqual([says(more.xml), more.d?.to], [[], P.b2.number], "the hold line was already said");
  // no backups either: voicemail, as before
  await lines({ duty: { events: { en: P.noPledge.numberId, es: P.noPledge.numberId } } });
  assert.ok(isVoicemail((await start(d)).xml));
  // a line nobody is assigned to at all, with a backup: the backup is rung
  await lines({ backups: { plain: { en: [P.b3.id] } } });
  const none = await start(d, "en", sid(), "+19155550177", NOW, "2");
  assert.deepEqual([says(none.xml), none.d?.to], [[HOLD_EN], P.b3.number]);
});

test("a line closed by its own hours, or whose hours can't be read, rings nobody: no duty, no backup", async () => {
  const sunday = { days: [0], start: "09:00", end: "17:00" };
  await lines({ duty: { events: { en: P.duty.numberId } }, hours: { events: { en: sunday } }, backups: { events: { en: [P.b1.id] } } });
  const d = deps();
  assert.ok(isVoicemail((await start(d)).xml));
  assert.deepEqual(await resolveTarget("events", "en", NOW), { candidates: [], why: "closed" });
  // the same with nobody on duty: the hours still close it
  await lines({ hours: { events: { en: sunday } }, backups: { events: { en: [P.b1.id] } } });
  assert.ok(isVoicemail((await start(d)).xml));
  await lines({ duty: { events: { en: P.duty.numberId } }, hours: { events: { en: { days: [], start: "x", end: "y" } } }, backups: { events: { en: [P.b1.id] } } });
  assert.ok(isVoicemail((await start(d)).xml));
  assert.equal((await resolveTarget("events", "en", NOW)).why, "hours_unreadable");
  // and the other language of the same line is open
  await lines({ duty: { events: { en: P.duty.numberId, es: P.duty.numberId } }, hours: { events: { en: sunday } }, backups: { events: { es: [P.b1.id] } } });
  assert.equal((await start(d, "es")).d?.to, P.duty.number);
});

test("no backups listed: the person on duty, then voicemail, with no hold line", async () => {
  await usual([]);
  const d = deps();
  const first = await start(d);
  assert.equal(first.d?.to, P.duty.number);
  const end = await nextAfter(first, 21, d);
  assert.ok(isVoicemail(end.xml) && !says(end.xml).length);
  assert.deepEqual((await resolveTarget("events", "en", NOW)).candidates.map((c) => c.tier), [1]);
});

test("backups ring their OWN chosen number; duty rings the assigned one", async () => {
  const mine = await prisma.phoneMember.findUniqueOrThrow({ where: { patientId: P.b1.id } });
  const other = { id: "n_b1_second", ownerId: P.b1.id, number: "+19155550299", addedAt: "x", verifiedAt: "2026-11-02T00:00:00.000Z", challenge: null };
  numbers.push(other);
  await saveRouting();
  try {
    await usual([P.b1]);
    const d = deps();
    const one = await nextAfter(await start(d), 21, d);
    assert.equal(one.d?.to, other.number, "no choice made: their newest verified number");
    await prisma.phoneMember.update({ where: { patientId: P.b1.id }, data: { ringNumberId: P.b1.numberId } });
    const two = await nextAfter(await start(d), 21, d);
    assert.equal(two.d?.to, P.b1.number, "the one they chose on My phone");
    assert.equal((await start(d)).d?.to, P.duty.number);
  } finally {
    numbers.pop();
    await saveRouting();
    await prisma.phoneMember.update({ where: { patientId: P.b1.id }, data: { ringNumberId: mine.ringNumberId } });
  }
});

test("an address that was changed, copied, or from before backups existed goes to voicemail", async () => {
  await usual([P.b1]);
  const d = deps();
  const first = await start(d);
  const q = Object.fromEntries(new URL(first.d!.action, BASE).searchParams);
  const run = async (query: Record<string, string>, params: Record<string, string> = {}) => (await dialResultStep(req(query, { CallSid: first.callSid, ...params }, at(21)), d)).toString();
  assert.equal(dial(await run(q))?.to, P.b1.number, "the real one works");
  const { g: _g, ...without } = q; void _g;
  assert.ok(isVoicemail(await run(without)), "no state: a call that began before this deploy");
  assert.ok(isVoicemail(await run({ ...q, g: q.g.replace(/^1\.0\.0/, "1.0.5") })), "a changed field");
  assert.ok(isVoicemail(await run({ ...q, g: "junk" })));
  assert.ok(isVoicemail(await run(q, { CallSid: sid() })), "another call's address");
  assert.ok(isVoicemail(await run({ ...q, o: "plain" })), "another line");
  assert.ok(isVoicemail(await run({ ...q, l: "es" })), "another language");
  // clamped: a state claiming three backups already rung ends the chain
  const done = signRingState({ tier: 2, next: 3, rung: 3, start: 0, startedAt: Math.floor(NOW.getTime() / 1000), stamp: listStamp([P.b1.id]) }, { callSid: first.callSid, optionId: "events", language: "en" }, AUTH);
  assert.ok(isVoicemail(await run({ ...q, g: done })));
});

test("the list changed in the middle of a call: the chain ends in voicemail, nobody is rung twice", async () => {
  await usual([P.b1, P.b2, P.b3]);
  const d = deps();
  const first = await start(d);
  const one = await nextAfter(first, 21, d);
  assert.equal(one.d?.to, P.b1.number);
  await usual([P.b2, P.b1, P.b3]);
  assert.ok(isVoicemail((await nextAfter(one, 37, d)).xml));
});

test("the system switched off mid-chain says so; a failure reading the next backup goes to voicemail, never an error", async () => {
  await usual([P.b1]);
  const first = await start(deps());
  const off = await nextAfter(first, 21, deps({ phoneOn: async () => false }));
  assert.ok(off.xml.includes("We cannot take your call right now") && !off.xml.includes("<Dial"));
  const quiet = console.error;
  console.error = () => {};
  try {
    const failed = await nextAfter(first, 21, deps({ next: async () => { throw new Error("db down"); } }));
    assert.ok(isVoicemail(failed.xml));
    // before the first leg a failure still rings the fallback number, as before
    const fb = await start(deps({ open: async () => { throw new Error("db down"); } }));
    assert.equal(fb.d?.to, FALLBACK);
  } finally {
    console.error = quiet;
  }
});

test("no phone number is in any address or log", async () => {
  await usual([P.b1, P.b2]);
  const logs: string[] = [];
  const [log, err] = [console.log, console.error];
  console.log = (...a: unknown[]) => { logs.push(JSON.stringify(a)); };
  console.error = (...a: unknown[]) => { logs.push(JSON.stringify(a)); };
  try {
    const d = deps();
    let leg = await start(d);
    const urls: string[] = [];
    for (const secs of [21, 36, 52]) {
      urls.push(...Array.from(leg.xml.matchAll(/(?:url|action)="([^"]+)"/g)).map((m) => decode(m[1])));
      if (!leg.d) break;
      leg = await nextAfter(leg, secs, d);
    }
    urls.push(...Array.from(leg.xml.matchAll(/<Redirect[^>]*>([^<]+)</g)).map((m) => decode(m[1])));
    assert.ok(urls.length >= 6);
    const digits = [...numbers.map((n) => n.number.slice(2)), "9155550177"];
    for (const u of urls) assert.ok(!/%2B1|\+1/.test(u) && digits.every((n) => !u.includes(n)), u);
  } finally {
    console.log = log; console.error = err;
  }
  assert.ok(logs.every((l) => !holdsPhoneNumber(l)), "no number in the log");
});

// ───────────────────────── rotation ─────────────────────────
test("rotation: advances only when a call enters tier 2, and the first backup rung moves round the list", async () => {
  await prisma.phoneBackupRotation.deleteMany({ where: { optionId: "events" } });
  await usual([P.b1, P.b2, P.b3]);
  const d = deps();
  const cursor = async () => (await prisma.phoneBackupRotation.findUnique({ where: { optionId_language: { optionId: "events", language: "en" } } }))?.cursor ?? null;
  // duty answers: no advance (the row isn't even made)
  const answered = await start(d);
  await dialResultStep(req(Object.fromEntries(new URL(answered.d!.action, BASE).searchParams), { CallSid: answered.callSid, DialBridged: "true" }, at(30)), d);
  assert.equal(await cursor(), null);
  const firsts: string[] = [];
  for (let k = 0; k < 4; k++) {
    const r = await nextAfter(await start(d), 21, d);
    firsts.push(who(r.d!.to));
    const a = await nextAfter(r, 36, d);
    assert.equal(who(a.d!.to), ["b2", "b3", "b1", "b2"][k], "the next in turn follows the first");
  }
  assert.deepEqual(firsts, ["b1", "b2", "b3", "b1"]);
  assert.equal(await cursor(), 4);
  // a call that can ring nobody in tier 2 does not move it
  await list([P.noPledge]);
  assert.ok(isVoicemail((await nextAfter(await start(d), 21, d)).xml));
  assert.equal(await cursor(), 4);
  // the list grows: the counter just goes on
  await list([P.b1, P.b2, P.b3, P.b4]);
  assert.equal(who((await nextAfter(await start(d), 21, d)).d!.to), "b1", "4 mod 4 = 0");
  // the two languages of a line have their own counters
  await list([P.b1, P.b2], "es");
  assert.equal(who((await nextAfter(await start(d, "es"), 21, d)).d!.to), "b1");
});

test("rotation: ten calls entering tier 2 together each get a different position", async () => {
  await prisma.phoneBackupRotation.deleteMany({ where: { optionId: "plain" } });
  const got = await Promise.all(Array.from({ length: 10 }, () => advanceRotation("plain", "en")));
  assert.deepEqual([...got].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal((await prisma.phoneBackupRotation.findUniqueOrThrow({ where: { optionId_language: { optionId: "plain", language: "en" } } })).cursor, 10);
  // an unreadable counter starts the list from the top and still rings
  await usual([P.b1, P.b2]);
  const quiet = console.error;
  console.error = () => {};
  try {
    const broken = deps({ open: (o, l, now) => openRing(o, l, now, { ...ringDeps(), advance: async () => { throw new Error("db"); } }) });
    await lines({ duty: { events: { en: P.noPledge.numberId } }, backups: { events: { en: [P.b1.id, P.b2.id] } } });
    assert.equal((await start(broken)).d?.to, P.b1.number);
  } finally {
    console.error = quiet;
  }
});

// ───────────────────────── ring limits ─────────────────────────
test("limits: the fourth call from one caller in a day is not rung, hears no hold line, and goes to voicemail; another caller is not affected", async () => {
  await clearRing();
  await usual([P.b1]);
  const d = deps({ admit: (i, now) => admitRing(i, now), takeLeg: (s, now) => takeLeg(s, now) });
  const from = "+19155550311";
  for (let k = 0; k < RING_LIMITS.callerPerDay; k++) assert.equal((await start(d, "en", sid(), from)).d?.to, P.duty.number, `call ${k + 1}`);
  const fourth = await start(d, "en", sid(), from);
  assert.ok(isVoicemail(fourth.xml) && !says(fourth.xml).length && !fourth.xml.includes("<Dial"), "the fourth skips ringing");
  assert.equal((await start(d, "en", sid(), "+19155550312")).d?.to, P.duty.number, "somebody else");
  // a day later it is open again (a rolling day)
  assert.equal((await start(d, "en", sid(), from, at(24 * 3600 + 1))).d?.to, P.duty.number);
  // the same call asking twice is the same call
  const again = sid();
  assert.ok((await start(d, "en", again, "+19155550313")).d);
  assert.ok((await start(d, "en", again, "+19155550313")).d);
  assert.equal(await prisma.phoneRingAttempt.count({ where: { callSid: again } }), 1);
});

test("limits: hidden and unknown callers share one bucket of ten", async () => {
  await clearRing();
  await usual([]);
  const d = deps({ admit: (i, now) => admitRing(i, now), takeLeg: (s, now) => takeLeg(s, now) });
  const hidden = ["", "+266696687", "+7378742833", "+2562533", "+8656696"];
  for (let k = 0; k < RING_LIMITS.hiddenPerDay; k++) assert.ok((await start(d, "en", sid(), hidden[k % hidden.length])).d, `hidden call ${k + 1}`);
  assert.ok(isVoicemail((await start(d, "en", sid(), "")).xml), "the eleventh");
  assert.ok(isVoicemail((await start(d, "en", sid(), "+266696687")).xml), "whichever way it is hidden");
  assert.ok((await start(d, "en", sid(), "+19155550321")).d, "a caller with a number is not in that bucket");
  const counts = await ringLimitCounts(NOW);
  assert.equal(counts.hiddenAtLimit, true);
});

test("limits: 100 ring legs a day in all; the 101st is not dialled, whether it is a first leg or a backup", async () => {
  await clearRing();
  await usual([P.b1, P.b2, P.b3]);
  await prisma.phoneRingAttempt.create({ data: { callSid: sid(), callerHash: callerHash("+19155550399"), legs: 97, createdAt: NOW } });
  const d = deps({ admit: (i, now) => admitRing(i, now), takeLeg: (s, now) => takeLeg(s, now) });
  const first = await start(d, "en", sid(), "+19155550331"); // leg 98
  assert.ok(first.d);
  const one = await nextAfter(first, 21, d); // 99
  const two = await nextAfter(one, 36, d); // 100
  assert.deepEqual([one.d?.to, two.d?.to], [P.b1.number, P.b2.number]);
  const three = await nextAfter(two, 51, d); // the 101st
  assert.ok(isVoicemail(three.xml) && !says(three.xml).length, "a backup leg over the day's limit goes to voicemail");
  assert.equal((await ringLimitCounts(NOW)).legs, 100);
  const next = await start(d, "en", sid(), "+19155550332");
  assert.ok(isVoicemail(next.xml) && !next.xml.includes("<Dial"), "and a new call is not rung at all");
  // legs outside the day don't count
  assert.ok((await start(d, "en", sid(), "+19155550333", at(25 * 3600))).d);
});

test("limits: counters hold a keyed hash, never a number; the hash goes after a day, the row after a year; an unreadable limit does not stop the call", async () => {
  await clearRing();
  const from = "+19155550341";
  assert.equal(await admitRing({ callSid: sid(), from }, NOW), "ok");
  assert.equal(await admitRing({ callSid: sid(), from: "" }, NOW), "ok");
  const rows = await prisma.phoneRingAttempt.findMany({ where: { createdAt: { gte: FROM_TEST } } });
  assert.equal(rows.length, 2);
  assert.ok(rows.every((r) => /^[0-9a-f]{64}$/.test(r.callerHash ?? "")));
  assert.deepEqual(Object.keys(rows[0]).sort(), ["callSid", "callerHash", "createdAt", "legs"], "a call id, a hash, a count and a time");
  assert.ok(!JSON.stringify(rows).includes("9155550341"), "no number");
  assert.equal(rows[0].callerHash === rows[1].callerHash, false);
  // the retention job
  const r = await runRingLimitRetention(new Date(NOW.getTime() + 2 * 86_400_000));
  assert.deepEqual([r.hashesCleared >= 2, (await prisma.phoneRingAttempt.findMany({ where: { createdAt: { gte: FROM_TEST } } })).every((x) => x.callerHash === null)], [true, true]);
  const year = await runRingLimitRetention(new Date(NOW.getTime() + 366 * 86_400_000));
  assert.ok(year.rowsDeleted >= 2);
  assert.equal(await prisma.phoneRingAttempt.count({ where: { createdAt: { gte: FROM_TEST } } }), 0);
  // no key, a bad call id, a database that fails: the call is rung, and a code is logged
  const quiet = console.error;
  console.error = () => {};
  const key = process.env.PHONE_DATA_KEY;
  try {
    delete process.env.PHONE_DATA_KEY;
    assert.equal(await admitRing({ callSid: sid(), from }, NOW), "ok");
    process.env.PHONE_DATA_KEY = key;
    assert.equal(await admitRing({ callSid: "not-a-call", from }, NOW), "ok");
    assert.equal(await takeLeg("not-a-call", NOW), true);
    assert.equal(await prisma.phoneRingAttempt.count({ where: { createdAt: { gte: FROM_TEST } } }), 0);
  } finally {
    process.env.PHONE_DATA_KEY = key;
    console.error = quiet;
  }
});

// ───────────────────────── who may be a backup ─────────────────────────
const actor = () => ({ id: P.admin.id, name: "Backfill Admin" });
const errorCode = (r: { ok: boolean; error?: string }) => (r.ok ? "ok" : r.error);
const stored6 = async () => (await prisma.appSetting.findUnique({ where: { key: MENU_BACKUPS_KEY } }))?.value;
const officers = ["president", "vicepresident", "secretary", "treasurer"].map((l) => `${l}@${emailDomain()}`).sort();

test("saving a list: refused for more than 6, duplicates, people off the board, the wrong language, the person on duty, unknown lines", async () => {
  await lines({ duty: { events: { en: P.duty.numberId, es: P.duty.numberId } } });
  clearEmailOutbox();
  const save = (language: string, ids: unknown, optionId = "events") => setLineBackups(actor(), { optionId, language, backups: ids });
  assert.equal(errorCode(await save("en", ["a"].concat(Array(6).fill("b")))), "too_many");
  assert.equal(errorCode(await save("en", [P.b1.id, P.b1.id])), "duplicate");
  assert.equal(errorCode(await save("en", "x")), "bad_request");
  assert.equal(errorCode(await setLineBackups(actor(), { optionId: "events", language: "en" })), "bad_request");
  assert.equal(errorCode(await save("en", [P.gone.id])), "not_board");
  assert.equal(errorCode(await save("en", ["nobody-by-that-id"])), "not_board");
  assert.equal(errorCode(await save("es", [P.enOnly.id])), "language");
  assert.equal(errorCode(await save("en", [P.esOnly.id])), "language");
  assert.equal(errorCode(await save("en", [P.duty.id, P.b1.id])), "is_duty");
  assert.equal(errorCode(await save("en", [P.b1.id], "nope")), "unknown_option");
  assert.equal(errorCode(await save("en", [])), "no_change", "nothing to clear");
  await backgroundSettled();
  assert.equal(emailOutbox().length, 0, "a refusal emails nobody");
  assert.deepEqual(readBackups(await stored6(), "events", "en"), { ids: [], damaged: false }, "nothing was saved");
});

test("saving a list: stored as ids in order, audited with ids only, the four officers emailed with names and no numbers; a repeat sends nothing", async () => {
  await lines({ duty: { events: { en: P.duty.numberId, es: P.duty.numberId } } });
  clearEmailOutbox();
  const mine = async () => (await prisma.auditLog.findMany({ where: { action: "PHONE_MENU_BACKUPS_CHANGED", patientId: P.admin.id }, orderBy: { createdAt: "asc" } }));
  // warnings only for the rest: no pledge, off, outside their hours, no number are all allowed to be LISTED
  assert.deepEqual(await setLineBackups(actor(), { optionId: "events", language: "en", backups: [P.b2.id, P.b1.id, P.noPledge.id, P.off.id, P.hours.id, P.noNumber.id] }), { ok: true });
  assert.deepEqual(readBackups(await stored6(), "events", "en").ids, [P.b2.id, P.b1.id, P.noPledge.id, P.off.id, P.hours.id, P.noNumber.id]);
  await backgroundSettled();
  assert.deepEqual(emailOutbox().map((m) => m.to).sort(), officers);
  const html = emailOutbox()[0].html;
  assert.ok(html.includes("Backfill Admin") && html.includes("B2") && html.includes("cambió los suplentes"), "names, in both languages");
  assert.ok(!holdsPhoneNumber(html) && !html.includes("1915555"), "no number");
  const [one] = await mine();
  assert.equal(one.resourceType, "PhoneMenuLine");
  assert.equal(one.resourceId, "events.en");
  assert.deepEqual(one.changes, { optionId: "events", language: "en", fromIds: [], toIds: [P.b2.id, P.b1.id, P.noPledge.id, P.off.id, P.hours.id, P.noNumber.id] });
  assert.ok(!holdsPhoneNumber(one.changes) && !JSON.stringify([one.details, one.changes]).includes(tag), "ids only: no names, no numbers");

  clearEmailOutbox();
  assert.equal(errorCode(await setLineBackups(actor(), { optionId: "events", language: "en", backups: [P.b2.id, P.b1.id, P.noPledge.id, P.off.id, P.hours.id, P.noNumber.id] })), "no_change");
  await backgroundSettled();
  assert.equal(emailOutbox().length, 0, "the same list again sends nothing");
  assert.equal((await mine()).length, 1, "and audits nothing");

  assert.deepEqual(await setLineBackups(actor(), { optionId: "events", language: "en", backups: [] }), { ok: true });
  assert.deepEqual(readBackups(await stored6(), "events", "en"), { ids: [], damaged: false }, "an empty list is no entry");
  await backgroundSettled();
  assert.equal((await mine()).length, 2);
});

test("duty and backups exclude each other: a duty owner in the backups is refused, and a swap and a list edit at once can't both win", async () => {
  await lines({ duty: { events: { en: P.duty.numberId, es: P.duty.numberId } }, backups: { events: { en: [P.b1.id] } } });
  assert.equal(errorCode(await setLineDuty(actor(), { optionId: "events", language: "en", duty: P.b1.numberId })), "in_backups");
  assert.equal(errorCode(await setLineDuty(actor(), { optionId: "events", language: "es", duty: P.b1.numberId })), "ok", "the other language is a different line");
  assert.equal(errorCode(await setLineDuty(actor(), { optionId: "events", language: "en", duty: P.b2.numberId })), "ok");
  // at once
  await lines({ duty: { events: { en: P.duty.numberId, es: P.duty.numberId } }, backups: { events: { en: [P.b1.id] } } });
  const results = await Promise.all([
    setLineDuty(actor(), { optionId: "events", language: "en", duty: P.b3.numberId }),
    setLineBackups(actor(), { optionId: "events", language: "en", backups: [P.b1.id, P.b3.id] }),
  ]);
  assert.equal(results.filter((r) => r.ok).length, 1, JSON.stringify(results));
  const sources = await prisma.appSetting.findMany({ where: { key: { in: [MENU_DUTY_KEY, MENU_BACKUPS_KEY] } } });
  const dutyNow = (sources.find((s) => s.key === MENU_DUTY_KEY)!.value as { events: { en: string } }).events.en;
  const listNow = readBackups(sources.find((s) => s.key === MENU_BACKUPS_KEY)!.value, "events", "en").ids;
  const owner = (numberId: string) => Object.values(P).find((p) => p.numberId === numberId)!.id;
  assert.ok(!listNow.includes(owner(dutyNow)), "the person on duty is not in their own backups");
  await backgroundSettled();
  // the lock order is the same in both places: backups, then duty
  const store = readFileSync("src/lib/phone/menu/store.ts", "utf8");
  assert.ok(store.indexOf("[MENU_BACKUPS_KEY, MENU_DUTY_KEY]") > 0, "backups row first");
  assert.ok(/kind === "duty"\) await lockLineRows\(tx, "both"\)/.test(readFileSync("src/lib/phone/menu/line-service.ts", "utf8")));
  assert.ok(/lockLineRows\(tx, "both"\)/.test(readFileSync("src/lib/phone/menu/backup-service.ts", "utf8")));
});

test("a merge moves the backup lists to the surviving record, and drops a duplicate", async () => {
  await lines({ backups: { events: { en: [P.b4.id, P.b5.id, P.b6.id], es: [P.b6.id] }, plain: { en: [P.b5.id] } } });
  const moved = await prisma.$transaction((tx) => repointBackups(tx, P.b5.id, P.b4.id));
  assert.equal(moved, 2);
  const v = (await stored6()) as { events: { en: string[]; es: string[] }; plain: { en: string[] } };
  assert.deepEqual(v.events.en, [P.b4.id, P.b6.id], "the survivor was already there");
  assert.deepEqual(v.plain.en, [P.b4.id]);
  assert.deepEqual(v.events.es, [P.b6.id]);
  assert.equal(await prisma.$transaction((tx) => repointBackups(tx, "nobody", P.b1.id)), 0);
  assert.ok(readFileSync("src/lib/identity/merge.ts", "utf8").includes("repointBackups(tx, dropId, keepId)"));
});

// ───────────────────────── the preflight ─────────────────────────
test("the preflight lists the backups of each line; a line needs fixing only when nobody could ever ring", async () => {
  const run = async (duty: unknown, backups: unknown) => {
    await lines({ duty, backups });
    const p = await preflight(MENU, NOW);
    return Object.fromEntries(p.lines.map((l) => [`${l.optionId}/${l.language}`, l]));
  };
  const dutyOk = { events: { en: P.duty.numberId, es: P.duty.numberId } };
  let by = await run(dutyOk, { events: { en: [P.b1.id, P.noPledge.id] } });
  assert.deepEqual(by["events/en"].backups.map((b) => [b.would, b.why, b.structural]), [[true, null, false], [false, "no_pledge", true]]);
  assert.deepEqual([by["events/en"].would, by["events/en"].structural, by["events/es"].backups.length], [true, false, 0]);
  assert.ok(!holdsPhoneNumber(by), "names, never numbers");
  // nobody on duty at all
  by = await run(undefined, { plain: { en: [P.b1.id] } });
  assert.deepEqual([by["plain/en"].would, by["plain/en"].structural, by["plain/en"].why], [true, false, null], "a backup could ring: not structural");
  by = await run(undefined, { plain: { en: [P.noPledge.id] } });
  assert.deepEqual([by["plain/en"].would, by["plain/en"].structural, by["plain/en"].why], [false, true, "unassigned"], "no backup could EVER ring");
  by = await run(undefined, { plain: { en: [P.noPledge.id, P.noNumber.id] } });
  assert.equal(by["plain/en"].structural, true, "every one structural");
  by = await run(undefined, { plain: { en: [P.off.id] } });
  assert.deepEqual([by["plain/en"].would, by["plain/en"].structural], [false, false], "off now is timing: they could ring later");
  by = await run(undefined, undefined);
  assert.equal(by["plain/en"].structural, true, "as before: nobody and no backups");
  by = await run(undefined, { plain: { en: ["junk-not-a-list"] }, events: "bad" });
  assert.deepEqual([by["plain/en"].backupsDamaged, by["plain/en"].backups.length], [false, 1], "an unknown id is listed and skipped as not on the board");
  assert.equal(by["plain/en"].backups[0].why, "not_board");
  // a line closed by its own hours is not "needs fixing"
  await lines({ duty: dutyOk, hours: { events: { en: { days: [0], start: "09:00", end: "17:00" } } }, backups: { events: { en: [P.b1.id] } } });
  const closed = (await preflight(MENU, NOW)).lines.find((l) => l.optionId === "events" && l.language === "en")!;
  assert.deepEqual([closed.would, closed.why, closed.structural, closed.backups[0].why], [false, "closed", false, "closed"]);
});

test("today's ring-limit counts are counts only", async () => {
  await clearRing();
  await admitRing({ callSid: sid(), from: "+19155550351" }, NOW);
  const c = await ringLimitCounts(NOW);
  assert.deepEqual([c.calls, c.legs, c.legLimit, c.callersAtLimit, c.hiddenAtLimit], [1, 1, 100, 0, false]);
  assert.ok(!holdsPhoneNumber(c));
});

// ───────────────────────── the rest of the system ─────────────────────────
test("the new routes and words are in place; the fixed menu and its routes are untouched", () => {
  const route = readFileSync("src/app/api/admin/settings/phone-menu/backups/route.ts", "utf8");
  assert.ok(/requirePermission\("canManagePhoneRouting"\)/.test(route), "admin@ only, like duty and hours");
  const steps = readFileSync("src/lib/phone/v2/steps.ts", "utf8");
  assert.ok(/g\.tier === 1 \? \{ hold: language \}/.test(steps), "the hold line is said only when tier 2 begins");
  for (const fixed of ["src/lib/phone/ivr.ts", "src/lib/twilio/twiml.ts", "src/lib/phone/definitions.ts"]) assert.ok(!readFileSync(fixed, "utf8").includes("BACKUP"), `${fixed} knows nothing of backups`);
  const my = readFileSync("src/translation/myPhone.ts", "utf8");
  assert.ok(my.includes("Used for “Ring my phone” and when you’re called as a backup. Duty calls ring the number assigned on Settings → Phone."));
  assert.ok(my.includes("Se usa para “Llamar a mi teléfono” y cuando le llaman como suplente. Las llamadas de guardia suenan en el número asignado en Configuración → Teléfono."));
  const cron = readFileSync("src/app/api/cron/retention/route.ts", "utf8");
  assert.ok(cron.includes("runRingLimitRetention()"));
  const privacy = readFileSync("src/content/legal/privacy.ts", "utf8");
  assert.ok(privacy.includes("Your call may ring several board members in turn; the first to accept it answers."), "the published sentence is unchanged and now true");
});

// ───────────────────────── officer notices ─────────────────────────
const OFF_EN = "The phone line still plays today's menu; this takes effect when the New phone menu switch is turned on.";
const OFF_ES = "La línea telefónica sigue con el menú actual; esto se aplica cuando se active el interruptor «Nuevo menú telefónico».";
const ON_EN = "The phone line plays the new menu: this applies from the next call.";
const ON_ES = "La línea telefónica reproduce el menú nuevo: esto se aplica desde la próxima llamada.";
const fixedLine = /not on the phone line yet|todavía no está en la línea/;

test("every phone-menu notice says what the New phone menu switch does NOW, in both languages; unreadable means the line is left out", async () => {
  const label = { en: "Events", es: "Eventos" };
  const mail = { actorName: "Someone" };
  const line = { ...mail, label, side: "en" as const };
  const notices: [string, (read: () => Promise<"on" | "off">) => Promise<boolean>][] = [
    ["duty", (r) => notifyMenuDuty({ ...line, from: null, to: null, source: "menu" }, r)],
    ["hours", (r) => notifyMenuHours({ ...line, hours: null, readable: true, source: "menu" }, r)],
    ["backups", (r) => notifyMenuBackups({ ...line, from: [], to: ["A"] }, r)],
    ["submit", (r) => notifyMenuSubmitted({ ...mail, number: 7 }, r)],
    ["approve", (r) => notifyMenuDecision({ ...mail, kind: "approved", number: 7 }, r)],
    ["reject", (r) => notifyMenuDecision({ ...mail, kind: "rejected", number: 7 }, r)],
    ["rollback", (r) => notifyMenuRolledBack({ ...mail, number: 8, restored: 6, replaced: 7 }, r)],
  ];
  const quiet = console.error;
  for (const [name, send] of notices) {
    for (const [state, en, es] of [["off", OFF_EN, OFF_ES], ["on", ON_EN, ON_ES]] as const) {
      clearEmailOutbox();
      await send(async () => state);
      const html = emailOutbox().map((m) => m.html).join("");
      assert.ok(emailOutbox().length >= 1, name);
      assert.ok(html.includes(en.replace("'", "&#39;")) || html.includes(en), `${name} ${state}: English`);
      assert.ok(html.includes(es), `${name} ${state}: Spanish`);
      assert.ok(!fixedLine.test(html), `${name}: the fixed line is gone`);
      assert.ok(!html.includes(state === "on" ? OFF_EN : ON_EN), `${name} ${state}: only its own state`);
    }
    clearEmailOutbox();
    console.error = () => {};
    try {
      await send(async () => { throw new Error("db down"); });
    } finally {
      console.error = quiet;
    }
    const html = emailOutbox().map((m) => m.html).join("");
    assert.ok(emailOutbox().length >= 1 && !html.includes("the phone line") && !html.includes("The phone line") && !html.includes("La línea telefónica sigue") && !html.includes("reproduce el menú nuevo"), `${name}: unreadable, the line is left out, the email still goes`);
  }
  assert.deepEqual(await switchLine(async () => { throw new Error("x"); }), null);
  assert.equal((await switchLine(async () => "off"))?.en, OFF_EN);
});

test("the state is read from the switch when the email is built: off, on, damaged and no valid menu", async () => {
  await prisma.appSetting.deleteMany({ where: { key: MENU_V2_KEY } });
  assert.equal(await readSwitch(), "off", "no row");
  await prisma.appSetting.create({ data: { key: MENU_V2_KEY, value: menuV2Row(true, P.admin.id, NOW) as unknown as Prisma.InputJsonValue } });
  assert.equal(await readSwitch(), "on");
  await prisma.appSetting.update({ where: { key: MENU_V2_KEY }, data: { value: menuV2Row(false, P.admin.id, NOW) as unknown as Prisma.InputJsonValue } });
  assert.equal(await readSwitch(), "off");
  await prisma.appSetting.update({ where: { key: MENU_V2_KEY }, data: { value: { on: "yes" } } });
  assert.equal(await readSwitch(), "off", "damaged counts as off: that is what a call does");
  // a real notice, end to end
  await prisma.appSetting.update({ where: { key: MENU_V2_KEY }, data: { value: menuV2Row(true, P.admin.id, NOW) as unknown as Prisma.InputJsonValue } });
  clearEmailOutbox();
  await notifyMenuBackups({ actorName: "Someone", label: { en: "Events", es: "Eventos" }, side: "es", from: [], to: [] });
  assert.ok(emailOutbox()[0].html.includes(ON_ES) && emailOutbox()[0].html.includes(ON_EN.replace("'", "'")));
  await prisma.appSetting.update({ where: { key: MENU_V2_KEY }, data: { value: menuV2Row(false, P.admin.id, NOW) as unknown as Prisma.InputJsonValue } });
  clearEmailOutbox();
  await notifyMenuDuty({ actorName: "Someone", label: { en: "Events", es: "Eventos" }, side: "en", from: null, to: null, source: "menu" });
  assert.ok(emailOutbox()[0].html.includes(OFF_ES));
});
