/**
 * The new phone menu on the live line. Run: npm run check:phone-v2
 * (db-guard refuses production; DEV database; every row it writes is removed and the switches are put back afterwards.
 * Nothing rings and no email is sent: TWILIO_MODE and EMAIL_MODE are forced to capture.)
 *  - the call token (signed, expires, its own key: a test-call token is refused and the reverse), key paths, option lookups
 *  - the language step and the option step: two tries, then goodbye; message options loop back, six rounds at most
 *  - ring: effective duty and hours, then the owner's facts, then canRing for the caller's language; the preflight
 *  - failures: a stale token ends the call; a database failure rings the fallback number with screening (or says closed)
 *  - voicemail with and without the option's own greeting, tagged with option id, language and version
 *  - the version is pinned for the whole call (an approval and a rollback do not change it)
 *  - the New phone menu switch: fail closed, refused without a valid version, audited with ids, four officers emailed
 *  - the entry order: phone_system, closed, new menu, fixed
 */
import "./_load-env";
import assert from "node:assert/strict";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { after, before, test } from "node:test";
import { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "../src/lib/db";
import { backgroundSettled } from "../src/lib/background";
import { emailDomain } from "../src/lib/site";
import { clearEmailOutbox, emailOutbox } from "../src/lib/email/send";
import { VoiceTwiml } from "../src/lib/twilio/twiml";
import { reachFrom } from "../src/lib/twilio/mode";
import { DEFAULT_MATRIX } from "../src/lib/permission-catalog";
import { resolvePermissions } from "../src/lib/permissions";
import { checkMenu, type MenuDefinition } from "../src/lib/phone/menu/definition";
import { parsePath, optionAt, optionsAt, findOption, formatPath } from "../src/lib/phone/menu/tree";
import { VERSION_ONE_ID, versionOne } from "../src/lib/phone/menu/version-one";
import { signTestToken, readTestToken } from "../src/lib/phone/menu/test-token";
import { lineDestination, lineSettings } from "../src/lib/phone/menu/lines";
import { parseRouting } from "../src/lib/phone/definitions";
import type { MemberFacts } from "../src/lib/phone/eligibility";
import { CALL_TOKEN_SECONDS, newCallToken, readCallToken, signCallToken } from "../src/lib/phone/v2/token";
import { MENU_V2_KEY, menuV2Row, readMenuV2 } from "../src/lib/phone/menu-v2-rules";
import { menuV2ForCall, menuV2NoticeFor, menuV2View, setMenuV2 } from "../src/lib/phone/menu-v2";
import { resolveTarget, type RingDeps } from "../src/lib/phone/v2/ring";
import { isStructural, preflight } from "../src/lib/phone/v2/preflight";
import { V2_MAX_ROUNDS, V2_PATHS, v2Deps, acceptStep, dialResultStep, doneStep, languageStep, optionStep, recordingStep, screenStep, v2Opening, voicemailStep, type V2Deps, type V2Request } from "../src/lib/phone/v2/steps";
import { readEntry } from "../src/lib/phone/entry";
import { CLOSED_KEY, closedRow } from "../src/lib/phone/closed-rules";
import { addDaysToKey, siteDateKey } from "../src/lib/datetime";
import { restorePhoneSystem, savePhoneSystem, setPhoneSystem } from "./_phone-flag";
import { holdsPhoneNumber } from "./_no-numbers";
import { POST as voice } from "../src/app/api/twilio/voice/route";
import { POST as languageRoute } from "../src/app/api/twilio/voice/v2/language/route";

const HOEP = "+19155550100", FALLBACK = "+19155550149", DUTY = "+19155550141";
const SID = `AC${"7".repeat(32)}`, AUTH = "v2-check-token", BASE = "https://hemoelpaso.org";
Object.assign(process.env, { TWILIO_ACCOUNT_SID: SID, TWILIO_AUTH_TOKEN: AUTH, TWILIO_PHONE_NUMBER: HOEP, NEXT_PUBLIC_SITE_URL: BASE, PHONE_DATA_KEY: randomBytes(32).toString("hex") });
delete process.env.NEXT_PUBLIC_EMAIL_DOMAIN;

const NOW = new Date("2026-12-10T19:00:00Z"); // a Thursday, noon in El Paso
const VID = "11111111-1111-4111-8111-111111111111";
const startedAt = new Date();
const patients: string[] = [], versions: string[] = [], callSids: string[] = [];
let saved: { v2?: Prisma.JsonValue; closed?: Prisma.JsonValue; system: Awaited<ReturnType<typeof savePhoneSystem>> };

const live = () => new VoiceTwiml(reachFrom({ TWILIO_MODE: "allowlist", TWILIO_DEV_ALLOWLIST: `${FALLBACK},${DUTY}` }));
const row = async (key: string) => (await prisma.appSetting.findUnique({ where: { key } }))?.value;

before(async () => {
  saved = { v2: await row(MENU_V2_KEY), closed: await row(CLOSED_KEY), system: await savePhoneSystem() };
  await prisma.appSetting.deleteMany({ where: { key: { in: [MENU_V2_KEY, CLOSED_KEY] } } });
  await setPhoneSystem(true);
});
after(async () => {
  await prisma.appSetting.deleteMany({ where: { key: { in: [MENU_V2_KEY, CLOSED_KEY] } } });
  for (const [key, value] of [[MENU_V2_KEY, saved.v2], [CLOSED_KEY, saved.closed]] as const) if (value !== undefined) await prisma.appSetting.create({ data: { key, value: value as Prisma.InputJsonValue } });
  await restorePhoneSystem(saved.system);
  await prisma.auditLog.deleteMany({ where: { OR: [{ resourceType: "PhoneMenuV2", createdAt: { gte: startedAt } }, { patientId: { in: patients } }] } });
  await prisma.phoneMenuVersion.deleteMany({ where: { id: { in: versions } } });
  await prisma.phoneVoicemail.deleteMany({ where: { callSid: { in: callSids } } });
  await prisma.emailLog.deleteMany({ where: { sentAt: { gte: startedAt }, templateType: "ADMIN_CHANGE_NOTICE" } });
  await prisma.patient.deleteMany({ where: { id: { in: patients } } });
  await prisma.$disconnect();
});

// ── a menu to play, and fakes for everything a call reads ────────────────────────────────────────────────────
const ring = (id: string, own?: boolean) => ({
  id, type: "ring" as const,
  en: { label: `${id} en`, menuText: `For ${id}`, screen: { en: `for the ${id} line`, es: `para la línea ${id}` }, ...(own ? { noAnswer: `Nobody is at ${id} right now.` } : {}) },
  es: { label: `${id} es`, menuText: `Para ${id}`, screen: { en: `for the ${id} line`, es: `para la línea ${id}` }, ...(own ? { noAnswer: `Nadie está en ${id} ahora.` } : {}) },
});
const MENU: MenuDefinition = {
  schema: 1,
  options: [
    ring("events", true),
    { id: "info", type: "message", en: { label: "Info", menuText: "For our address", text: "We are at the community center." }, es: { label: "Info", menuText: "Para nuestra dirección", text: "Estamos en el centro comunitario." } },
    { id: "leave", type: "voicemail", en: { label: "Leave", menuText: "To leave a message", noAnswer: "Leave us a note." }, es: { label: "Dejar", menuText: "Para dejar un mensaje", noAnswer: "Déjenos una nota." } },
    ring("plain"),
    { id: "quiet", type: "voicemail", en: { label: "Quiet", menuText: "For general questions" }, es: { label: "General", menuText: "Para preguntas generales" } },
  ],
};
assert.equal(checkMenu(MENU, "complete").ok, true, "the test menu itself is valid");

interface Spy extends V2Deps { offered: { callSid?: string; tag: unknown }[]; reported: unknown[]; loads: string[] }
function fake(over: Partial<V2Deps> = {}): Spy {
  const spy = {
    offered: [] as Spy["offered"], reported: [] as unknown[], loads: [] as string[],
    loadMenu: async (id: string) => { spy.loads.push(id); return id === VID ? MENU : null; },
    phoneOn: async () => true,
    open: async () => ({ leg: { candidate: { numberId: "n1", number: DUTY, ownerId: "o1", tier: 1 as const }, tier: 1 as const, next: 0, start: 0, stamp: "00000000" }, why: null }) as Awaited<ReturnType<V2Deps["open"]>>,
    next: async () => null,
    admit: async () => "ok" as const,
    takeLeg: async () => true,
    fallback: () => FALLBACK,
    offer: async (i: { callSid?: string; tag: unknown }) => { spy.offered.push(i); return true; },
    report: async (r: unknown) => { spy.reported.push(r); return "stored" as const; },
    answerer: async () => ["en", "es"] as const,
    ...over,
  };
  return spy as unknown as Spy;
}
const CALL_SID = `CA${"a".repeat(32)}`;
const token = () => newCallToken(VID, AUTH, NOW);
const req = (query: Record<string, string>, params: Record<string, string> = {}, now = NOW): V2Request => ({
  params: { CallSid: CALL_SID, From: "+19155550177", ...params }, query: new URLSearchParams(query), authToken: AUTH, callerId: HOEP, twiml: live, now,
});
const says = (xml: string) => Array.from(xml.matchAll(/<Say[^>]*>([^<]*)<\/Say>/g)).map((m) => m[1]);
const action = (xml: string) => /action="([^"]+)"/.exec(xml)?.[1]?.replace(/&amp;/g, "&") ?? "";
const q = (path: string) => new URL(path, BASE).searchParams;
const order = (s: string, ...parts: string[]) => parts.map((p) => s.indexOf(p)).every((at, i, all) => at >= 0 && (i === 0 || at > all[i - 1]));
const GOODBYE_EN = "We did not get your choice. Please call again. Goodbye.";
const GOODBYE_ES = "No recibimos su opción. Por favor llame de nuevo. Adiós.";
const CLOSED_EN = "We cannot take your call right now.";

// ───────────────────────── tree ─────────────────────────
test("key paths: well formed or refused; the menu is flat, so only the top has options", () => {
  assert.deepEqual([parsePath(null), parsePath(undefined), parsePath(""), parsePath("2"), parsePath("2.1.9")], [[], [], [], [2], [2, 1, 9]]);
  for (const bad of ["0", "10", "a", "1.", ".1", "1..2", "1.2.3.4.5", "1,2", " 1", "1 ", "-1", "../2"]) assert.equal(parsePath(bad), null, bad);
  assert.equal(formatPath([2, 1]), "2.1");
  assert.deepEqual(optionsAt(MENU, [])?.map((o) => o.id), ["events", "info", "leave", "plain", "quiet"]);
  assert.equal(optionsAt(MENU, [1]), null, "nothing is under any key today");
  assert.deepEqual([optionAt(MENU, [], 1)?.id, optionAt(MENU, [], 5)?.id, optionAt(MENU, [], 6), optionAt(MENU, [], 0), optionAt(MENU, [1], 1), optionAt(MENU, [], 1.5)], ["events", "quiet", null, null, null, null]);
  assert.equal(findOption(MENU, "leave")?.id, "leave");
  assert.equal(findOption(MENU, "nope"), null);
});

test("the call flow finds options only through tree.ts, and builds no submenu", () => {
  const src = readFileSync("src/lib/phone/v2/steps.ts", "utf8");
  assert.ok(!/\.options\b/.test(src), "steps.ts never reads menu.options itself");
  assert.match(src, /optionAt\(menu, path, Number\(digit\)\)/);
  assert.match(src, /findOption\(menu, optionId\)/);
  const def = readFileSync("src/lib/phone/menu/definition.ts", "utf8");
  assert.match(def, /target\?: never/, "RingOption reserves target");
  assert.equal(checkMenu({ ...MENU, options: [{ ...MENU.options[0], target: "x" }] }, "draft").ok, false, "a stored `target` is refused until it is built");
});

// ───────────────────────── token ─────────────────────────
test("call token: signed, expires, refuses tampering, and has its own key", () => {
  const t = signCallToken({ versionId: VID, expiresAt: new Date(NOW.getTime() + 60_000) }, AUTH);
  assert.match(t, /^[0-9a-f-]{36}\.\d{10}\.[A-Za-z0-9_-]{43}$/);
  assert.deepEqual(readCallToken(t, AUTH, NOW)?.versionId, VID);
  assert.equal(readCallToken(t, AUTH, new Date(NOW.getTime() + 61_000)), null, "expired");
  assert.equal(readCallToken(t, "another-account-token", NOW), null, "another key");
  const [v, e, m] = t.split(".");
  const other = "22222222-2222-4222-8222-222222222222";
  for (const bad of [`${other}.${e}.${m}`, `${v}.${Number(e) + 1000}.${m}`, `${v}.${e}.${m.slice(0, -1)}A`, `${v}.${e}`, `${t}.x`, "", "garbage"]) assert.equal(readCallToken(bad, AUTH, NOW), null, bad);
  assert.equal(readCallToken(null, AUTH, NOW), null);
  const fresh = readCallToken(token(), AUTH, NOW)!;
  assert.equal(fresh.expiresAt.getTime() - NOW.getTime(), CALL_TOKEN_SECONDS * 1000);
});

test("a test-call token is refused as a call token, and a call token as a test-call token", () => {
  const test = signTestToken({ versionId: VID, revision: 3, testId: randomUUID(), expiresAt: new Date(NOW.getTime() + 600_000) }, AUTH);
  assert.equal(readCallToken(test, AUTH, NOW), null);
  // the same payload signed under the test key can't pass either: the keys differ
  const payload = `${VID}.${Math.floor(NOW.getTime() / 1000) + 600}`;
  const wrongKey = createHmac("sha256", createHmac("sha256", AUTH).update("hoep.phone.menu-test.v1").digest()).update(payload).digest("base64url");
  assert.equal(readCallToken(`${payload}.${wrongKey}`, AUTH, NOW), null);
  assert.equal(readTestToken(token(), AUTH, NOW), null);
});

// ───────────────────────── the switch's rules ─────────────────────────
test("the New phone menu row: no row is off; anything not exactly the shape is damaged (and damaged is off)", () => {
  assert.deepEqual(readMenuV2(undefined), { state: "off", setAt: null, setById: null });
  assert.deepEqual(readMenuV2(null).state, "off");
  const on = menuV2Row(true, "who", NOW), off = menuV2Row(false, null, NOW);
  assert.deepEqual([readMenuV2(on).state, readMenuV2(off).state], ["on", "off"]);
  const read = readMenuV2(on);
  assert.equal(read.state !== "damaged" && read.setById, "who");
  for (const bad of ["on", 1, true, [], {}, { on: "yes", setById: null, setAt: NOW.toISOString() }, { ...on, setAt: "today" }, { ...on, setById: 5 }, { on: true, setAt: NOW.toISOString() }]) {
    assert.deepEqual(readMenuV2(bad), { state: "damaged" }, JSON.stringify(bad));
  }
});

test("it is not a feature toggle: the registry, the legal text and the toggle checks are untouched", () => {
  assert.ok(!readFileSync("src/lib/features/registry.ts", "utf8").includes("menu_v2"));
  assert.ok(!readFileSync("src/content/legal/privacy.ts", "utf8").includes("menu_v2"));
  assert.ok(!readFileSync("docs/legal/POLICY_V3_DRAFT.md", "utf8").includes("menu_v2"));
});

// ───────────────────────── the language step ─────────────────────────
test("opening: greeting and 911 in English then Spanish, then the language step; its token pins the version", () => {
  const xml = v2Opening(live(), VID, AUTH, NOW).toString();
  assert.ok(order(xml, "Thank you for calling", "9 1 1", "Gracias por llamar", "llame al 9 1 1", "For English, press 1", "Para español, oprima 2"), xml);
  const next = q(action(xml));
  assert.equal(next.get("n"), "1");
  assert.equal(readCallToken(next.get("m"), AUTH, NOW)?.versionId, VID);
  assert.ok(xml.endsWith(`<Redirect method="POST">${V2_PATHS.language}?${next.toString().replace(/&/g, "&amp;")}</Redirect></Response>`), "nothing pressed repeats the step");
});

test("language: 1 or 2 plays that language's menu from the pinned version", async () => {
  const d = fake();
  for (const [digit, lang, first] of [["1", "en", "For events, press 1."], ["2", "es", "Para events, oprima 1."]] as const) {
    const xml = (await languageStep(req({ m: token(), n: "1" }, { Digits: digit }), d)).toString();
    const a = q(action(xml));
    assert.deepEqual([a.get("l"), a.get("k"), a.get("r"), a.get("n")], [lang, "", "1", "1"]);
    assert.ok(says(xml)[0].includes(first.replace("events", lang === "en" ? "events" : "events")) || xml.includes(lang === "en" ? "For events, press 1." : "Para events, oprima 1."), xml);
    assert.ok(!xml.includes("Thank you for calling"), "the greeting is not repeated");
  }
  assert.deepEqual(d.loads, [VID, VID], "the version the token names, not 'the current one'");
});

test("language: two tries, repeating only the language step; the invalid prompt comes first when a digit was pressed", async () => {
  const d = fake();
  // nothing pressed, first time: again, only the language lines
  let xml = (await languageStep(req({ m: token(), n: "1" }), d)).toString();
  assert.equal(q(action(xml)).get("n"), "2");
  assert.deepEqual(says(xml), ["For English, press 1.", "Para español, oprima 2."]);
  // a wrong digit, first time: invalid prompt first (both languages), then the step again
  xml = (await languageStep(req({ m: token(), n: "1" }, { Digits: "7" }), d)).toString();
  assert.ok(order(xml, "That is not one of the choices.", "Esa no es una de las opciones.", "<Gather"), xml);
  assert.equal(q(action(xml)).get("n"), "2");
  // second time with nothing: no choice, both languages, hang up
  xml = (await languageStep(req({ m: token(), n: "2" }), d)).toString();
  assert.deepEqual(says(xml), [GOODBYE_EN, GOODBYE_ES]);
  assert.ok(xml.includes("<Hangup/>") && !xml.includes("<Gather"));
  // second time with a wrong digit: invalid, then the same
  xml = (await languageStep(req({ m: token(), n: "2" }, { Digits: "#" }), d)).toString();
  assert.deepEqual(says(xml).length, 4);
  assert.ok(order(xml, "not one of the choices", "Esa no es una", GOODBYE_EN, GOODBYE_ES, "<Hangup/>"));
  assert.equal(d.loads.length, 0, "the menu is not even loaded until a language is chosen");
});

// ───────────────────────── stale tokens ─────────────────────────
test("every step refuses a missing, wrong, expired or test-call token: the closed notice, then hang up, and nothing is read", async () => {
  const expired = signCallToken({ versionId: VID, expiresAt: new Date(NOW.getTime() - 1000) }, AUTH);
  const testTok = signTestToken({ versionId: VID, revision: 1, testId: randomUUID(), expiresAt: new Date(NOW.getTime() + 600_000) }, AUTH);
  const tampered = token().replace(/.$/, (c) => (c === "A" ? "B" : "A"));
  const steps: [string, (r: V2Request, d: V2Deps) => Promise<VoiceTwiml>, Record<string, string>][] = [
    ["language", languageStep, { Digits: "1" }], ["option", optionStep, { Digits: "1" }], ["dial-result", dialResultStep, {}], ["voicemail", voicemailStep, {}],
  ];
  for (const bad of [null, "", expired, testTok, tampered]) {
    for (const [name, step, params] of steps) {
      const d = fake();
      const xml = (await step(req({ ...(bad === null ? {} : { m: bad }), l: "en", o: "events", k: "", r: "1", n: "1" }, params), d)).toString();
      assert.ok(xml.includes(CLOSED_EN) && xml.includes("<Hangup/>") && !xml.includes("<Dial") && !xml.includes("<Record"), `${name} ${String(bad).slice(0, 12)}`);
      assert.deepEqual([d.loads, d.offered], [[], []], `${name}: nothing was read or recorded`);
    }
  }
  // the answering phone's leg is simply hung up
  assert.equal((await screenStep(req({ m: expired, l: "en", o: "events" }), fake())).toString().includes("<Gather"), false);
  assert.ok((await acceptStep(req({ m: expired, l: "en", o: "events" }, { Digits: "1" }), fake())).toString().includes("<Hangup/>"));
});

// ───────────────────────── the option step ─────────────────────────
const pick = (digit: string | undefined, query: Record<string, string> = {}, d: V2Deps = fake(), now = NOW) =>
  optionStep(req({ m: token(), l: "en", k: "", r: "1", n: "1", ...query }, digit === undefined ? {} : { Digits: digit }, now), d).then((t) => t.toString());

test("option: nothing pressed twice, or two wrong keys, ends the call in the caller's language only", async () => {
  let xml = await pick(undefined);
  assert.equal(q(action(xml)).get("n"), "2");
  assert.ok(!xml.includes("Thank you for calling"), "only the menu is repeated");
  xml = await pick(undefined, { n: "2" });
  assert.deepEqual(says(xml), [GOODBYE_EN]);
  xml = await pick(undefined, { n: "2", l: "es" });
  assert.deepEqual(says(xml), [GOODBYE_ES]);
  assert.ok(xml.includes("<Hangup/>"));
  // a wrong key says so in that language and tries again; the second wrong key ends it
  xml = await pick("9");
  assert.ok(order(xml, "That is not one of the choices.", "<Gather"), xml);
  assert.ok(!xml.includes("Esa no es"), "one language");
  assert.equal(q(action(xml)).get("n"), "2");
  xml = await pick("0", { n: "2", l: "es" });
  assert.deepEqual(says(xml), ["Esa no es una de las opciones.", GOODBYE_ES]);
  for (const odd of ["*", "#", "12", "a", ""]) assert.ok((await pick(odd, { n: "2" })).includes(GOODBYE_EN), odd);
});

test("option: a stale key path or language is refused", async () => {
  for (const q2 of [{ k: "0" }, { k: "1..1" }, { l: "fr" }, { l: "" }] as Record<string, string>[]) assert.ok((await pick("1", q2)).includes(CLOSED_EN), JSON.stringify(q2));
  // a well formed path to a submenu that doesn't exist (flat today): no choices, nothing rung
  for (const k of ["1", "1.1"]) {
    const xml = await pick("1", { k });
    assert.ok(!xml.includes("<Dial") && !xml.includes("<Record") && xml.includes("That is not one of the choices."), k);
  }
});

test("a recorded message is read, then the menu again; six rounds at most", async () => {
  const d = fake();
  let xml = await pick("2", { r: "1" }, d);
  assert.ok(order(xml, "We are at the community center.", "<Gather"), xml);
  assert.deepEqual([q(action(xml)).get("r"), q(action(xml)).get("n"), q(action(xml)).get("l")], ["2", "1", "en"]);
  xml = await pick("2", { r: "5", l: "es" }, d);
  assert.ok(xml.includes("Estamos en el centro comunitario.") && q(action(xml)).get("r") === "6");
  // the sixth reading of the menu is the last: the message is read, then goodbye
  xml = await pick("2", { r: String(V2_MAX_ROUNDS) }, d);
  assert.ok(order(xml, "We are at the community center.", "Thank you for calling. If you need more help, please call again. Goodbye.", "<Hangup/>"), xml);
  assert.ok(!xml.includes("<Gather"));
  xml = await pick("2", { r: "999" }, d);
  assert.ok(!xml.includes("<Gather"), "a made-up round count is clamped");
  assert.equal(d.offered.length + d.reported.length, 0, "a message records nothing");
});

test("a voicemail option goes to the voicemail step with its id, language and the same token", async () => {
  const t = token();
  const xml = await optionStep(req({ m: t, l: "es", k: "", r: "2", n: "1" }, { Digits: "3" }), fake());
  const to = (xml.toString().match(/<Redirect method="POST">([^<]+)</)?.[1] ?? "").replace(/&amp;/g, "&");
  assert.ok(to.startsWith(V2_PATHS.voicemail));
  assert.deepEqual([q(to).get("m"), q(to).get("l"), q(to).get("o")], [t, "es", "leave"]);
});

test("a ring option rings the person on duty with screening, through the pinned version's ids", async () => {
  const d = fake();
  const t = token();
  const xml = (await optionStep(req({ m: t, l: "en", k: "", r: "1", n: "1" }, { Digits: "1" }), d)).toString();
  assert.match(xml, new RegExp(`<Dial answerOnBridge="true" callerId="${HOEP.replace("+", "\\+")}" timeout="20" timeLimit="3600" action="${V2_PATHS.dialResult.replace(/\//g, "\\/")}\\?[^"]+"`));
  assert.ok(xml.includes(`>${DUTY}</Number>`));
  const screen = /<Number url="([^"]+)"/.exec(xml)![1].replace(/&amp;/g, "&");
  assert.ok(screen.startsWith(V2_PATHS.screen));
  assert.deepEqual([q(screen).get("m"), q(screen).get("l"), q(screen).get("o")], [t, "en", "events"]);
});

test("nobody eligible (the owner has not signed the pledge, is off, speaks the other language) goes to voicemail, with the reason logged as a code", async () => {
  const log = console.log;
  const lines: string[] = [];
  console.log = (...a: unknown[]) => { lines.push(JSON.stringify(a)); };
  try {
    for (const why of ["no_pledge", "switched_off", "language", "outside_hours", "unassigned"] as const) {
      const d = fake({ open: async () => ({ leg: null, why }) });
      const xml = await pick("1", {}, d);
      assert.ok(!xml.includes("<Dial"), why);
      assert.ok(xml.includes(`<Redirect method="POST">${V2_PATHS.voicemail}?`) && xml.includes("o=events"), why);
    }
  } finally {
    console.log = log;
  }
  assert.ok(lines.every((l) => !holdsPhoneNumber(l)), "no number in the log");
});

test("the phone system switched off mid-call: the fallback forward, as today", async () => {
  const xml = await pick("1", {}, fake({ phoneOn: async () => false }));
  assert.ok(xml.includes(`>${FALLBACK}</Number>`) && xml.includes("Thank you for calling"));
});

// ───────────────────────── failures ─────────────────────────
test("a database failure before a choice rings the fallback number with screening, or says closed when there is none", async () => {
  const quiet = console.error;
  console.error = () => {};
  try {
    for (const [name, d] of [
      ["version can't be read", fake({ loadMenu: async () => { throw new Error("db down"); } })],
      ["version fails the validator", fake({ loadMenu: async () => null })],
    ] as const) {
      for (const run of [
        () => languageStep(req({ m: token(), n: "1" }, { Digits: "1" }), d),
        () => optionStep(req({ m: token(), l: "en", k: "", r: "1", n: "1" }, { Digits: "1" }), d),
      ]) {
        const xml = (await run()).toString();
        assert.ok(xml.includes(`>${FALLBACK}</Number>`), name);
        assert.ok(xml.includes('url="/api/twilio/voice/screen?o=officer"') && xml.includes('action="/api/twilio/voice/dial-result?o=officer"'), `${name}: the same screening as today's menu`);
        assert.ok(!xml.includes("<Gather"), name);
      }
      const none = (await languageStep(req({ m: token(), n: "1" }, { Digits: "2" }), { ...d, fallback: () => null })).toString();
      assert.ok(none.includes(CLOSED_EN) && none.includes("<Hangup/>") && !none.includes("<Dial"), `${name}: no fallback number`);
    }
    // choosing who to ring fails: the same
    const xml = await pick("1", {}, fake({ open: async () => { throw new Error("db down"); } }));
    assert.ok(xml.includes(`>${FALLBACK}</Number>`));
  } finally {
    console.error = quiet;
  }
});

// ───────────────────────── ringing the other phone ─────────────────────────
test("the answering phone hears the option's screen words in ITS language, then presses 1", async () => {
  const t = token();
  const ask = async (langs: readonly ("en" | "es")[]) => (await screenStep(req({ m: t, l: "es", o: "events" }, { To: DUTY }, NOW), fake({ answerer: async () => langs }))).toString();
  let xml = await ask(["en"]);
  assert.ok(xml.includes("A call from Hemophilia Outreach of El Paso, for the events line.") && xml.includes("Press 1 to accept.") && !xml.includes("Llamada de"));
  xml = await ask(["es"]);
  assert.ok(xml.includes("Llamada de Hemophilia Outreach of El Paso para la línea events.") && xml.includes("Oprima 1 para contestar."));
  xml = await ask(["en", "es"]);
  assert.ok(xml.includes("A call from") && xml.includes("Llamada de"), "both when the person's language isn't known");
  assert.equal((xml.match(/Press 1 to accept/g) ?? []).length, 2, "said twice, as today");
  const a = q(action(xml));
  assert.deepEqual([a.get("m"), a.get("l"), a.get("o")], [t, "es", "events"]);
  assert.ok(action(xml).startsWith(V2_PATHS.accept));
  // the version can't be read: today's generic officer words, still screened
  const generic = (await screenStep(req({ m: t, l: "en", o: "events" }), fake({ loadMenu: async () => { throw new Error("db"); } }))).toString();
  assert.ok(generic.includes("for an officer") && generic.includes("<Gather"));
  // accept: only 1 connects
  assert.ok(!(await acceptStep(req({ m: t, l: "en", o: "events" }, { Digits: "1" }), fake())).toString().includes("<Hangup/>"));
  assert.ok((await acceptStep(req({ m: t, l: "en", o: "events" }, { Digits: "2" }), fake())).toString().includes("<Hangup/>"));
});

test("after the dial: connected ends; not connected goes to voicemail; the system off says so", async () => {
  const run = (params: Record<string, string>, d = fake()) => dialResultStep(req({ m: token(), l: "en", o: "events" }, params), d).then((t) => t.toString());
  assert.ok((await run({ DialBridged: "true" })).includes("<Hangup/>"));
  for (const p of [{ DialCallStatus: "completed" }, { DialCallStatus: "no-answer" }, {}] as Record<string, string>[]) assert.ok((await run(p)).includes(`${V2_PATHS.voicemail}?`), JSON.stringify(p));
  assert.ok((await run({}, fake({ phoneOn: async () => false }))).includes(CLOSED_EN));
  assert.ok((await run({ DialBridged: "true" }, fake({ phoneOn: async () => false }))).includes("<Hangup/>"), "a connected call is not cut off");
});

// ───────────────────────── voicemail ─────────────────────────
const vm = (o: string, l: "en" | "es", d: V2Deps, params: Record<string, string> = {}) => voicemailStep(req({ m: token(), l, o }, params), d).then((t) => t.toString());

test("voicemail with the option's own greeting: its words, then the notices, then the beep; tagged with id, language and version", async () => {
  for (const [o, l, own] of [["events", "en", "Nobody is at events right now."], ["events", "es", "Nadie está en events ahora."], ["leave", "en", "Leave us a note."], ["leave", "es", "Déjenos una nota."]] as const) {
    const d = fake();
    const xml = await vm(o, l, d);
    const notices = l === "en" ? "It will be recorded." : "Su mensaje se grabará.";
    assert.ok(order(xml, own, notices, "<Record"), `${o} ${l}: ${xml}`);
    assert.ok(!xml.includes(l === "en" ? "Nobody can answer right now." : "En este momento nadie puede contestar."), "replaces only the opening sentence");
    assert.ok(!xml.includes(l === "en" ? "Esa no" : "That is not") && says(xml).every((s) => (l === "en" ? !/[áéíóñ]/.test(s) : true)), "the caller's language only");
    assert.deepEqual(d.offered, [{ callSid: CALL_SID, from: "+19155550177", tag: { mailbox: o, language: l, menuVersionId: VID } }]);
    const a = /<Record action="([^"]+)"[^>]*recordingStatusCallback="([^"]+)"/.exec(xml)!;
    assert.ok(a[1].replace(/&amp;/g, "&").startsWith(V2_PATHS.done) && a[2].replace(/&amp;/g, "&").startsWith(V2_PATHS.recording));
    assert.deepEqual([q(a[2].replace(/&amp;/g, "&")).get("o"), q(a[2].replace(/&amp;/g, "&")).get("l")], [o, l]);
  }
});

test("voicemail without one: the shared greeting, in the caller's language; a message option never gets here with words of its own", async () => {
  for (const o of ["plain", "quiet", "info"]) {
    for (const l of ["en", "es"] as const) {
      const d = fake();
      const xml = await vm(o, l, d);
      assert.ok(xml.includes(l === "en" ? "Nobody can answer right now. You may leave a message." : "En este momento nadie puede contestar. Puede dejar un mensaje"), `${o} ${l}`);
      assert.deepEqual((d.offered[0].tag as { mailbox: string }).mailbox, o);
    }
  }
});

test("voicemail when the version can't be read: the shared greeting, still recorded, filed under the option id and the pinned version", async () => {
  const quiet = console.error;
  console.error = () => {};
  try {
    const d = fake({ loadMenu: async () => { throw new Error("db down"); } });
    const xml = await vm("events", "en", d);
    assert.ok(xml.includes("Nobody can answer right now.") && xml.includes("<Record"));
    assert.deepEqual(d.offered[0].tag, { mailbox: "events", language: "en", menuVersionId: VID });
  } finally {
    console.error = quiet;
  }
});

test("voicemail: over a limit says 'call again' in the caller's language; ids that could never be an option are refused; the system off says closed", async () => {
  assert.ok((await vm("events", "es", fake({ offer: async () => false }))).includes("No pudimos comunicar su llamada"));
  for (const o of ["", "Events", "spanish", "closed", "../x", "a".repeat(30), "1a"]) {
    const d = fake();
    assert.ok((await vm(o, "en", d)).includes(CLOSED_EN), `"${o}"`);
    assert.equal(d.offered.length, 0, o);
  }
  assert.ok((await vm("events", "en", fake({ phoneOn: async () => false }))).includes(CLOSED_EN));
});

test("after the message: thanks, or 'no message' when it was too short; the recording callback is tagged, or untagged without a good token", async () => {
  const done = (params: Record<string, string>, l = "en") => doneStep(req({ l }, params), 2).toString();
  assert.ok(done({ RecordingDuration: "12" }).includes("Thank you. Your message was recorded."));
  assert.ok(done({ RecordingDuration: "1" }).includes("We did not get a message."));
  assert.ok(done({ RecordingDuration: "12" }, "es").includes("Gracias. Su mensaje quedó grabado."));
  assert.ok(doneStep(req({ l: "xx" }), 2).toString().includes("<Hangup/>"));

  const d = fake();
  await recordingStep(req({ m: token(), l: "es", o: "leave" }, { RecordingStatus: "completed", RecordingSid: `RE${"b".repeat(32)}`, RecordingDuration: "9" }), d);
  assert.deepEqual((d.reported[0] as { tag: unknown }).tag, { mailbox: "leave", language: "es", menuVersionId: VID });
  const stale = fake();
  await recordingStep(req({ m: "bad", l: "es", o: "leave" }, { RecordingStatus: "absent" }), stale);
  assert.equal((stale.reported[0] as { tag: unknown }).tag, null, "the message is still kept; it just carries no new-menu tag");
});

// ───────────────────────── who would be rung ─────────────────────────
function ringFake(facts: Partial<MemberFacts>, line: { numberId?: string | null; verified?: boolean } = {}): RingDeps {
  const owner = "owner-1";
  const routing = { numbers: [{ id: "n1", ownerId: owner, number: DUTY, addedAt: "x", verifiedAt: line.verified === false ? null : "2026-11-01T00:00:00.000Z", challenge: null }], options: {} };
  const duty = { events: { en: line.numberId === undefined ? "n1" : line.numberId, es: "n1" } };
  return {
    sources: async () => ({ routing, duty, hours: undefined, backups: undefined }), people: async () => [{ id: owner, name: "Owner" }], hoep: () => HOEP,
    members: async (ids) => new Map(ids.map((id) => [id, { ringNumberId: null, facts: { speaksEn: true, speaksEs: true, available: true, hours: null, onBoard: true, pledged: true, hasNumber: true, ...facts } }])),
    advance: async () => 0,
  };
}

test("resolveTarget: the line's number and hours, then the owner's facts, then the caller's language: the person on duty is the one candidate", async () => {
  let r = await resolveTarget("events", "en", NOW, ringFake({}));
  assert.deepEqual(r, { candidates: [{ numberId: "n1", number: DUTY, ownerId: "owner-1", tier: 1 }], why: null });
  const cases: [Partial<MemberFacts>, string][] = [
    [{ pledged: false }, "no_pledge"], [{ available: false }, "switched_off"], [{ hasNumber: false }, "no_number"], [{ onBoard: false }, "not_board"],
    [{ speaksEn: false, speaksEs: true }, "language"], [{ speaksEn: false, speaksEs: false }, "no_language"],
    [{ hours: { days: [0], start: "09:00", end: "17:00" } }, "outside_hours"], // NOW is a Thursday
  ];
  for (const [facts, why] of cases) {
    r = await resolveTarget("events", "en", NOW, ringFake(facts));
    assert.deepEqual(r, { candidates: [], why }, why);
  }
  // the same person, a Spanish caller: needs Spanish
  assert.equal((await resolveTarget("events", "es", NOW, ringFake({ speaksEs: false }))).why, "language");
  assert.deepEqual((await resolveTarget("events", "es", NOW, ringFake({ speaksEn: false }))).why, null);
  // the line itself
  assert.equal((await resolveTarget("events", "en", NOW, ringFake({}, { numberId: null }))).why, "unassigned");
  assert.equal((await resolveTarget("events", "en", NOW, ringFake({}, { verified: false }))).why, "unverified");
  assert.equal((await resolveTarget("other", "en", NOW, ringFake({}))).why, "unassigned", "a line nobody set");
  // reading anything can fail: that throws, and the call then rings the fallback
  await assert.rejects(resolveTarget("events", "en", NOW, { ...ringFake({}), members: async () => { throw new Error("db"); } }));
  // LineDestination now says whose number it is
  const d = ringFake({});
  const s = await d.sources();
  assert.deepEqual(lineDestination(lineSettings(s, "events", "en"), parseRouting(s.routing), new Set(["owner-1"]), NOW, HOEP), { ring: true, number: DUTY, ownerId: "owner-1" });
});

test("preflight: every ring line in both languages, would it ring now, and why not; timing is normal, the rest needs fixing", async () => {
  const p = await preflight(MENU, NOW, ringFake({ speaksEs: false }));
  assert.deepEqual(p.lines.map((l) => `${l.optionId}/${l.language}`), ["events/en", "events/es", "plain/en", "plain/es"], "ring options only, English then Spanish");
  const by = Object.fromEntries(p.lines.map((l) => [`${l.optionId}/${l.language}`, l]));
  assert.deepEqual([by["events/en"].would, by["events/en"].why, by["events/es"].would, by["events/es"].why, by["events/es"].structural], [true, null, false, "language", true]);
  assert.equal(by["plain/en"].why, "unassigned", "a line with no duty set");
  assert.deepEqual([p.total, p.wouldRing, p.structural], [4, 1, 3]);
  assert.deepEqual(by["events/en"].label, { en: "events en", es: "events es" });
  const night = await preflight(MENU, NOW, ringFake({ hours: { days: [0], start: "09:00", end: "17:00" } }));
  assert.equal(night.lines.find((l) => l.optionId === "events" && l.language === "en")!.structural, false, "outside hours is normal");
  assert.deepEqual(["closed", "outside_hours", "switched_off"].map((w) => isStructural(w as never)), [false, false, false]);
  for (const w of ["unassigned", "unverified", "not_board", "no_pledge", "no_number", "no_language", "language", "hours_unreadable"]) assert.equal(isStructural(w as never), true, w);
  assert.equal(holdsPhoneNumber(p), false, "a preflight never carries a number");
  assert.deepEqual(await preflight({ schema: 1, options: [MENU.options[1]] }, NOW, ringFake({})), { lines: [], total: 0, wouldRing: 0, structural: 0 });
});

// ───────────────────────── the switch, the pinned version and the entry order (DEV database) ─────────────────────────
/** An approved version, newer than every real one. The table only allows this as a rollback (a draft needs a test and a second person). */
async function version(def: unknown, minutesFromNow: number, _origin = "rollback") {
  const id = randomUUID();
  versions.push(id);
  await prisma.phoneMenuVersion.create({
    data: { id, status: "approved", origin: "rollback", definition: def as Prisma.InputJsonValue, approvedAt: new Date(Date.now() + minutesFromNow * 60_000), approvedById: "check-phone-v2", restoredFromId: VERSION_ONE_ID },
  });
  return id;
}
async function actor(name: string) {
  const p = await prisma.patient.create({ data: { email: `v2${Date.now()}.${name}@hemoelpaso.org`, role: "board", source: "web", contactProfile: { create: { firstName: name, lastName: "V2" } } } });
  patients.push(p.id);
  return { id: p.id, name: `${name} V2` };
}
const noticeMails = () => emailOutbox().filter((m) => m.kind === "ADMIN_CHANGE_NOTICE");
const officers = ["president", "vicepresident", "secretary", "treasurer"].map((l) => `${l}@${emailDomain()}`).sort();
const sign = (url: string, params: Record<string, string>) => createHmac("sha1", AUTH).update(url + Object.keys(params).sort().map((k) => k + params[k]).join("")).digest("base64");
async function hit(handler: (r: NextRequest) => Promise<Response>, path: string, params: Record<string, string> = {}, signed = true) {
  const all = { AccountSid: SID, CallSid: `CA${randomUUID().replace(/-/g, "")}`, From: "+19155550177", ...params };
  const res = await handler(new NextRequest(`${BASE}${path}`, {
    method: "POST", body: new URLSearchParams(all).toString(),
    headers: { "content-type": "application/x-www-form-urlencoded", ...(signed ? { "x-twilio-signature": sign(`${BASE}${path}`, all) } : {}) },
  }));
  return { status: res.status, text: await res.text() };
}
const setSwitch = (value: unknown) => prisma.appSetting.upsert({ where: { key: MENU_V2_KEY }, create: { key: MENU_V2_KEY, value: value as Prisma.InputJsonValue }, update: { value: value as Prisma.InputJsonValue } });
const GOLDEN = readFileSync("scripts/fixtures/phone-fixed/greeting-1.xml", "utf8");

test("the switch is read fail-closed: off, damaged, unreadable and slow all mean today's menu", async () => {
  const quiet = console.error;
  console.error = () => {};
  try {
    const current = { id: VID, number: 9, origin: "draft", approvedAt: NOW, menu: MENU };
    const read = (raw: unknown, c: unknown = current) => async () => ({ raw, current: c as never });
    assert.deepEqual((await menuV2ForCall(50, read(menuV2Row(true, null, NOW))))?.versionId, VID);
    for (const raw of [undefined, menuV2Row(false, null, NOW), "on", { on: true }]) assert.equal(await menuV2ForCall(50, read(raw)), null);
    assert.equal(await menuV2ForCall(50, read(menuV2Row(true, null, NOW), null)), null, "on, but no approved version");
    assert.equal(await menuV2ForCall(50, read(menuV2Row(true, null, NOW), { ...current, menu: null })), null, "on, but the version fails the validator");
    assert.equal(await menuV2ForCall(50, async () => { throw new Error("db"); }), null);
    assert.equal(await menuV2ForCall(20, () => new Promise(() => {})), null, "slow");
  } finally {
    console.error = quiet;
  }
});

test("turning it on is refused without a readable, valid approved version; the preflight warns and never blocks", async () => {
  const who = await actor("Switcher");
  clearEmailOutbox();
  // a newer approved version that fails the validator is the CURRENT one
  const bad = await version({ schema: 1, options: [{ id: "Bad Id", type: "ring" }] }, 120);
  assert.deepEqual(await setMenuV2(who, true, NOW), { ok: false, error: "no_valid_version" });
  await backgroundSettled();
  assert.equal(await row(MENU_V2_KEY), undefined, "nothing stored");
  assert.equal(noticeMails().length, 0, "nobody emailed");
  assert.equal((await prisma.auditLog.count({ where: { resourceType: "PhoneMenuV2", createdAt: { gte: startedAt } } })), 0);
  const view = await menuV2View(NOW);
  assert.deepEqual([view.damagedVersion, view.version, view.state], [true, null, "off"]);
  // turning it OFF is always allowed (a no-op here)
  assert.deepEqual(await setMenuV2(who, false, NOW), { ok: true, changed: false, preflight: null });
  await prisma.phoneMenuVersion.deleteMany({ where: { id: bad } });

  // a valid current version: it goes on even though the preflight finds nobody to ring (warnings, not a block)
  const good = await version(MENU, 121);
  const on = await setMenuV2(who, true, NOW);
  assert.ok(on.ok && on.changed);
  assert.ok(on.ok && on.preflight && on.preflight.structural > 0 && on.preflight.total === 4, "warnings came back");
  await backgroundSettled();
  const stored = readMenuV2(await row(MENU_V2_KEY));
  assert.deepEqual([stored.state, stored.state === "on" && stored.setById], ["on", who.id]);
  assert.equal((await menuV2View()).version?.id, good);
  assert.equal((await menuV2ForCall(3000))?.versionId, good);
});

test("every change is audited with ids only and emails the four officers in both languages; a repeat changes and sends nothing", async () => {
  const who = await actor("Auditor");
  await version(MENU, 122);
  clearEmailOutbox();
  await prisma.appSetting.deleteMany({ where: { key: MENU_V2_KEY } });
  assert.equal((await setMenuV2(who, true)).ok, true);
  await backgroundSettled();
  const mails = noticeMails();
  assert.deepEqual(mails.map((m) => m.to).sort(), officers);
  assert.match(mails[0].subject, /New phone menu switched on \/ Nuevo menú telefónico activado/);
  assert.ok(mails[0].html.includes(who.name) && mails[0].html.includes("/admin/settings/phone"));
  assert.ok(!holdsPhoneNumber(mails[0].html));
  const audit = await prisma.auditLog.findMany({ where: { resourceType: "PhoneMenuV2", patientId: who.id } });
  assert.equal(audit.length, 1);
  assert.equal(audit[0].action, "PHONE_MENU_V2_ON");
  assert.deepEqual(Object.keys(audit[0].changes as object).sort(), ["on", "versionId", "was"]);
  assert.equal(holdsPhoneNumber(audit[0]), false);

  clearEmailOutbox();
  assert.deepEqual((await setMenuV2(who, true)).ok && (await setMenuV2(who, true) as { changed: boolean }).changed, false);
  await backgroundSettled();
  assert.equal(noticeMails().length, 0, "already on: nothing sent");

  assert.equal((await setMenuV2(who, false)).ok, true);
  await backgroundSettled();
  assert.equal(noticeMails().length, 4);
  assert.match(noticeMails()[0].subject, /switched off/);
  assert.equal((await prisma.auditLog.findMany({ where: { resourceType: "PhoneMenuV2", patientId: who.id }, orderBy: { createdAt: "asc" } })).map((a) => a.action).join(), "PHONE_MENU_V2_ON,PHONE_MENU_V2_OFF");
  assert.match(menuV2NoticeFor({ on: false, actorName: "X", versionNumber: 3 }).linesEn[0], /A call already in progress finishes on the menu it started with/);
});

test("only the settings account can change it; the President and Vice President can only look", () => {
  const route = readFileSync("src/app/api/admin/settings/phone-menu-v2/route.ts", "utf8");
  const put = route.slice(route.indexOf("export async function PUT"));
  assert.ok(/requirePermission\("canManagePhoneRouting"\)/.test(put.slice(0, 200)), "PUT checks first");
  const get = route.slice(route.indexOf("export async function GET"), route.indexOf("export async function PUT"));
  assert.ok(/requireAnyPermission\(\["canManagePhoneRouting", "canSwapPhoneDuty"\]\)/.test(get.slice(0, 220)));
  assert.ok(!/DELETE|POST/.test(route.replace(/\/\*[\s\S]*?\*\//g, "")), "no other way to change it");
  const can = (role: string, boardRoles: string[]) => resolvePermissions(role, boardRoles as never, DEFAULT_MATRIX).has("canManagePhoneRouting");
  assert.deepEqual([can("admin", []), can("board", ["PRESIDENT"]), can("board", ["VICE_PRESIDENT"]), can("board", ["SECRETARY"])], [true, false, false, false]);
});

test("entry order: phone_system off, then closed, then the new menu, otherwise today's fixed menu", async () => {
  const quiet = console.error;
  console.error = () => {};
  const id = await version(MENU, 130);
  const call = async () => (await hit(voice, "/api/twilio/voice")).text;
  try {
    await setPhoneSystem(true);
    await prisma.appSetting.deleteMany({ where: { key: CLOSED_KEY } });
    // off or no row: the fixed menu, byte for byte
    await prisma.appSetting.deleteMany({ where: { key: MENU_V2_KEY } });
    assert.equal(await call(), GOLDEN);
    await setSwitch(menuV2Row(false, null, new Date()));
    assert.equal(await call(), GOLDEN);
    // damaged is off
    await setSwitch({ on: "yes" });
    assert.equal(await call(), GOLDEN);
    // on with a valid version: the new opening, with a token that pins that version
    await setSwitch(menuV2Row(true, null, new Date()));
    let xml = await call();
    assert.ok(order(xml, `action="${V2_PATHS.language}?m=`, "Thank you for calling", "Gracias por llamar", "For English, press 1"), xml);
    assert.ok(!xml.includes("/api/twilio/voice/menu?try"), "not the fixed gather");
    const m = q(action(xml.replace(/&amp;/g, "&"))).get("m")!;
    assert.equal(readCallToken(m, AUTH, new Date())?.versionId, id);
    // closed beats the new menu
    const now = new Date();
    await prisma.appSetting.deleteMany({ where: { key: CLOSED_KEY } });
    await prisma.appSetting.create({ data: { key: CLOSED_KEY, value: closedRow(addDaysToKey(siteDateKey(now), 3), null, now) as unknown as Prisma.InputJsonValue } });
    xml = await call();
    assert.ok(xml.includes("We are not taking calls through") && !xml.includes("For English, press 1"), "closed wins");
    await prisma.appSetting.deleteMany({ where: { key: CLOSED_KEY } });
    // phone_system off beats everything: the fallback forward, not the menu
    await setPhoneSystem(false);
    xml = await call();
    assert.ok(!xml.includes("For English, press 1") && !xml.includes("/api/twilio/voice/menu?try"), "switched off");
    await setPhoneSystem(true);
    // on, but the newest approved version can't be played: today's menu
    const broken = await version({ schema: 1, options: [] }, 131);
    assert.equal(await call(), GOLDEN);
    await prisma.phoneMenuVersion.deleteMany({ where: { id: broken } });
    // all three are read together: one timeout, whatever the three do
    const t0 = Date.now();
    const entry = await readEntry(new Date(), 3000);
    assert.ok(Date.now() - t0 < 2500 && entry.on && entry.v2?.versionId === id);
  } finally {
    console.error = quiet;
  }
});

test("a signed v2 route answers; an unsigned one is refused", async () => {
  const t = newCallToken(VID, AUTH, new Date());
  const path = `${V2_PATHS.language}?m=${t}&n=2`;
  const good = await hit(languageRoute, path, { Digits: "9" });
  assert.equal(good.status, 200);
  assert.ok(good.text.includes(GOODBYE_EN));
  assert.equal((await hit(languageRoute, path, { Digits: "9" }, false)).status, 403);
});

test("the version is pinned for the whole call: an approval or a rollback in the middle changes nothing for a call in progress", async () => {
  const say = (text: string): MenuDefinition => ({ schema: 1, options: [{ ...(MENU.options[1] as object), en: { label: "Info", menuText: "For news", text }, es: { label: "Info", menuText: "Para noticias", text } } as never] });
  const idA = await version(say("Version A says this."), 140);
  const t = newCallToken(idA, AUTH, new Date());
  // the real way a call reads its menu (a message option needs nothing else)
  const inCall = async () => (await optionStep(req({ m: t, l: "en", k: "", r: "1", n: "1" }, { Digits: "1" }, new Date()), { ...fake(), loadMenu: v2Deps().loadMenu })).toString();
  assert.ok((await inCall()).includes("Version A says this."));
  const { currentMenu } = await import("../src/lib/phone/menu/store");
  // an approval: a newer approved version becomes the current one
  const idB = await version(say("Version B says this."), 141);
  assert.equal((await currentMenu())?.id, idB, "B is current now");
  assert.ok((await inCall()).includes("Version A says this."), "the call that began on A still plays A");
  // a rollback to A: yet another row, newest
  const idC = await version(say("Version A says this."), 142, "rollback");
  assert.equal((await currentMenu())?.id, idC);
  assert.ok((await inCall()).includes("Version A says this."));
  // a call that begins now is pinned to whatever is current then
  await setSwitch(menuV2Row(true, null, new Date()));
  assert.equal((await menuV2ForCall(3000))?.versionId, idC);
  // the pinned row must be APPROVED: a draft's (here a discarded one's) id in a token plays nothing, and the call rings the fallback
  const draft = randomUUID();
  versions.push(draft);
  await prisma.phoneMenuVersion.create({ data: { id: draft, status: "discarded", origin: "draft", definition: say("A draft.") as unknown as Prisma.InputJsonValue } });
  const quiet = console.error;
  console.error = () => {};
  try {
    const xml = (await optionStep(req({ m: newCallToken(draft, AUTH, new Date()), l: "en", k: "", r: "1", n: "1" }, { Digits: "1" }, new Date()), { ...fake(), loadMenu: v2Deps().loadMenu })).toString();
    assert.ok(!xml.includes("A draft.") && xml.includes(`>${FALLBACK}</Number>`));
  } finally {
    console.error = quiet;
  }
});

// ───────────────────────── nothing else moved ─────────────────────────
test("every v2 route is wrapped in twilioWebhook and nothing under it reads the caller's number into a log or an address", () => {
  const files = readdirSync("src/app/api/twilio/voice/v2", { recursive: true, withFileTypes: false }) as string[];
  const routes = files.filter((f) => f.endsWith("route.ts"));
  assert.equal(routes.length, 8);
  for (const f of routes) assert.match(readFileSync(`src/app/api/twilio/voice/v2/${f}`, "utf8"), /export const POST = twilioWebhook\(/, f);
  const steps = readFileSync("src/lib/phone/v2/steps.ts", "utf8");
  assert.ok(!/console\.\w+\([^)]*(From|params\.To|Digits)/.test(steps), "no number or digits in a log");
  assert.ok(!/(From|params\.To)[^;\n]*\bto\(/.test(steps), "no number in an address");
});

test("version 1 plays on the new menu: a language, then Events and Officer, both ring lines", () => {
  const v1 = versionOne();
  assert.deepEqual(v1.options.map((o) => o.id), ["events", "officer"]);
});
