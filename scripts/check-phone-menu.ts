/**
 * Phone menu versions. Run: npm run check:phone-menu
 * (db-guard refuses production; DEV database. Database writes are rolled back, or are throw-away rows that are removed;
 * the stored phone settings are put back. Nothing rings and nothing is sent.)
 *  - the validator: shape, limits, characters a voice can't read, both languages, reserved fields refused
 *  - version 1: exactly what the migration inserts, and today's screening words and officer line
 *  - the spoken script, the difference between two versions, and who may approve (before launch and after)
 *  - who answers a line and when: stored outside versions, inherited from today's menu, never "any time" by accident
 *  - the database refuses a second open draft, a self-approval and an untested submit
 *  - drafts: start, save (a new revision, no longer tested), discard (final); admin routes ask permission first
 *  - new-menu duty and hours: the language rule, inheritance after an override, audit and officer email
 *  - the test number: verified by a code call, never a duty target
 *  - the test call end to end with signed requests: every step checks again; it can neither dial nor record
 *  - the live phone line uses none of this
 */
import "./_load-env";
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { after, before, test } from "node:test";
import { Prisma } from "@prisma/client";
import { NextRequest } from "next/server";
import { prisma } from "../src/lib/db";
import { emptyRouting, parseRouting, type Routing } from "../src/lib/phone/definitions";
import { emailDomain } from "../src/lib/site";
import { PROMPT_IDS, promptText, type PromptId } from "../src/lib/phone/prompts";
import { ROUTING_KEY } from "../src/lib/phone/store";
import { LIMITS, checkMenu, voicemailTag, type Issue, type MenuDefinition, type MenuOption } from "../src/lib/phone/menu/definition";
import { VERSION_ONE_ID, versionOne } from "../src/lib/phone/menu/version-one";
import { menuScript, openingScript } from "../src/lib/phone/menu/script";
import { diffMenus } from "../src/lib/phone/menu/diff";
import { approvedPreLaunch, menuLaunched, VP_PRE_LAUNCH, type Launched } from "../src/lib/phone/menu/launch";
import { MENU_V2_KEY, menuV2Row } from "../src/lib/phone/menu-v2-rules";
import { mayDecide, mayReview, previousOf, underException, type Decider, type Lineage, type VersionFacts } from "../src/lib/phone/menu/rules";
import { approveDraft, rejectDraft, rollBack, rollbackTarget, submitDraft, withdrawDraft, type DecidingActor } from "../src/lib/phone/menu/approval";
import { menuReviewView } from "../src/lib/phone/menu/view";
import { POST as submitRoute } from "../src/app/api/admin/settings/phone-menu/submit/route";
import { MENU_DUTY_KEY, MENU_HOURS_KEY, TEST_NUMBER_KEY, inheritedFrom, lineDestination, lineSettings, type LineSources } from "../src/lib/phone/menu/lines";
import { currentMenu } from "../src/lib/phone/menu/store";
import { menuEditView, menuPageView } from "../src/lib/phone/menu/view";
import { NEW_OPTION_ID, moveOption, newOption, newOptionId, withType } from "../src/lib/phone/menu/editing";
import { warningsFor } from "../src/lib/phone/menu/warnings";
import { checkAssignment, lineGaps, type OwnerFacts } from "../src/lib/phone/menu/targets";
import { changeEntry, lineInput } from "../src/lib/phone/menu/duty";
import { createDraft, discardDraft, saveDraft } from "../src/lib/phone/menu/drafts";
import { setLineDuty, setLineHours } from "../src/lib/phone/menu/line-service";
import { TEST_LIMITS, TEST_MAX_CALL_SECONDS, TEST_RING_SECONDS, TEST_TOKEN_TTL_MS, startMenuTest } from "../src/lib/phone/menu/test-call";
import { TEST_MAX_ROUNDS, TEST_PATHS, testOption } from "../src/lib/phone/menu/test-player";
import { readTestToken, signTestToken } from "../src/lib/phone/menu/test-token";
import { addTestNumber, removeTestNumber, startTestNumberVerification } from "../src/lib/phone/test-number-service";
import { readTestNumber } from "../src/lib/phone/test-number";
import { confirmVerification, numberToRing, verificationWaiting } from "../src/lib/phone/service";
import { BoardRoleType } from "@prisma/client";
import { PLEDGE_VERSION } from "../src/content/legal/pledge";
import { backgroundSettled } from "../src/lib/background";
import { clearEmailOutbox, emailOutbox } from "../src/lib/email/send";
import { clearTwilioOutbox, twilioOutbox } from "../src/lib/twilio/outbox";
import { RATE_LIMIT_PREFIX } from "../src/lib/rate-limit";
import { siteWeekdayHour } from "../src/lib/datetime";
import type { CreateCall, OutboundCall } from "../src/lib/twilio/client";
import { holdsPhoneNumber } from "./_no-numbers";
import { restorePhoneSystem, savePhoneSystem, setPhoneSystem } from "./_phone-flag";
import { POST as testAnswerRoute } from "../src/app/api/twilio/voice/menu-test/route";
import { POST as testLanguageRoute } from "../src/app/api/twilio/voice/menu-test/language/route";
import { POST as testOptionRoute } from "../src/app/api/twilio/voice/menu-test/option/route";

const MIGRATION = "prisma/migrations/20261207120100_phone_menu_versions/migration.sql";
const tag = `menu${Date.now()}`;
const KEYS = [ROUTING_KEY, MENU_DUTY_KEY, MENU_HOURS_KEY, TEST_NUMBER_KEY];
const startedAt = new Date();
const patients: string[] = [];
let stored: { key: string; value: Prisma.JsonValue }[] = [];
/** A draft somebody left open on the dev database: set aside while this runs, then reopened. */
let setAside: { id: string; status: string }[] = [];
let switchBefore: Awaited<ReturnType<typeof savePhoneSystem>>;

before(async () => {
  stored = await prisma.appSetting.findMany({ where: { key: { in: KEYS } }, select: { key: true, value: true } });
  switchBefore = await savePhoneSystem();
  setAside = await prisma.phoneMenuVersion.findMany({ where: { status: { in: ["draft", "submitted"] } }, select: { id: true, status: true } });
  for (const v of setAside) await prisma.phoneMenuVersion.update({ where: { id: v.id }, data: { status: "discarded" } });
});
after(async () => {
  await restorePhoneSystem(switchBefore);
  await prisma.appSetting.deleteMany({ where: { key: { in: KEYS } } });
  for (const row of stored) await prisma.appSetting.create({ data: { key: row.key, value: row.value as Prisma.InputJsonValue } });
  await prisma.phoneMenuVersion.deleteMany({ where: { createdById: { in: patients } } });
  for (const v of setAside) await prisma.phoneMenuVersion.update({ where: { id: v.id }, data: { status: v.status } });
  await prisma.appSetting.deleteMany({ where: { key: { startsWith: `${RATE_LIMIT_PREFIX}phone.menu_test.` }, updatedAt: { gte: startedAt } } });
  await prisma.auditLog.deleteMany({ where: { OR: [{ patientId: { in: patients } }, { resourceType: { in: ["PhoneMenuVersion", "PhoneMenuLine", "PhoneTestNumber"] }, createdAt: { gte: startedAt } }] } });
  await prisma.emailLog.deleteMany({ where: { sentAt: { gte: startedAt }, templateType: "ADMIN_CHANGE_NOTICE" } });
  // pledges outlive their record: removed by hand (found by the tag when the record is already gone)
  await prisma.confidentialityPledge.deleteMany({ where: { OR: [{ patientId: { in: patients } }, { personName: { contains: tag } }] } });
  await prisma.patient.deleteMany({ where: { id: { in: patients } } });
  await prisma.$disconnect();
});

const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));
/* eslint-disable @typescript-eslint/no-explicit-any -- these tests hand the validator what a browser might send */
const changed = (change: (m: any) => void, base: MenuDefinition = versionOne()): unknown => { const m = copy(base); change(m); return m; };
const issues = (input: unknown, mode: "draft" | "complete" = "complete"): Issue[] => { const r = checkMenu(input, mode); return r.ok ? [] : r.issues; };
const has = (input: unknown, path: string, code: Issue["code"]) =>
  assert.ok(issues(input).some((i) => i.path === path && i.code === code), `${path} ${code}: ${JSON.stringify(issues(input))}`);

const message: MenuOption = { id: "o_news", type: "message", en: { label: "News", menuText: "For news", text: "We meet on Saturday." }, es: { label: "Noticias", menuText: "Para noticias", text: "Nos reunimos el sábado." } };
const voicemail: MenuOption = { id: "o_msg", type: "voicemail", en: { label: "Message", menuText: "To leave a message" }, es: { label: "Mensaje", menuText: "Para dejar un mensaje" } };
const threeKinds: MenuDefinition = { schema: 1, options: [versionOne().options[0], message, voicemail] };

// ───────────────────────── the validator ─────────────────────────
test("validator: version 1 and all three kinds pass, and come back unchanged", () => {
  for (const menu of [versionOne(), threeKinds]) assert.deepStrictEqual(checkMenu(menu, "complete"), { ok: true, menu });
});

test("validator: spaces are collapsed and closing punctuation dropped where the line adds its own", () => {
  const r = checkMenu(changed((m) => { m.options[0].en.menuText = "  For \n events,  "; m.options[0].en.screen.en = "for the events line."; m.options[1].es.label = "Línea".normalize("NFD"); }), "complete");
  assert.ok(r.ok);
  const [events, officer] = r.menu.options as Extract<MenuOption, { type: "ring" }>[];
  assert.deepEqual([events.en.menuText, events.en.screen.en, officer.es.label], ["For events", "for the events line", "Línea".normalize("NFC")]);
});

test("validator: both languages, up to 5 options, ids unique, readable and not reserved", () => {
  has(changed((m) => { delete m.options[0].es; }), "options.0.es", "shape");
  has(changed((m) => { m.options[1].es.menuText = " "; }), "options.1.es.menuText", "required");
  has(changed((m) => { m.options = []; }), "options", "option_count");
  has(changed((m) => { m.options = Array.from({ length: 6 }, (_, i) => ({ ...copy(m.options[0]), id: `o_${i}` })); }), "options", "option_count");
  assert.ok(checkMenu(changed((m) => { m.options = Array.from({ length: 5 }, (_, i) => ({ ...copy(m.options[0]), id: `o_${i}` })); }), "complete").ok);
  has(changed((m) => { m.options[1].id = "events"; }), "options.1.id", "duplicate_id");
  for (const id of ["spanish", "closed", "Events", "1x", "", "a".repeat(25), 3]) has(changed((m) => { m.options[0].id = id; }), "options.0.id", "bad_id");
  has(changed((m) => { m.options[0].type = "transfer"; }), "options.0", "shape");
  for (const bad of [null, [], "menu", {}, { schema: 2, options: [] }, { schema: 1, options: {} }]) assert.equal(checkMenu(bad, "draft").ok, false, JSON.stringify(bad));
});

test("validator: hours, reserved and unknown fields are refused, so nothing is approved that the line doesn't play", () => {
  has(changed((m) => { m.options[0].en.hours = null; }), "options.0.en.hours", "unknown_field");
  for (const field of ["backfill", "callback", "extra"]) has(changed((m) => { m.options[0][field] = true; }), `options.0.${field}`, "unknown_field");
  has(changed((m) => { m.greeting = "Hi"; }), "greeting", "unknown_field");
  has(changed((m) => { m.options[0].en.screen.fr = "x"; }), "options.0.en.screen.fr", "unknown_field");
  has(changed((m) => { m.options[1].en.screen = { en: "x", es: "y" }; }, threeKinds), "options.1.en.screen", "unknown_field");
  has(changed((m) => { m.options[2].es.text = "x"; }, threeKinds), "options.2.es.text", "unknown_field");
});

test("validator: limits, and text a voice reads badly", () => {
  const at = "options.1.en.text";
  assert.deepEqual(issues(changed((m) => { m.options[1].en.text = "a".repeat(LIMITS.message); }, threeKinds)), []);
  has(changed((m) => { m.options[1].en.text = "a".repeat(LIMITS.message + 1); }, threeKinds), at, "too_long");
  has(changed((m) => { m.options[0].en.label = "a".repeat(LIMITS.label + 1); }), "options.0.en.label", "too_long");
  for (const bad of ["Come 🎉", "a <break/>", "*stars*", "a\u0000b", "a​b", "#1", "a_b"]) has(changed((m) => { m.options[1].en.text = bad; }, threeKinds), at, "bad_chars");
  for (const bad of ["See www.example.org", "https://example.org", "write info@example.org"]) has(changed((m) => { m.options[1].en.text = bad; }, threeKinds), at, "has_address");
  for (const bad of ["Call HOEP", "H.O.E.P. news"]) has(changed((m) => { m.options[1].en.text = bad; }, threeKinds), at, "abbreviation");
  for (const bad of ["Press 4 for events", "Oprima para eventos"]) has(changed((m) => { m.options[0].en.menuText = bad; }), "options.0.en.menuText", "key_words");
  assert.deepEqual(issues(changed((m) => { m.options[1].es.text = "¿Preguntas? Llame después de las 5 p. m.; cuesta $10 & es en español."; }, threeKinds)), []);
});

test("validator: a draft may be unfinished, but not wrong", () => {
  const blank = { schema: 1, options: [{ id: "o_a", type: "ring", en: { label: "", menuText: "", screen: { en: "", es: "" } }, es: { label: "", menuText: "", screen: { en: "", es: "" } } }] };
  assert.ok(checkMenu(blank, "draft").ok);
  assert.ok(checkMenu({ schema: 1, options: [] }, "draft").ok);
  assert.ok(issues(blank).every((i) => i.code === "required") && issues(blank).length === 8);
  assert.equal(checkMenu(changed((m) => { m.options[0].en.label = "🎉"; }), "draft").ok, false);
});

// ───────────────────────── version 1 and the script ─────────────────────────
test("version 1 keeps today's screening words and officer line", () => {
  const [events, officer] = versionOne().options as Extract<MenuOption, { type: "ring" }>[];
  assert.deepEqual([events.id, officer.id], ["events", "officer"]);
  const en = menuScript(versionOne(), "en"), es = menuScript(versionOne(), "es");
  const heard = (s: typeof en, i: number) => { const o = s[i].outcome; assert.ok(o.type === "ring"); return [o.answererHears.en[0].text, o.answererHears.es[0].text]; };
  assert.deepEqual(heard(en, 0), [promptText("screen_events", "en"), promptText("screen_events", "es")]);
  assert.deepEqual(heard(es, 0), [promptText("screen_spanish", "en"), promptText("screen_spanish", "es")]);
  for (const side of [en, es]) assert.deepEqual(heard(side, 1), [promptText("screen_officer", "en"), promptText("screen_officer", "es")]);
  assert.equal(en[1].choice.text, promptText("menu_officer", "en").replace("3", "2"));
  assert.equal(es[1].choice.text, promptText("menu_officer", "es").replace("3", "2"));
  assert.deepEqual([en[0].choice.text, es[0].choice.text], ["For events, press 1.", "Para eventos, oprima 1."]);
  assert.notEqual(versionOne().options[0], versionOne().options[0], "a fresh copy each time");
});

test("script: the locked opening, then each kind of option in the caller's language", () => {
  assert.deepEqual(openingScript().map((l) => [l.lang, l.text]), [
    ["en", promptText("welcome", "en")], ["en", promptText("emergency", "en")],
    ["es", promptText("welcome", "es")], ["es", promptText("emergency", "es")],
    ["en", "For English, press 1."], ["es", "Para español, oprima 2."],
  ]);
  const [, news, msg] = menuScript(threeKinds, "es");
  assert.deepEqual(news.outcome, { type: "message", says: [{ lang: "es", text: "Nos reunimos el sábado." }] });
  assert.deepEqual(msg.outcome, { type: "voicemail", says: [{ lang: "es", text: promptText("voicemail_greeting", "es"), prompt: "voicemail_greeting" }] });
  assert.deepEqual([news.key, msg.key, msg.choice.text], [2, 3, "Para dejar un mensaje, oprima 3."]);
  const ring = menuScript(threeKinds, "en")[0].outcome;
  assert.ok(ring.type === "ring" && ring.unanswered[0].text === promptText("voicemail_greeting", "en"));
  assert.deepEqual(voicemailTag(msg as unknown as MenuOption, "es"), { mailbox: "o_msg", language: "es" });
});

// ───────────────────────── differences and approval ─────────────────────────
test("differences: matched by id, so a move is a move", () => {
  const same = diffMenus(versionOne(), versionOne());
  assert.ok(same.same && same.options.every((o) => o.status === "unchanged"));
  const next: MenuDefinition = { schema: 1, options: [versionOne().options[1], message] };
  (next.options[0] as Extract<MenuOption, { type: "ring" }>).es.screen.en = "for an officer, please";
  const d = diffMenus(versionOne(), next);
  assert.equal(d.same, false);
  assert.deepEqual(d.options.map((o) => [o.id, o.status, o.from, o.to, o.moved]), [["officer", "changed", 2, 1, true], ["o_news", "added", null, 2, false], ["events", "removed", 1, null, false]]);
  assert.deepEqual(d.options[0].fields, [{ field: "es.screen.en", before: "for an officer", after: "for an officer, please" }]);
  const retyped = diffMenus({ schema: 1, options: [voicemail] }, { schema: 1, options: [{ ...message, id: "o_msg" }] }).options[0];
  assert.deepEqual(retyped.fields.find((f) => f.field === "type"), { field: "type", before: "voicemail", after: "message" });
  assert.deepEqual(retyped.fields.find((f) => f.field === "en.text"), { field: "en.text", before: null, after: "We meet on Saturday." });
});

// ───────────────────────── the greeting for voicemail (noAnswer) ─────────────────────────
const GREETING = { en: "Nobody is free for events right now. We will call you back.", es: "Nadie está libre para eventos ahora. Le devolveremos la llamada." };
const mailGreeting = { en: "You have reached the message line.", es: "Llegó a la línea de mensajes." };
/** Version 1's events option and a voicemail option, each with their own greeting in both languages. */
const withGreetings = (): MenuDefinition => changed((m) => {
  for (const lang of ["en", "es"] as const) { m.options[0][lang].noAnswer = GREETING[lang]; m.options[2][lang].noAnswer = mailGreeting[lang]; }
}, threeKinds) as MenuDefinition;

test("noAnswer: missing or blank is valid and is the same thing; versionOne() has none", () => {
  assert.ok(!JSON.stringify(versionOne()).includes("noAnswer"));
  assert.deepEqual(issues(withGreetings()), []);
  const blank = checkMenu(changed((m) => { m.options[0].en.noAnswer = "   "; m.options[0].es.noAnswer = ""; m.options[2].en.noAnswer = ""; }, threeKinds), "complete");
  assert.deepStrictEqual(blank, { ok: true, menu: threeKinds }, "a blank is dropped, never stored as an empty string");
  const kept = checkMenu(withGreetings(), "complete");
  assert.ok(kept.ok && (kept.menu.options[0] as { en: { noAnswer?: string } }).en.noAnswer === GREETING.en);
  const cleaned = checkMenu(changed((m) => { m.options[0].en.noAnswer = "  Nobody  is free.\n "; m.options[0].es.noAnswer = "x"; }, threeKinds), "complete");
  assert.ok(cleaned.ok && (cleaned.menu.options[0] as { en: { noAnswer?: string } }).en.noAnswer === "Nobody is free.");
});

test("noAnswer: both languages or neither at complete; a draft may have one", () => {
  const oneSide = (kind: 0 | 2) => changed((m) => { m.options[kind].en.noAnswer = "Leave a note."; }, threeKinds);
  has(oneSide(0), "options.0.es.noAnswer", "one_side");
  has(oneSide(2), "options.2.es.noAnswer", "one_side");
  assert.ok(checkMenu(oneSide(0), "draft").ok && checkMenu(oneSide(2), "draft").ok);
  has(changed((m) => { m.options[0].es.noAnswer = "Deje una nota."; }, threeKinds), "options.0.en.noAnswer", "one_side");
});

test("noAnswer: only ring and voicemail options; the same limits and refusals as message text; warnings in the builder", () => {
  has(changed((m) => { m.options[1].en.noAnswer = "x"; }, threeKinds), "options.1.en.noAnswer", "unknown_field");
  const at = "options.0.en.noAnswer", set = (v: unknown) => changed((m) => { m.options[0].en.noAnswer = v; }, threeKinds);
  assert.deepEqual(issues(changed((m) => { m.options[0].en.noAnswer = "a".repeat(LIMITS.noAnswer); m.options[0].es.noAnswer = "a"; }, threeKinds)), []);
  has(set("a".repeat(LIMITS.noAnswer + 1)), at, "too_long");
  for (const bad of ["Come 🎉", "a <break/>", "*stars*", "a\u0000b", "#1"]) has(set(bad), at, "bad_chars");
  for (const bad of ["See www.example.org", "write info@example.org"]) has(set(bad), at, "has_address");
  for (const bad of ["Call HOEP", "H.O.E.P. news"]) has(set(bad), at, "abbreviation");
  has(set(7), at, "shape");
  // a menu line may not say "press"; a greeting is words and may
  assert.deepEqual(issues(changed((m) => { m.options[0].en.noAnswer = "Press the pound key when done."; m.options[0].es.noAnswer = "Listo."; }, threeKinds)), []);
  for (const [text, warning] of [["Call us at 9155550100", "digits"], ["Open 9-5", "range"], ["Back SOON please", "capitals"], ["Call/leave a note", "slash"]] as const) assert.ok(warningsFor(text).includes(warning), text);
});

test("noAnswer: switching between ring and voicemail keeps it; a message drops it", () => {
  const ring = withGreetings().options[0], mail = withGreetings().options[2];
  assert.equal((withType(ring, "voicemail") as { en: { noAnswer?: string } }).en.noAnswer, GREETING.en);
  assert.equal((withType(mail, "ring") as { es: { noAnswer?: string } }).es.noAnswer, mailGreeting.es);
  assert.ok(!JSON.stringify(withType(ring, "message")).includes("noAnswer"));
  assert.ok(!JSON.stringify(newOption("ring", "o_aaaaaaaa")).includes("noAnswer"));
});

test("noAnswer: the script says the option's words then the standard notices, or the shared greeting when there are none", () => {
  const withOwn = withGreetings();
  for (const lang of ["en", "es"] as const) {
    const [ring, , mail] = menuScript(withOwn, lang), [plain, , plainMail] = menuScript(threeKinds, lang);
    assert.ok(ring.outcome.type === "ring" && mail.outcome.type === "voicemail" && plain.outcome.type === "ring" && plainMail.outcome.type === "voicemail");
    const always = [{ lang, text: promptText("voicemail_notices", lang), prompt: "voicemail_notices" }];
    assert.deepEqual(ring.outcome.unanswered, [{ lang, text: GREETING[lang] }, ...always]);
    assert.deepEqual(mail.outcome.says, [{ lang, text: mailGreeting[lang] }, ...always]);
    assert.ok(ring.outcome.custom && mail.outcome.custom);
    const shared = [{ lang, text: promptText("voicemail_greeting", lang), prompt: "voicemail_greeting" }];
    assert.deepEqual(plain.outcome.unanswered, shared);
    assert.deepEqual(plainMail.outcome.says, shared);
    assert.ok(!("custom" in plain.outcome) && !("custom" in plainMail.outcome), "nothing extra without it");
  }
  assert.ok(!PROMPT_IDS.includes("leave_message" as PromptId), "no separate line before the tone: the notices lead to it");
  for (const lang of ["en", "es"] as const) assert.ok(/(After the tone|Después del tono)/.test(promptText("voicemail_notices", lang)));
  // one language side only (a draft): that side uses the greeting, the other the shared one
  const half = changed((m) => { m.options[0].en.noAnswer = "Back soon."; }, threeKinds) as MenuDefinition;
  const [en0] = menuScript(half, "en"), [es0] = menuScript(half, "es");
  assert.ok(en0.outcome.type === "ring" && en0.outcome.unanswered[0].text === "Back soon." && es0.outcome.type === "ring" && es0.outcome.unanswered[0].prompt === "voicemail_greeting");
});

test("noAnswer: the shared voicemail greeting is word for word what the live line said before; a greeting replaces only its opening", () => {
  // copied from prompts.ts as it was on main before the notices were split out; the live line plays exactly this
  const before = {
    en: "Nobody can answer right now. You may leave a message. It will be recorded. Please leave out medical details. If this is a medical emergency, hang up and call 9 1 1. After the tone, say your name and phone number, then your message. You have up to 2 minutes. When you are done, press the pound key.",
    es: "En este momento nadie puede contestar. Puede dejar un mensaje, que se grabará. Por favor no incluya detalles médicos. Si es una emergencia médica, cuelgue y llame al 9 1 1. Después del tono, diga su nombre y su número de teléfono, y luego su mensaje. Tiene hasta 2 minutos. Cuando termine, oprima la tecla numeral.",
  };
  const opening = { en: "Nobody can answer right now. You may leave a message.", es: "En este momento nadie puede contestar. Puede dejar un mensaje" };
  for (const lang of ["en", "es"] as const) {
    assert.equal(promptText("voicemail_greeting", lang), before[lang]);
    assert.ok(before[lang].startsWith(opening[lang]), "the opening is the first sentence only");
    const notices = promptText("voicemail_notices", lang);
    // every standard notice is still said after a greeting of the option's own
    const items = lang === "en"
      ? ["recorded", "medical details", "9 1 1", "your name and phone number", "up to 2 minutes", "pound key"]
      : ["grabará", "detalles médicos", "9 1 1", "su nombre y su número de teléfono", "hasta 2 minutos", "tecla numeral"];
    for (const item of items) assert.ok(notices.includes(item) && before[lang].includes(item), `${lang}: ${item}`);
  }
  // the live line's voicemail still plays that prompt, and a recording of it still replaces it
  const live = readFileSync("src/lib/phone/ivr.ts", "utf8"), recorder = readFileSync("src/lib/phone/voicemail.ts", "utf8");
  assert.ok(live.includes('"voicemail_greeting"') && !live.includes("voicemail_notices") && !recorder.includes("voicemail_notices"));
  // with a greeting of its own, the shared greeting's opening is not said but its notices are; without one, all of it is
  for (const lang of ["en", "es"] as const) {
    const [ring] = menuScript(withGreetings(), lang), [plain] = menuScript(threeKinds, lang);
    assert.ok(ring.outcome.type === "ring" && plain.outcome.type === "ring");
    const said = ring.outcome.unanswered.map((l) => l.text).join(" ");
    assert.ok(!said.includes(opening[lang]) && said.endsWith(promptText("voicemail_notices", lang)));
    assert.equal(plain.outcome.unanswered.map((l) => l.text).join(" "), before[lang]);
  }
});

test("noAnswer: a difference is reported, added, changed and removed", () => {
  const before = threeKinds, after = withGreetings();
  const d = diffMenus(before, after);
  assert.deepEqual(d.options.find((o) => o.id === "events")!.fields.map((f) => [f.field, f.before, f.after]), [["en.noAnswer", null, GREETING.en], ["es.noAnswer", null, GREETING.es]]);
  assert.deepEqual(diffMenus(after, before).options.find((o) => o.id === "events")!.fields.map((f) => [f.field, f.before, f.after]), [["en.noAnswer", GREETING.en, null], ["es.noAnswer", GREETING.es, null]]);
  const edited = copy(after) as MenuDefinition & { options: { en: { noAnswer?: string } }[] };
  edited.options[2].en.noAnswer = "Changed.";
  assert.deepEqual(diffMenus(after, edited).options.find((o) => o.id === "o_msg")!.fields, [{ field: "en.noAnswer", before: mailGreeting.en, after: "Changed." }]);
  assert.ok(diffMenus(versionOne(), versionOne()).same);
});

test("noAnswer: a test call reads it when the call would go to voicemail, and still emits no Record or Dial", async () => {
  const menu = withGreetings();
  const at = { token: "t", round: 1 };
  const play = async (digit: string, ringing: "open" | "closed" | "nobody") => (await testOption(menu, "en", at, digit, 1, async () => ringing)).toString();
  // ring: open rings (the greeting is not heard); closed and nobody read it, the notices, then "a test records nothing"
  const open = await play("1", "open");
  assert.ok(open.includes(promptText("test_ring_open", "en")) && !open.includes(GREETING.en));
  for (const ringing of ["closed", "nobody"] as const) {
    const xml = await play("1", ringing);
    const order = [promptText(`test_ring_${ringing}`, "en"), GREETING.en, promptText("voicemail_notices", "en"), promptText("test_records_nothing", "en")].map((t) => xml.indexOf(t.replace(/'/g, "&apos;")));
    assert.ok(order.every((i) => i >= 0) && order.every((i, k) => k === 0 || i > order[k - 1]), `${ringing}: ${xml}`);
  }
  // voicemail option: right away, never "test_voicemail"
  const mail = await play("3", "open");
  const order = [mailGreeting.en, promptText("voicemail_notices", "en"), promptText("test_records_nothing", "en")].map((t) => mail.indexOf(t));
  assert.ok(order.every((i, k) => i >= 0 && (k === 0 || i > order[k - 1])), mail);
  assert.ok(!mail.includes(promptText("test_voicemail", "en")) && !mail.includes(promptText("voicemail_greeting", "en")));
  // without it, as before: the shared greeting and the test line; a ring option says nothing more
  const plain = (await testOption(threeKinds, "en", at, "3", 1, async () => "open")).toString();
  assert.ok(plain.includes(promptText("voicemail_greeting", "en")) && plain.includes(promptText("test_voicemail", "en")));
  assert.ok(!(await testOption(threeKinds, "en", at, "1", 1, async () => "nobody")).toString().includes(promptText("voicemail_greeting", "en")));
  // Spanish side
  const es = (await testOption(menu, "es", at, "3", 1, async () => "open")).toString();
  assert.ok(es.includes(mailGreeting.es) && es.includes(promptText("voicemail_notices", "es")) && es.includes(promptText("test_records_nothing", "es")));
  for (const xml of [open, mail, plain, es, await play("1", "closed")]) assert.ok(!/<(Dial|Record|Number|Client|Sip|Conference|Message)\b/.test(xml) && !/recordingStatusCallback|callerId/.test(xml), xml);
});

test("approval after launch: the President only, never their own draft, never a President who is also Vice President", () => {
  const who = (roles: string[], o: Partial<Decider> = {}): Decider => ({ id: "p", isSettingsAdmin: false, boardRoles: roles.map((role) => ({ role, active: true })), ...o });
  const v: VersionFacts = { status: "submitted", createdById: "admin", editedById: "admin", submittedById: "admin" };
  const live = { preLaunch: false };
  assert.equal(mayDecide(who(["PRESIDENT"]), v, live), "ok");
  assert.equal(mayDecide(who(["PRESIDENT", "SECRETARY"]), v, live), "ok");
  for (const roles of [["VICE_PRESIDENT"], ["SECRETARY"], ["TREASURER"], []]) assert.equal(mayDecide(who(roles), v, live), "not_president", roles.join());
  assert.equal(mayDecide(who(["PRESIDENT"], { isSettingsAdmin: true }), v, live), "not_president");
  assert.equal(mayDecide(who([], { boardRoles: [{ role: "PRESIDENT", active: false }] }), v, live), "not_president");
  assert.equal(mayDecide(who(["PRESIDENT", "VICE_PRESIDENT"]), v, live), "stands_behind_admin");
  assert.equal(mayDecide(who([], { boardRoles: [{ role: "PRESIDENT", active: true }, { role: "VICE_PRESIDENT", active: false }] }), v, live), "ok", "a past role doesn't count");
  for (const field of ["createdById", "editedById", "submittedById"] as const) assert.equal(mayDecide(who(["PRESIDENT"]), { ...v, [field]: "p" }, live), "own_draft", field);
  for (const status of ["draft", "approved", "rejected", "discarded"]) assert.equal(mayDecide(who(["PRESIDENT"]), { ...v, status }, live), "not_submitted", status);
});

test("approval before launch: the Vice President too; never the settings account, never their own; the President as before", () => {
  const who = (roles: string[], o: Partial<Decider> = {}): Decider => ({ id: "p", isSettingsAdmin: false, boardRoles: roles.map((role) => ({ role, active: true })), ...o });
  const v: VersionFacts = { status: "submitted", createdById: "admin", editedById: "admin", submittedById: "admin" };
  const pre = { preLaunch: true };
  for (const roles of [["VICE_PRESIDENT"], ["PRESIDENT"], ["PRESIDENT", "VICE_PRESIDENT"]]) assert.equal(mayDecide(who(roles), v, pre), "ok", roles.join());
  for (const roles of [["SECRETARY"], ["TREASURER"], []]) assert.equal(mayDecide(who(roles), v, pre), "not_president", roles.join());
  for (const roles of [["VICE_PRESIDENT"], ["PRESIDENT"], []]) assert.equal(mayDecide(who(roles, { isSettingsAdmin: true }), v, pre), "not_president", `admin@ ${roles}`);
  assert.equal(mayDecide(who([], { boardRoles: [{ role: "VICE_PRESIDENT", active: false }] }), v, pre), "not_president", "a past role doesn't count");
  for (const roles of [["VICE_PRESIDENT"], ["PRESIDENT"]]) {
    for (const field of ["createdById", "editedById", "submittedById"] as const) assert.equal(mayDecide(who(roles), { ...v, [field]: "p" }, pre), "own_draft", `${roles} ${field}`);
    for (const status of ["draft", "approved", "rejected", "discarded"]) assert.equal(mayDecide(who(roles), { ...v, status }, pre), "not_submitted", status);
  }
  assert.deepEqual([underException(who(["VICE_PRESIDENT"]), true), underException(who(["PRESIDENT"]), true), underException(who(["VICE_PRESIDENT"]), false)], [true, false, false]);
  // who is let in to the page and the routes
  const person = (roles: string[], approves: boolean, o: Partial<Decider> = {}) => ({ ...who(roles, o), can: () => approves });
  assert.ok(mayReview(person(["VICE_PRESIDENT"], false), true) && !mayReview(person(["VICE_PRESIDENT"], false), false));
  assert.ok(mayReview(person(["PRESIDENT"], true), true) && mayReview(person(["PRESIDENT"], true), false));
  assert.ok(!mayReview(person(["SECRETARY"], false), true) && !mayReview(person(["VICE_PRESIDENT"], false, { isSettingsAdmin: true }), true));
});

// ───────────────────────── lines: who answers, and when ─────────────────────────
const NOW = new Date("2026-11-30T19:00:00Z"); // Monday, noon in El Paso
const num = (id: string, ownerId: string, number: string, verified = true) => ({ id, ownerId, number, addedAt: NOW.toISOString(), verifiedAt: verified ? NOW.toISOString() : null, challenge: null });
const monday = { days: [1], start: "09:00", end: "17:00" }, tuesday = { days: [2], start: "09:00", end: "17:00" };
const today = (): Routing => ({
  numbers: [num("a", "ann", "+19155550181"), num("b", "bo", "+19155550182"), num("c", "cy", "+19155550183"), num("u", "ann", "+19155550184", false)],
  options: { events: { numberId: "a", hours: monday }, spanish: { numberId: "b", hours: tuesday }, officer: { numberId: "c", hours: null } },
});
const sources = (o: Partial<LineSources> = {}): LineSources => ({ routing: today(), duty: undefined, hours: undefined, backups: undefined, ...o });

test("lines: version 1's lines follow today's menu until they have their own setting", () => {
  assert.deepEqual([["events", "en"], ["events", "es"], ["officer", "en"], ["officer", "es"], ["o_new", "en"]].map(([id, l]) => inheritedFrom(id, l as "en" | "es")), ["events", "spanish", "officer", "officer", null]);
  const inherited = (numberId: string, hours: unknown) => ({ numberId, dutySource: "inherited", hours, hoursSource: "inherited", hoursReadable: true });
  assert.deepEqual(lineSettings(sources(), "events", "en"), inherited("a", monday));
  assert.deepEqual(lineSettings(sources(), "events", "es"), inherited("b", tuesday));
  for (const l of ["en", "es"] as const) assert.deepEqual(lineSettings(sources(), "officer", l), inherited("c", null));
  assert.deepEqual(lineSettings(sources(), "o_new", "en"), { numberId: null, dutySource: "none", hours: null, hoursSource: "none", hoursReadable: true });
  assert.equal(lineSettings(sources(), "constructor", "en").dutySource, "none", "an id is never read from the object's prototype");
  assert.equal(lineSettings(sources({ routing: undefined }), "events", "en").numberId, null);
});

test("lines: a stored setting wins, per line and per kind; null means nobody, or any time", () => {
  const s = sources({ duty: { officer: { es: "b" }, events: { en: null }, o_new: { en: "a" } }, hours: { events: { es: null }, officer: { es: tuesday } } });
  assert.deepEqual(lineSettings(s, "officer", "es"), { numberId: "b", dutySource: "menu", hours: tuesday, hoursSource: "menu", hoursReadable: true });
  assert.equal(lineSettings(s, "officer", "en").numberId, "c", "the other language still inherits");
  assert.deepEqual([lineSettings(s, "events", "en").numberId, lineSettings(s, "events", "en").dutySource], [null, "menu"]);
  assert.deepEqual(lineSettings(s, "events", "en").hours, monday, "duty and hours are read on their own");
  assert.deepEqual(lineSettings(s, "events", "es"), { numberId: "b", dutySource: "inherited", hours: null, hoursSource: "menu", hoursReadable: true });
  assert.deepEqual([lineSettings(s, "o_new", "en").numberId, lineSettings(s, "o_new", "en").hoursSource], ["a", "none"]);
});

test("lines: what can't be read rings nobody, and unreadable hours are never any time", () => {
  for (const duty of ["x", [], { events: "a" }, { events: { en: 5 } }, { events: { en: "" } }]) {
    const l = lineSettings(sources({ duty }), "events", "en");
    assert.deepEqual([l.numberId, l.dutySource], [null, "damaged"], JSON.stringify(duty));
  }
  for (const hours of ["x", null, { events: 1 }, { events: { en: { days: [], start: "09:00", end: "17:00" } } }, { events: { en: "always" } }]) {
    const l = lineSettings(sources({ hours }), "events", "en");
    assert.deepEqual([l.hoursReadable, l.hoursSource], [false, "damaged"], JSON.stringify(hours));
  }
  // unreadable hours on today's menu: closed, even when the duty was set for the new menu
  const routing = today() as unknown as { options: { events: { hours: unknown } } };
  routing.options.events.hours = { days: [1], start: "late", end: "17:00" };
  const l = lineSettings(sources({ routing, duty: { events: { en: "a" } } }), "events", "en");
  assert.deepEqual([l.numberId, l.hoursReadable, l.hoursSource], ["a", false, "inherited"]);
  assert.deepEqual(lineDestination(l, parseRouting(routing), new Set(["ann"]), NOW, null), { ring: false, reason: "hours_unreadable" });
});

test("lines: the same rules as today's menu decide whether a number may be rung", () => {
  const routing = today(), board = new Set(["ann", "bo"]);
  const to = (numberId: string | null, hours: typeof monday | null = null, hoep: string | null = null) =>
    lineDestination({ numberId, dutySource: "menu", hours, hoursSource: "menu", hoursReadable: true }, routing, board, NOW, hoep);
  assert.deepEqual(to("a", monday), { ring: true, number: "+19155550181", ownerId: "ann" });
  assert.deepEqual(to("a", tuesday), { ring: false, reason: "closed" });
  assert.deepEqual([to(null), to("gone"), to("a", null, "+19155550181"), to("u"), to("c")].map((d) => (d.ring ? "ring" : d.reason)), ["unassigned", "unassigned", "unassigned", "unverified", "not_board"]);
});

// ───────────────────────── the database ─────────────────────────
class Rollback extends Error {}
/** Run against the dev database and throw it all away. */
async function inRollback(run: (tx: Prisma.TransactionClient) => Promise<void>): Promise<void> {
  try {
    await prisma.$transaction(async (tx) => { await run(tx); throw new Rollback(); }, { timeout: 30_000, maxWait: 15_000 });
  } catch (e) {
    if (!(e instanceof Rollback)) throw e;
  }
}
const closeOpen = (tx: Prisma.TransactionClient) => tx.phoneMenuVersion.updateMany({ where: { status: { in: ["draft", "submitted"] } }, data: { status: "discarded" } });
const draft = (o: Partial<Prisma.PhoneMenuVersionCreateInput> = {}): Prisma.PhoneMenuVersionCreateInput =>
  ({ id: randomUUID(), definition: versionOne() as unknown as Prisma.InputJsonValue, createdById: "admin", editedById: "admin", ...o });
const tested = { status: "submitted", testedRevision: 1, testedById: "admin", testedAt: new Date(), submittedById: "admin", submittedAt: new Date() };
/** The write is refused by this constraint (a unique index reports its column). */
async function refusedBy(constraint: string, write: (tx: Prisma.TransactionClient) => Promise<unknown>, label: string) {
  const real = { log: console.log, error: console.error };
  console.log = console.error = () => {}; // the database client logs each expected refusal
  try {
    await inRollback(async (tx) => {
      await closeOpen(tx);
      await assert.rejects(write(tx), (e: unknown) => {
        if (constraint === "phone_menu_versions_one_open") return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002" && JSON.stringify(e.meta).includes("origin");
        return e instanceof Error && e.message.includes(constraint);
      }, `${label}: expected ${constraint}`);
    });
  } finally {
    Object.assign(console, real);
  }
}

test("the migration inserts exactly versionOne()", async () => {
  const insert = /INSERT INTO "phone_menu_versions"[\s\S]*?\$menu\$::jsonb\);/.exec(readFileSync(MIGRATION, "utf8"))?.[0];
  assert.ok(insert, "the INSERT is in the migration");
  await inRollback(async (tx) => {
    await tx.phoneMenuVersion.deleteMany({ where: { id: VERSION_ONE_ID } });
    assert.equal(await tx.$executeRawUnsafe(insert!), 1);
    const row = await tx.phoneMenuVersion.findUniqueOrThrow({ where: { id: VERSION_ONE_ID } });
    assert.deepStrictEqual(row.definition, versionOne());
  });
});

test("version 1 on this database: one row, approved by the migration and no person, passing the validator", async () => {
  const rows = await prisma.phoneMenuVersion.findMany({ where: { origin: "migration" } });
  assert.equal(rows.length, 1);
  const [v] = rows;
  assert.deepEqual([v.id, v.number, v.status, v.revision], [VERSION_ONE_ID, 1, "approved", 1]);
  assert.ok(v.approvedAt);
  assert.deepEqual([v.createdById, v.editedById, v.submittedById, v.approvedById, v.testedRevision], [null, null, null, null, null]);
  assert.deepStrictEqual(v.definition, versionOne());
  assert.deepStrictEqual(checkMenu(v.definition, "complete"), { ok: true, menu: versionOne() });
});

test("the current menu is the one approved last; an unreadable one is reported, not guessed", async () => {
  await inRollback(async (tx) => {
    await tx.phoneMenuVersion.deleteMany({ where: { id: { not: VERSION_ONE_ID } } });
    assert.deepStrictEqual((await currentMenu(tx))?.menu, versionOne());
    await tx.phoneMenuVersion.create({ data: draft({ ...tested, status: "approved", approvedById: "president", approvedAt: new Date(Date.now() + 1000), definition: { schema: 1, options: "?" } }) });
    const now = await currentMenu(tx);
    assert.ok(now && now.id !== VERSION_ONE_ID && now.menu === null);
  });
});

test("the database refuses a second open draft", async () => {
  for (const second of [draft(), draft(tested)]) {
    await refusedBy("phone_menu_versions_one_open", async (tx) => {
      await tx.phoneMenuVersion.create({ data: draft() });
      await tx.phoneMenuVersion.create({ data: second });
    }, `second ${second.status ?? "draft"}`);
  }
  await refusedBy("phone_menu_versions_one_open", async (tx) => {
    await tx.phoneMenuVersion.create({ data: draft(tested) });
    await tx.phoneMenuVersion.create({ data: draft() });
  }, "a draft beside a submitted one");
});

test("the database refuses a self-approval", async () => {
  const approve = async (tx: Prisma.TransactionClient, data: Prisma.PhoneMenuVersionUpdateInput, from: Partial<Prisma.PhoneMenuVersionCreateInput> = {}) => {
    const row = await tx.phoneMenuVersion.create({ data: draft({ ...tested, ...from }) });
    return tx.phoneMenuVersion.update({ where: { id: row.id }, data: { status: "approved", approvedAt: new Date(), ...data } });
  };
  await refusedBy("phone_menu_not_own", (tx) => approve(tx, { approvedById: "admin" }), "the creator");
  await refusedBy("phone_menu_not_own", (tx) => approve(tx, { approvedById: "editor" }, { editedById: "editor" }), "the last editor");
  await refusedBy("phone_menu_not_own", (tx) => approve(tx, { approvedById: "sender" }, { submittedById: "sender" }), "the submitter");
  await refusedBy("phone_menu_not_own", (tx) => approve(tx, {}), "nobody");
  await refusedBy("phone_menu_not_own", (tx) => approve(tx, { approvedById: "president" }, { createdById: null }), "a draft with no creator");
  await inRollback(async (tx) => { await closeOpen(tx); assert.equal((await approve(tx, { approvedById: "president" })).status, "approved"); });
});

test("the database refuses an untested submit", async () => {
  await refusedBy("phone_menu_tested", (tx) => tx.phoneMenuVersion.create({ data: draft({ ...tested, testedRevision: null }) }), "never tested");
  await refusedBy("phone_menu_tested", (tx) => tx.phoneMenuVersion.create({ data: draft({ ...tested, revision: 2 }) }), "changed after the test");
  await refusedBy("phone_menu_tested", (tx) => tx.phoneMenuVersion.create({ data: draft({ ...tested, submittedById: null }) }), "submitted by nobody");
  await refusedBy("phone_menu_tested", (tx) => tx.phoneMenuVersion.create({ data: draft({ status: "approved", approvedById: "president", approvedAt: new Date() }) }), "approved without a test");
  await refusedBy("phone_menu_tested", async (tx) => {
    const row = await tx.phoneMenuVersion.create({ data: draft(tested) });
    await tx.phoneMenuVersion.update({ where: { id: row.id }, data: { revision: 2 } });
  }, "edited while submitted");
  await inRollback(async (tx) => { await closeOpen(tx); assert.equal((await tx.phoneMenuVersion.create({ data: draft(tested) })).status, "submitted"); });
});

test("the database refuses the other ways round those rules", async () => {
  await refusedBy("phone_menu_migration_row", (tx) => tx.phoneMenuVersion.create({ data: draft({ origin: "migration", status: "approved", approvedAt: new Date() }) }), "another row calling itself the migration's");
  await refusedBy("phone_menu_non_draft", (tx) => tx.phoneMenuVersion.create({ data: draft({ origin: "rollback", approvedById: "vp", restoredFromId: VERSION_ONE_ID }) }), "a rollback as a draft");
  await refusedBy("phone_menu_rollback", (tx) => tx.phoneMenuVersion.create({ data: draft({ origin: "rollback", status: "approved", approvedAt: new Date(), approvedById: "vp" }) }), "a rollback of nothing");
  await refusedBy("phone_menu_approved_at", (tx) => tx.phoneMenuVersion.create({ data: draft({ ...tested, status: "approved", approvedById: "president" }) }), "approved at no time");
  await refusedBy("phone_menu_status", (tx) => tx.phoneMenuVersion.create({ data: draft({ status: "live" }) }), "an unknown status");
});

test("the page: effective duty and hours from the stored settings, numbers masked", async () => {
  const person = async (name: string) => {
    const p = await prisma.patient.create({
      data: { email: `${tag}.${name}@hemoelpaso.org`, role: "board", source: "web", contactProfile: { create: { firstName: name, lastName: tag } }, boardRoles: { create: [{ role: "SECRETARY", assignedBy: "test" }] } },
    });
    patients.push(p.id);
    return p.id;
  };
  const ann = await person("Ann"), bo = await person("Bo");
  const routing: Routing = { ...emptyRouting(), numbers: [num("a", ann, "+19155550181"), num("b", bo, "+19155550182"), num("x", "left", "+19155550185")] };
  routing.options.events = { numberId: "a", hours: monday };
  routing.options.officer = { numberId: "x", hours: null };
  await prisma.appSetting.deleteMany({ where: { key: { in: KEYS } } });
  await prisma.appSetting.create({ data: { key: ROUTING_KEY, value: routing as unknown as Prisma.InputJsonValue } });
  await prisma.appSetting.create({ data: { key: MENU_DUTY_KEY, value: { events: { es: "b" } } } });
  await prisma.appSetting.create({ data: { key: MENU_HOURS_KEY, value: { events: { es: tuesday } } } });

  const view = await menuPageView(NOW);
  const [en, es] = view.sides;
  assert.deepEqual(en.options[0].line, { owner: `Ann ${tag}`, masked: "(•••) •••-0181", dutySource: "inherited", hours: monday, hoursSource: "inherited", hoursReadable: true, problem: null });
  assert.deepEqual(es.options[0].line, { owner: `Bo ${tag}`, masked: "(•••) •••-0182", dutySource: "menu", hours: tuesday, hoursSource: "menu", hoursReadable: true, problem: null });
  assert.deepEqual([en.options[1].line?.problem, en.options[1].line?.owner], ["not_board", null]);
  assert.ok(!/555-?01\d\d/.test(JSON.stringify(view)), "no full number leaves the server");
});

// ───────────────────────── the builder's pure parts ─────────────────────────
test("builder: new options get new ids; changing the kind keeps names and lines; moving swaps keys", () => {
  const ids = new Set(Array.from({ length: 50 }, () => newOptionId()));
  assert.equal(ids.size, 50);
  for (const x of Array.from(ids)) assert.match(x, NEW_OPTION_ID);
  for (const type of ["ring", "message", "voicemail"] as const) assert.ok(checkMenu({ schema: 1, options: [newOption(type, "o_abcdefgh")] }, "draft").ok, type);
  const ring = versionOne().options[0];
  const asMessage = withType(ring, "message");
  assert.deepEqual([asMessage.id, asMessage.type, asMessage.es.menuText, (asMessage.es as { text: string }).text, "screen" in asMessage.es], ["events", "message", "Para eventos", "", false]);
  assert.ok(checkMenu({ schema: 1, options: [withType(asMessage, "voicemail")] }, "complete").ok);
  assert.deepEqual(moveOption(versionOne(), 0, 1).options.map((o) => o.id), ["officer", "events"]);
  for (const [i, by] of [[0, -1], [1, 1], [5, -1]] as const) assert.deepEqual(moveOption(versionOne(), i, by), versionOne());
});

test("warnings: long numbers, capitals, slashes and ranges; ordinary text has none", () => {
  const cases: [string, string[]][] = [
    ["Call 9155550100", ["digits"]], ["Ends in 0100", ["digits"]], ["Call 9 1 5, 5 5 5", []], ["LLAMADA urgente", ["capitals"]], ["AÑOS", ["capitals"]], ["y/o", ["slash"]],
    ["Open 9-5", ["range"]], ["De 9:00 – 17:00", ["range"]], ["915-555-01 00", []], ["Open 9 to 5 on May 3. It costs $10.", []], ["", []],
  ];
  for (const [text, want] of cases) assert.deepEqual(warningsFor(text), want, text);
});

test("assigning: refused for a language the owner isn't tagged with; everything else is a warning", () => {
  const facts = (o: Partial<OwnerFacts> = {}) => () => ({ onBoard: true, pledged: true, speaksEn: true, speaksEs: false, ...o });
  assert.equal(checkAssignment("a", today(), facts(), "en", null), "ok");
  assert.equal(checkAssignment("a", today(), facts(), "es", null), "language");
  assert.equal(checkAssignment("a", today(), facts({ speaksEn: false, speaksEs: true }), "en", null), "language");
  assert.equal(checkAssignment("u", today(), facts({ onBoard: false, pledged: false }), "en", null), "ok", "unverified, off the board and unpledged are only warned about");
  assert.equal(checkAssignment("gone", today(), facts(), "en", null), "unknown_number");
  assert.equal(checkAssignment("a", today(), facts(), "en", "+19155550181"), "unknown_number", "never HOEP's own");
  const line = lineSettings(sources({ duty: { events: { es: "u" } } }), "events", "es");
  assert.deepEqual(lineGaps(line, today(), facts({ onBoard: false, pledged: false }), "es", null), ["unverified", "not_board", "no_pledge", "language"]);
  assert.deepEqual(lineGaps({ ...line, numberId: null, hoursReadable: false }, today(), facts(), "es", null), ["unassigned", "hours_unreadable"]);
});

test("line settings: set and clear one entry; never write over what can't be read; nothing is defaulted", () => {
  assert.deepEqual(changeEntry(undefined, "events", "es", { clear: false, value: null }), { ok: true, next: { events: { es: null } } });
  assert.deepEqual(changeEntry({ events: { en: "a", es: "b" } }, "events", "es", { clear: true }), { ok: true, next: { events: { en: "a" } } });
  assert.deepEqual(changeEntry({ events: { es: "b" } }, "events", "es", { clear: true }), { ok: true, next: {} });
  assert.deepEqual(changeEntry({ events: { es: "b" } }, "events", "es", { clear: false, value: "b" }), { ok: false, error: "no_change" });
  assert.deepEqual(changeEntry({}, "events", "es", { clear: true }), { ok: false, error: "no_change" });
  for (const bad of ["x", [], { events: "x" }]) assert.deepEqual(changeEntry(bad, "events", "es", { clear: false, value: "a" }), { ok: false, error: "damaged" }, JSON.stringify(bad));
  assert.deepEqual(lineInput({ optionId: "events", language: "es", duty: null }, "duty"), { optionId: "events", language: "es", value: null });
  for (const bad of [null, {}, { optionId: "events", language: "es" }, { optionId: "events", language: "fr", duty: null }, { optionId: "", language: "en", duty: null }, { optionId: "events", language: "en", hours: null }]) assert.equal(lineInput(bad, "duty"), null, JSON.stringify(bad));
});

// ───────────────────────── people for the database tests ─────────────────────────
const phoneDigits = /555-?01\d\d(?!\d)/;
const HOEP = "+19155550100", TESTER = "+19155550190", EN_ONLY = "+19155550191", BOTH_LANGS = "+19155550192";
const SID = `AC${"7".repeat(32)}`, TOKEN = "menu-check-token", BASE = "https://hemoelpaso.org";
const actor = { id: "", name: "Menu Admin" };
let enOnly = "", bilingual = "";

async function boardOwner(name: string, speaksEs: boolean) {
  const p = await prisma.patient.create({
    data: { email: `${tag}.${name}@hemoelpaso.org`, role: "board", source: "web", contactProfile: { create: { firstName: name, lastName: tag } }, boardRoles: { create: [{ role: "SECRETARY", assignedBy: "test" }] } },
  });
  patients.push(p.id);
  await prisma.phoneMember.create({ data: { patientId: p.id, speaksEn: true, speaksEs, available: true } });
  await prisma.confidentialityPledge.create({ data: { patientId: p.id, version: PLEDGE_VERSION, language: "en", signedName: name, personName: tag } });
  return p.id;
}
const versionRow = (id: string) => prisma.phoneMenuVersion.findUniqueOrThrow({ where: { id } });
const auditRows = (resourceType: string) => prisma.auditLog.findMany({ where: { resourceType, createdAt: { gte: startedAt } }, orderBy: { createdAt: "asc" } });
const errorCode = (r: { ok: boolean; error?: string }) => (r.ok ? "ok" : r.error);
const complete = (): MenuDefinition => ({ schema: 1, options: [versionOne().options[0], { ...message }, { ...voicemail }] });

async function freshDraft(definition: MenuDefinition = complete()) {
  await prisma.phoneMenuVersion.updateMany({ where: { status: "draft", createdById: actor.id }, data: { status: "discarded" } });
  const made = await createDraft(actor.id, VERSION_ONE_ID);
  assert.ok(made.ok, JSON.stringify(made));
  // the extra options have fixed ids here, so they are written as a builder-made draft would be
  await prisma.phoneMenuVersion.update({ where: { id: made.versionId }, data: { definition: definition as unknown as Prisma.InputJsonValue } });
  return made.versionId;
}

test("set up: a settings admin, an English-only member and a bilingual one", async () => {
  const admin = await prisma.patient.create({ data: { email: `${tag}.admin@hemoelpaso.org`, role: "admin", source: "web", contactProfile: { create: { firstName: "Menu", lastName: tag } } } });
  patients.push(admin.id);
  actor.id = admin.id;
  enOnly = await boardOwner("En", false);
  bilingual = await boardOwner("Bi", true);
  await prisma.appSetting.deleteMany({ where: { key: { in: KEYS } } });
  const routing: Routing = { ...emptyRouting(), numbers: [num("en", enOnly, EN_ONLY), num("bi", bilingual, BOTH_LANGS)] };
  routing.options.events = { numberId: "en", hours: monday };
  routing.options.spanish = { numberId: "bi", hours: null };
  await prisma.appSetting.create({ data: { key: ROUTING_KEY, value: routing as unknown as Prisma.InputJsonValue } });
});

// ───────────────────────── drafts ─────────────────────────
test("drafts: start from a version, one at a time; every save is a new revision; unknown ids and bad text are refused", async () => {
  const made = await createDraft(actor.id, VERSION_ONE_ID);
  assert.ok(made.ok, JSON.stringify(made));
  const id = made.versionId;
  let row = await versionRow(id);
  assert.deepEqual([row.status, row.origin, row.revision, row.createdById, row.testedRevision], ["draft", "draft", 1, actor.id, null]);
  assert.deepStrictEqual(row.definition, versionOne());
  assert.equal(errorCode(await createDraft(actor.id, VERSION_ONE_ID)), "draft_open");
  assert.equal(errorCode(await createDraft(actor.id, "nope")), "not_found");
  assert.equal(errorCode(await createDraft(actor.id, id)), "not_found", "an open draft is not copied");

  const added = { schema: 1, options: [...versionOne().options, newOption("message", newOptionId())] };
  assert.deepEqual(await saveDraft(actor.id, { versionId: id, revision: 1, definition: added }), { ok: true, revision: 2 }, "a draft may be unfinished");
  assert.deepEqual(await saveDraft(actor.id, { versionId: id, revision: 2, definition: added }), { ok: true, revision: 3 }, "even an unchanged save is a new revision");
  assert.equal(errorCode(await saveDraft(actor.id, { versionId: id, revision: 2, definition: added })), "stale");
  for (const odd of ["events2", "spanish", "o_UPPER"]) {
    const r = await saveDraft(actor.id, { versionId: id, revision: 3, definition: { schema: 1, options: [{ ...versionOne().options[0], id: odd }] } });
    assert.ok(["unknown_option_id", "invalid"].includes(errorCode(r)!), odd);
  }
  const bad = await saveDraft(actor.id, { versionId: id, revision: 3, definition: changed((m) => { m.options[0].en.label = "🎉"; }) });
  assert.ok(!bad.ok && bad.error === "invalid" && bad.issues?.[0].code === "bad_chars");
  assert.equal(errorCode(await saveDraft(actor.id, { versionId: VERSION_ONE_ID, revision: 1, definition: versionOne() })), "not_found", "an approved version is never changed");
  assert.deepStrictEqual((await versionRow(VERSION_ONE_ID)).definition, versionOne());
  row = await versionRow(id);
  assert.deepEqual([row.revision, row.editedById], [3, actor.id]);

  // discard is final
  assert.deepEqual(await discardDraft(actor.id, id), { ok: true });
  assert.equal((await versionRow(id)).status, "discarded");
  assert.equal(errorCode(await saveDraft(actor.id, { versionId: id, revision: 3, definition: added })), "not_found");
  assert.equal(errorCode(await discardDraft(actor.id, id)), "not_found");
  assert.equal(errorCode(await discardDraft(actor.id, VERSION_ONE_ID)), "not_found");
  const again = await createDraft(actor.id, id);
  assert.ok(again.ok, "a draft can be started from a discarded one");
  assert.deepStrictEqual((await versionRow(again.versionId)).definition, (await versionRow(id)).definition);
  const view = await menuPageView(NOW);
  assert.deepEqual([view.draft?.id, view.draft?.tested, view.history.some((h) => h.id === id && h.status === "discarded")], [again.versionId, false, true]);
  await discardDraft(actor.id, again.versionId);

  const audits = await auditRows("PhoneMenuVersion");
  assert.deepEqual(Array.from(new Set(audits.map((a) => a.action))).sort(), ["PHONE_MENU_DRAFT_CREATED", "PHONE_MENU_DRAFT_DISCARDED", "PHONE_MENU_DRAFT_SAVED"]);
  assert.ok(!JSON.stringify(audits.map((a) => [a.details, a.changes])).includes("For events"), "audit entries hold ids, never menu words");
});

// ───────────────────────── duty and hours ─────────────────────────
const line = async (optionId: string, lang: "en" | "es") => {
  const rows = await prisma.appSetting.findMany({ where: { key: { in: KEYS } } });
  const v = (k: string) => rows.find((r) => r.key === k)?.value;
  return lineSettings({ routing: v(ROUTING_KEY), duty: v(MENU_DUTY_KEY), hours: v(MENU_HOURS_KEY), backups: undefined }, optionId, lang);
};

test("duty: a side only takes an owner tagged with its language; each change is audited and emailed to four officers", async () => {
  await prisma.appSetting.deleteMany({ where: { key: { in: [MENU_DUTY_KEY, MENU_HOURS_KEY] } } });
  await backgroundSettled();
  clearEmailOutbox();
  assert.equal(errorCode(await setLineDuty(actor, { optionId: "events", language: "es", duty: "en" })), "language");
  assert.equal(errorCode(await setLineDuty(actor, { optionId: "officer", language: "es", duty: "en" })), "language");
  assert.equal((await line("events", "es")).numberId, "bi", "unchanged");
  assert.equal(errorCode(await setLineDuty(actor, { optionId: "events", language: "es", duty: "gone" })), "unknown_number");
  assert.equal(errorCode(await setLineDuty(actor, { optionId: "nope", language: "en", duty: null })), "unknown_option");
  assert.equal(errorCode(await setLineDuty(actor, { optionId: "events", language: "en" })), "bad_request");
  assert.equal(errorCode(await setLineDuty(actor, { optionId: "events", language: "en", duty: "inherit" })), "no_change");
  await backgroundSettled();
  assert.equal(emailOutbox().length, 0, "a refusal emails nobody");

  assert.deepEqual(await setLineDuty(actor, { optionId: "events", language: "en", duty: "bi" }), { ok: true });
  await backgroundSettled();
  const officers = ["president", "secretary", "treasurer", "vicepresident"].map((x) => `${x}@${emailDomain()}`);
  assert.deepEqual(emailOutbox().map((m) => m.to).sort(), officers);
  assert.ok(emailOutbox()[0].html.includes("0192") && !phoneDigits.test(emailOutbox()[0].html), "masked numbers only");
  assert.deepEqual([(await line("events", "en")).numberId, (await line("events", "en")).dutySource, (await line("events", "es")).dutySource], ["bi", "menu", "inherited"]);
  assert.deepEqual(await setLineDuty(actor, { optionId: "events", language: "en", duty: null }), { ok: true });
  assert.deepEqual([(await line("events", "en")).numberId, (await line("events", "en")).dutySource], [null, "menu"]);
  assert.deepEqual(await setLineDuty(actor, { optionId: "events", language: "en", duty: "inherit" }), { ok: true });
  assert.deepEqual([(await line("events", "en")).numberId, (await line("events", "en")).dutySource], ["en", "inherited"], "follows today's menu again");
  assert.equal(await numberToRing("events", new Date("2026-11-30T19:00:00Z")), EN_ONLY, "the live line never read any of it");
  await backgroundSettled();
  const audits = await auditRows("PhoneMenuLine");
  assert.equal(audits.length, 3);
  assert.ok(audits.every((a) => a.action === "PHONE_MENU_DUTY_CHANGED" && !holdsPhoneNumber(a.changes)));
});

test("hours: an override wins; clearing it returns to today's hours, whatever they are by then", async () => {
  await backgroundSettled();
  clearEmailOutbox();
  assert.deepEqual((await line("events", "en")).hours, monday);
  assert.deepEqual(await setLineHours(actor, { optionId: "events", language: "en", hours: tuesday }), { ok: true });
  assert.deepEqual([(await line("events", "en")).hours, (await line("events", "en")).hoursSource], [tuesday, "menu"]);
  assert.deepEqual(await setLineHours(actor, { optionId: "events", language: "en", hours: null }), { ok: true });
  assert.deepEqual([(await line("events", "en")).hours, (await line("events", "en")).hoursSource], [null, "menu"], "any time, set for the new menu");
  // today's hours change while the line is overridden
  const row = await prisma.appSetting.findUniqueOrThrow({ where: { key: ROUTING_KEY } });
  const routing = row.value as unknown as Routing;
  const later = { days: [3], start: "10:00", end: "11:00" };
  routing.options.events.hours = later;
  await prisma.appSetting.update({ where: { key: ROUTING_KEY }, data: { value: routing as unknown as Prisma.InputJsonValue } });
  assert.equal((await line("events", "en")).hours, null);
  assert.deepEqual(await setLineHours(actor, { optionId: "events", language: "en", hours: "inherit" }), { ok: true });
  assert.deepEqual([(await line("events", "en")).hours, (await line("events", "en")).hoursSource], [later, "inherited"]);
  for (const hours of [{ days: [], start: "09:00", end: "17:00" }, "always", { days: [1], start: "17:00", end: "09:00" }]) {
    assert.equal(errorCode(await setLineHours(actor, { optionId: "events", language: "en", hours })), "bad_hours", JSON.stringify(hours));
  }
  assert.equal(errorCode(await setLineHours(actor, { optionId: "events", language: "en" })), "bad_request");
  await backgroundSettled();
  assert.equal(emailOutbox().length, 3 * 4);
  assert.ok((await auditRows("PhoneMenuLine")).filter((a) => a.action === "PHONE_MENU_HOURS_CHANGED").length === 3);
});

// ───────────────────────── the test number ─────────────────────────
test("the test number: one, verified by the same code call, never a duty target; changes are audited and emailed", async () => {
  await backgroundSettled();
  clearEmailOutbox(); clearTwilioOutbox();
  Object.assign(process.env, { TWILIO_PHONE_NUMBER: HOEP });
  assert.equal(errorCode(await addTestNumber(actor, "911")), "invalid");
  assert.equal(errorCode(await addTestNumber(actor, HOEP)), "hoep_number");
  assert.deepEqual(await addTestNumber(actor, "(915) 555-0190"), { ok: true });
  assert.equal(errorCode(await addTestNumber(actor, "(915) 555-0193")), "exists");
  const n = (await readTestNumber())!;
  assert.deepEqual([n.number, n.ownerId, n.verifiedAt], [TESTER, actor.id, null]);

  assert.equal(errorCode(await startTestNumberVerification({ id: bilingual, name: "x" }, n.id)), "not_yours");
  assert.equal(errorCode(await startTestNumberVerification(actor, "bi")), "unknown_number");
  const started = await startTestNumberVerification(actor, n.id);
  assert.ok(started.ok && started.captured && /^\d{6}$/.test(started.code));
  assert.deepEqual(twilioOutbox().map((m) => [m.kind, m.to]), [["call", TESTER]]);
  assert.equal(await verificationWaiting(n.id), true);
  assert.equal(await confirmVerification(n.id, started.code === "000000" ? "111111" : "000000"), "wrong");
  assert.equal(await confirmVerification(n.id, started.code), "verified");
  assert.ok((await readTestNumber())!.verifiedAt);
  assert.equal(await verificationWaiting(n.id), false);

  // it is not a duty number: not offered, not accepted, never rung by the live line
  const view = await menuEditView(actor.id);
  assert.deepEqual(view.numbers.map((x) => x.id).sort(), ["bi", "en"]);
  assert.deepEqual([view.testNumber?.masked, view.testNumber?.verified, view.testNumber?.mine], ["(•••) •••-0190", true, true]);
  assert.ok(!phoneDigits.test(JSON.stringify(view)), "no full number leaves the server");
  assert.equal(errorCode(await setLineDuty(actor, { optionId: "events", language: "en", duty: n.id })), "unknown_number");
  assert.ok(!JSON.stringify((await prisma.appSetting.findUnique({ where: { key: ROUTING_KEY } }))!.value).includes(TESTER));

  await backgroundSettled();
  assert.equal(emailOutbox().length, 2 * 4, "added and verified");
  assert.ok(emailOutbox().every((m) => !phoneDigits.test(m.html)));
  const audits = await auditRows("PhoneTestNumber");
  assert.deepEqual(audits.map((a) => a.action), ["PHONE_NUMBER_ADDED", "PHONE_VERIFY_CALL", "PHONE_VERIFY_FAILED", "PHONE_NUMBER_VERIFIED"]);
  assert.ok(audits.every((a) => !holdsPhoneNumber(a.changes)));

  assert.equal(errorCode(await removeTestNumber(actor, "other")), "unknown_number");
  assert.deepEqual(await removeTestNumber(actor, n.id), { ok: true });
  assert.equal(await readTestNumber(), null);
  await backgroundSettled();
});

// ───────────────────────── starting a test ─────────────────────────
async function putTestNumber(o: { verified?: boolean; ownerId?: string } = {}) {
  const value = num("test", o.ownerId ?? actor.id, TESTER, o.verified ?? true);
  await prisma.appSetting.upsert({ where: { key: TEST_NUMBER_KEY }, create: { key: TEST_NUMBER_KEY, value }, update: { value } });
}
const clearLimits = () => prisma.appSetting.deleteMany({ where: { key: { startsWith: `${RATE_LIMIT_PREFIX}phone.menu_test.` } } });
const live = () => Object.assign(process.env, { TWILIO_MODE: "allowlist", TWILIO_DEV_ALLOWLIST: TESTER, TWILIO_ACCOUNT_SID: SID, TWILIO_AUTH_TOKEN: TOKEN, TWILIO_PHONE_NUMBER: HOEP, NEXT_PUBLIC_SITE_URL: BASE });
const capture = () => { process.env.TWILIO_MODE = "capture"; delete process.env.VERCEL_ENV; };

test("test mode: counts as tested only outside production, and a save clears it", async () => {
  capture(); await clearLimits();
  const id = await freshDraft();
  await prisma.appSetting.deleteMany({ where: { key: TEST_NUMBER_KEY } });
  const go = (revision = 1) => startMenuTest(actor, { versionId: id, revision });
  assert.equal(errorCode(await go()), "no_test_number");
  await putTestNumber({ ownerId: bilingual });
  assert.equal(errorCode(await go()), "test_number_not_yours");
  await putTestNumber({ verified: false });
  assert.equal(errorCode(await go(7)), "stale");
  assert.equal(errorCode(await startMenuTest(actor, { versionId: VERSION_ONE_ID, revision: 1 })), "not_found");
  assert.equal(errorCode(await startMenuTest(actor, {})), "bad_request");

  process.env.VERCEL_ENV = "production";
  assert.equal(errorCode(await go()), "test_number_unverified", "production always needs a verified number");
  await putTestNumber();
  assert.deepEqual(await go(), { ok: true, captured: true, counted: false });
  assert.equal((await versionRow(id)).testedRevision, null);
  delete process.env.VERCEL_ENV;

  await putTestNumber({ verified: false });
  clearTwilioOutbox();
  assert.deepEqual(await go(), { ok: true, captured: true, counted: true });
  assert.deepEqual(twilioOutbox().map((m) => [m.kind, m.to, m.path]), [["call", TESTER, TEST_PATHS.answer]]);
  let row = await versionRow(id);
  assert.deepEqual([row.testedRevision, row.testedById, row.testId, row.testCallSid], [1, actor.id, null, null]);
  assert.ok(row.testedAt);
  assert.ok((await menuEditView(actor.id)).draft?.testedAt);

  assert.deepEqual(await saveDraft(actor.id, { versionId: id, revision: 1, definition: row.definition }), { ok: true, revision: 2 });
  row = await versionRow(id);
  assert.deepEqual([row.testedRevision, row.testedAt, row.testedById], [null, null, null], "a save clears tested");
  assert.equal((await menuEditView(actor.id)).draft?.testedAt, null);

  await prisma.phoneMenuVersion.update({ where: { id }, data: { definition: { schema: 1, options: [newOption("ring", "o_blank000")] } as unknown as Prisma.InputJsonValue } });
  const blank = await startMenuTest(actor, { versionId: id, revision: 2 });
  assert.ok(!blank.ok && blank.error === "incomplete" && blank.issues!.length > 0);
});

test("limits: 6 test calls an hour and 20 a day", async () => {
  assert.deepEqual([TEST_LIMITS.hour.max, TEST_LIMITS.day.max, TEST_RING_SECONDS, TEST_MAX_CALL_SECONDS], [6, 20, 30, 600]);
  assert.ok(TEST_TOKEN_TTL_MS > (TEST_RING_SECONDS + TEST_MAX_CALL_SECONDS) * 1000, "the token outlives the longest call");
  capture(); await clearLimits(); await putTestNumber();
  const id = await freshDraft();
  const start = Date.now();
  const go = (afterHours: number) => startMenuTest(actor, { versionId: id, revision: 1 }, { now: new Date(start + afterHours * 3_600_000) });
  for (let i = 0; i < 6; i++) assert.equal(errorCode(await go(0)), "ok", `call ${i + 1}`);
  assert.equal(errorCode(await go(0)), "rate_limited");
  let made = 6;
  for (let hour = 2; made < 20; hour += 2) for (let i = 0; i < 6 && made < 20; i++, made++) assert.equal(errorCode(await go(hour)), "ok");
  assert.equal(errorCode(await go(12)), "rate_limited", "the 21st in a day");
  assert.equal(errorCode(await go(25)), "ok", "a day later");
  await clearLimits();
});

// ───────────────────────── the call itself ─────────────────────────
const sign = (url: string, params: Record<string, string>) => createHmac("sha1", TOKEN).update(url + Object.keys(params).sort().map((k) => k + params[k]).join("")).digest("base64");
const sid = () => `CA${randomUUID().replace(/-/g, "")}`;
const heard: string[] = [];
type Route = (r: NextRequest) => Promise<Response>;
async function hit(route: Route, path: string, params: Record<string, string>, o: { signed?: boolean } = {}) {
  const all = { AccountSid: SID, From: HOEP, To: TESTER, ...params };
  const res = await route(new NextRequest(`${BASE}${path}`, {
    method: "POST", body: new URLSearchParams(all).toString(),
    headers: { "content-type": "application/x-www-form-urlencoded", ...(o.signed === false ? {} : { "x-twilio-signature": sign(`${BASE}${path}`, all) }) },
  }));
  const xml = await res.text();
  heard.push(xml);
  return { status: res.status, xml };
}
const routeFor = (path: string): Route => (path.startsWith(TEST_PATHS.language) ? testLanguageRoute : path.startsWith(TEST_PATHS.option) ? testOptionRoute : testAnswerRoute);
/** The address a response sends the next key press to. */
const next = (xml: string) => /action="([^"]+)"/.exec(xml)![1].replace(/&amp;/g, "&");
const says = (xml: string, id: PromptId, lang: "en" | "es") => xml.includes(escapeXml(promptText(id, lang)));
const escapeXml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);
const stale = (r: { xml: string }, why: string) => assert.ok(says(r.xml, "test_stale", "en") && r.xml.includes("<Hangup/>") && !r.xml.includes("<Gather"), `${why}: ${r.xml.slice(0, 300)}`);

/** Start a real (allowlist) test with a stand-in for the provider: the answer address and the call id. */
async function realTest(versionId: string, revision: number) {
  live(); await clearLimits();
  const placed: OutboundCall[] = [];
  const callSid = sid();
  const create: CreateCall = async (_c, call) => { placed.push(call); return { sid: callSid }; };
  assert.deepEqual(await startMenuTest(actor, { versionId, revision }, { createCall: create }), { ok: true, captured: false, counted: false });
  assert.equal(placed.length, 1);
  assert.deepEqual([placed[0].to, placed[0].from, placed[0].timeout, placed[0].timeLimit], [TESTER, HOEP, 30, 600]);
  assert.ok(placed[0].url.startsWith(`${BASE}${TEST_PATHS.answer}?t=`));
  return { path: placed[0].url.slice(BASE.length), CallSid: callSid };
}

test("the token: ids and an expiry, signed; another key, a change or the past is refused", () => {
  const c = { versionId: randomUUID(), revision: 3, testId: randomUUID(), expiresAt: new Date(Math.floor(Date.now() / 1000) * 1000 + 60_000) };
  const t = signTestToken(c, TOKEN);
  assert.deepEqual(readTestToken(t, TOKEN, new Date()), c);
  assert.ok(!phoneDigits.test(t));
  assert.equal(readTestToken(t, "another", new Date()), null);
  assert.equal(readTestToken(t.replace(`.3.`, `.4.`), TOKEN, new Date()), null);
  assert.equal(readTestToken(t, TOKEN, new Date(c.expiresAt.getTime() + 1000)), null);
  for (const bad of [null, "", "a.b.c.d.e", `${t}x`, t.slice(0, -1)]) assert.equal(readTestToken(bad, TOKEN, new Date()), null, String(bad));
});

test("a test call, end to end: nothing counts until a language is pressed; ring groups announce, messages are read, voicemail records nothing", async (t) => {
  await setPhoneSystem(false); // it works before the phone line is switched on
  await prisma.appSetting.deleteMany({ where: { key: { in: [MENU_DUTY_KEY, MENU_HOURS_KEY] } } });
  const { weekday } = siteWeekdayHour(new Date());
  const otherDay = { days: [(weekday + 3) % 7], start: "09:00", end: "17:00" };
  const id = await freshDraft({ schema: 1, options: [versionOne().options[0], { ...message }, { ...voicemail }, versionOne().options[1]] });
  assert.deepEqual(await setLineDuty(actor, { optionId: "events", language: "en", duty: "bi" }), { ok: true });
  assert.deepEqual(await setLineHours(actor, { optionId: "events", language: "en", hours: null }), { ok: true });
  await backgroundSettled();
  await putTestNumber();
  const counts = async () => [await prisma.phoneVoicemail.count(), await prisma.phoneCall.count(), await prisma.invitationCallLog.count()];
  const before = await counts();
  const { path, CallSid } = await realTest(id, 1);
  await backgroundSettled();
  clearEmailOutbox(); clearTwilioOutbox(); heard.length = 0;

  const answer = await hit(testAnswerRoute, path, { CallSid });
  assert.equal(answer.status, 200);
  assert.ok(says(answer.xml, "test_intro", "en") && says(answer.xml, "test_intro", "es") && says(answer.xml, "welcome", "en") && says(answer.xml, "menu_language", "es"), answer.xml);
  assert.equal((await versionRow(id)).testCallSid, CallSid);
  const language = next(answer.xml);
  // a voicemail presses nothing, or the wrong key: not tested
  for (const params of [{}, { Digits: "9" }] as Record<string, string>[]) {
    const r = await hit(testLanguageRoute, language, { CallSid, ...params });
    assert.ok(r.xml.includes("<Gather"));
    assert.equal((await versionRow(id)).testedRevision, null);
  }
  const spent = await hit(testLanguageRoute, language.replace("n=1", "n=2"), { CallSid });
  assert.ok(says(spent.xml, "test_end", "en") && !spent.xml.includes("<Gather"), "read twice, then the end");
  assert.equal((await versionRow(id)).testedRevision, null);

  const english = await hit(testLanguageRoute, language, { CallSid, Digits: "1" });
  let row = await versionRow(id);
  assert.deepEqual([row.testedRevision, row.testedById], [1, actor.id], "one language is enough");
  for (const s of ["For events, press 1.", "For news, press 2.", "To leave a message, press 3.", "To speak with an officer, press 4."]) assert.ok(english.xml.includes(s), s);
  assert.ok(says(english.xml, "test_back_language", "en") && !english.xml.includes("Para eventos"));

  let menu = next(english.xml);
  const press = async (Digits: string) => { const r = await hit(testOptionRoute, menu, { CallSid, Digits }); if (r.xml.includes("<Gather")) menu = next(r.xml); return r; };
  assert.ok(says((await press("1")).xml, "test_ring_open", "en"), "someone on duty, any time");
  await setLineHours(actor, { optionId: "events", language: "en", hours: otherDay });
  assert.ok(says((await press("1")).xml, "test_ring_closed", "en"), "outside the new-menu hours");
  await setLineDuty(actor, { optionId: "events", language: "en", duty: null });
  assert.ok(says((await press("1")).xml, "test_ring_nobody", "en"), "nobody on duty in the new menu");
  assert.ok(says((await press("4")).xml, "test_ring_nobody", "en"), "an option with nobody on today's menu");
  const news = await press("2");
  assert.ok(news.xml.includes("We meet on Saturday.") && news.xml.includes("For events, press 1."), "read, then the menu again");
  const mail = await press("3");
  assert.ok(says(mail.xml, "voicemail_greeting", "en") && says(mail.xml, "test_voicemail", "en") && mail.xml.includes("<Gather"));
  assert.ok(says((await press("7")).xml, "invalid", "en"));
  const back = await press("0");
  assert.ok(says(back.xml, "menu_language", "en") && !says(back.xml, "welcome", "en"), "0 changes language, in a test");
  const spanish = await hit(testLanguageRoute, next(back.xml), { CallSid, Digits: "2" });
  assert.ok(spanish.xml.includes("Para eventos, oprima 1.") && spanish.xml.includes("Para noticias, oprima 2."));
  const quiet = await hit(testOptionRoute, next(spanish.xml), { CallSid });
  assert.ok(quiet.xml.includes("<Gather"), "read again");
  assert.ok(says((await hit(testOptionRoute, next(quiet.xml), { CallSid })).xml, "test_end", "es"), "then the end");
  const last = await hit(testOptionRoute, next(spanish.xml).replace(/r=\d+/, `r=${TEST_MAX_ROUNDS}`), { CallSid, Digits: "2" });
  assert.ok(says(last.xml, "test_end", "es") && !last.xml.includes("<Gather"), "a call tries only so many choices");

  await backgroundSettled();
  assert.deepEqual(await counts(), before, "no voicemail, call or call-list rows");
  assert.deepEqual(emailOutbox().length, 2 * 4, "only the two setting changes made during the call emailed anyone");
  assert.equal(twilioOutbox().length, 0);
  const tested = (await auditRows("PhoneMenuVersion")).filter((a) => a.action === "PHONE_MENU_TESTED" && a.resourceId === id);
  assert.equal(tested.length, 1, "noted once per revision");
  assert.ok(!holdsPhoneNumber(tested[0].changes));
  t.diagnostic(`${heard.length} responses`);
});

test("every step checks again: signature, token, expiry, draft, revision, test, call and number", async () => {
  await putTestNumber();
  const id = await freshDraft();
  const { path, CallSid } = await realTest(id, 1);
  const first = await hit(testAnswerRoute, path, { CallSid });
  assert.ok(first.xml.includes("<Gather"));
  const language = next(first.xml);
  const menu = next((await hit(testLanguageRoute, language, { CallSid, Digits: "1" })).xml);
  const steps: [string, Record<string, string>][] = [[path, {}], [language, { Digits: "1" }], [menu, { Digits: "2" }]];
  const refusedEverywhere = async (why: string, params: Record<string, string> = {}, change: (p: string) => string = (p) => p) => {
    for (const [p, extra] of steps) stale(await hit(routeFor(p), change(p), { CallSid, ...extra, ...params }), `${why} ${p.split("?")[0]}`);
  };
  for (const [p, extra] of steps) {
    assert.ok(!says((await hit(routeFor(p), p, { CallSid, ...extra })).xml, "test_stale", "en"), `valid: ${p}`);
    assert.equal((await hit(routeFor(p), p, { CallSid, ...extra }, { signed: false })).status, 403, "unsigned");
  }
  await refusedEverywhere("another call", { CallSid: sid() });
  await refusedEverywhere("not a call id", { CallSid: "CA123" });
  await refusedEverywhere("another number", { To: BOTH_LANGS });
  await refusedEverywhere("a tampered token", {}, (p) => p.replace(/t=([^&]+)/, (_m, t) => `t=${t.slice(0, -2)}xx`));
  await refusedEverywhere("no token", {}, (p) => p.replace(/t=[^&]+/, "t="));

  // an expired token, even for the current test
  const row = await versionRow(id);
  const old = signTestToken({ versionId: id, revision: 1, testId: row.testId!, expiresAt: new Date(Date.now() - 1000) }, TOKEN);
  await refusedEverywhere("an expired token", {}, (p) => p.replace(/t=[^&]+/, `t=${old}`));
  await prisma.phoneMenuVersion.update({ where: { id }, data: { testExpiresAt: new Date(Date.now() - 1000) } });
  await refusedEverywhere("an expired test");
  await prisma.phoneMenuVersion.update({ where: { id }, data: { testExpiresAt: row.testExpiresAt } });

  await putTestNumber({ verified: false });
  await refusedEverywhere("the number no longer verified");
  await prisma.appSetting.delete({ where: { key: TEST_NUMBER_KEY } });
  await refusedEverywhere("the number removed");
  await putTestNumber();
  assert.ok((await hit(testAnswerRoute, path, { CallSid })).xml.includes("<Gather"), "still good");

  // edited during the call: a stale revision, and the new revision is untested
  assert.deepEqual(await saveDraft(actor.id, { versionId: id, revision: 1, definition: versionOne() }), { ok: true, revision: 2 });
  await refusedEverywhere("edited mid-call");
  assert.equal((await versionRow(id)).testedRevision, null);

  // a second test ends the first
  const one = await realTest(id, 2);
  const two = await realTest(id, 2);
  stale(await hit(testAnswerRoute, one.path, { CallSid: one.CallSid }), "replaced by a newer test");
  stale(await hit(testLanguageRoute, `${TEST_PATHS.language}?${one.path.split("?")[1]}&n=1&r=1`, { CallSid: one.CallSid, Digits: "1" }), "replaced");
  assert.equal((await versionRow(id)).testedRevision, null, "an old call can't mark the draft");
  assert.ok((await hit(testAnswerRoute, two.path, { CallSid: two.CallSid })).xml.includes("<Gather"));

  await discardDraft(actor.id, id);
  stale(await hit(testAnswerRoute, two.path, { CallSid: two.CallSid }), "discarded");
  capture();
});

test("no response of a test call can dial or record", () => {
  assert.ok(heard.length > 30);
  for (const xml of heard) assert.ok(!/<(Dial|Record|Number|Client|Sip|Conference|Message)\b/.test(xml) && !/recordingStatusCallback|callerId/.test(xml), xml);
});

// ───────────────────────── submit, decide and go back ─────────────────────────
test("rollback: previousOf walks back through a chain, and a rollback stands for what it restored", () => {
  const row = (id: string, o: Partial<Lineage> = {}): [string, Lineage] => [id, { id, origin: "draft", replacedId: null, restoredFromId: null, ...o }];
  // 1 (today's menu) <- 2 <- 3 <- 4 (back to 2) <- 5 (back to 1: 4 stands for 2, and 2 replaced 1) <- 6 (approved after)
  const rows = new Map<string, Lineage>([
    row("1", { origin: "migration" }), row("2", { replacedId: "1" }), row("3", { replacedId: "2" }),
    row("4", { origin: "rollback", replacedId: "3", restoredFromId: "2" }), row("5", { origin: "rollback", replacedId: "4", restoredFromId: "1" }), row("6", { replacedId: "5" }),
  ]);
  assert.deepEqual(["3", "2", "4", "5", "6"].map((id) => previousOf(rows, id)), ["2", "1", "1", null, "5"]);
  assert.equal(previousOf(rows, "1"), null, "version 1 has nothing before it");
  assert.equal(previousOf(rows, "nope"), null);
  assert.equal(previousOf(new Map([row("x", { replacedId: "gone" })]), "x"), null, "a link that goes nowhere");
  assert.equal(previousOf(new Map([row("a", { origin: "rollback", restoredFromId: "b" }), row("b", { origin: "rollback", restoredFromId: "a" })]), "a"), null, "a loop ends");
});

let presidentId = "", vpId = "", bothId = "";
const person = async (name: string, roles: BoardRoleType[]) => {
  const p = await prisma.patient.create({
    data: { email: `${tag}.${name}@hemoelpaso.org`, role: "board", source: "web", contactProfile: { create: { firstName: name, lastName: tag } }, boardRoles: { create: roles.map((role) => ({ role, assignedBy: "test" })) } },
  });
  patients.push(p.id);
  return p.id;
};
const decider = (id: string, name: string, roles: string[], isSettingsAdmin = false): DecidingActor => ({ id, name, isSettingsAdmin, boardRoles: roles.map((role) => ({ role, active: true })) });
const president = () => decider(presidentId, "Pat President", ["PRESIDENT"]);
/** Launch state handed to the services, so a test doesn't depend on whether the dev database's switch was ever on. */
const afterLaunch: Launched = async () => true;
const beforeLaunch: Launched = async () => false;
const officersTo = ["president", "secretary", "treasurer", "vicepresident"].map((x) => `${x}@${emailDomain()}`).sort();
/** Version 1 with one word changed, so it differs from the current menu. */
const menuWith = (word: string): MenuDefinition => { const m = versionOne(); m.options[0].en.menuText = word; return m; };
/** Write one line's duty (a number id or null) or hours straight to its setting, skipping the checks the service makes. */
async function writeLine(kind: "duty" | "hours", optionId: string, language: "en" | "es", value: unknown) {
  const key = kind === "duty" ? MENU_DUTY_KEY : MENU_HOURS_KEY;
  const row = await prisma.appSetting.findUnique({ where: { key } });
  const all = { ...((row?.value as Record<string, Record<string, unknown>> | undefined) ?? {}) };
  all[optionId] = { ...all[optionId], [language]: value };
  await prisma.appSetting.upsert({ where: { key }, update: { value: all as Prisma.InputJsonValue }, create: { key, value: all as Prisma.InputJsonValue } });
}
/** Every ring line answered by the bilingual member, at any hour. */
async function linesAllRing() {
  await prisma.appSetting.deleteMany({ where: { key: { in: [MENU_DUTY_KEY, MENU_HOURS_KEY] } } });
  for (const optionId of ["events", "officer"]) for (const language of ["en", "es"] as const) await writeLine("duty", optionId, language, "bi");
}
/** A draft that a test call heard at its current revision. */
async function testedDraft(definition: MenuDefinition) {
  const id = await freshDraft(definition);
  await prisma.phoneMenuVersion.update({ where: { id }, data: { testedRevision: (await versionRow(id)).revision, testedById: actor.id, testedAt: new Date() } });
  return id;
}
const send = async (id: string) => submitDraft(actor, { versionId: id, revision: (await versionRow(id)).revision });
const refusal = (r: Awaited<ReturnType<typeof submitDraft>>) => (r.ok ? null : { error: r.error, targets: (r.targets ?? []).map((t) => `${t.optionId}.${t.language}:${t.gaps.join("+")}`) });
const openDrafts = () => prisma.phoneMenuVersion.updateMany({ where: { status: { in: ["draft", "submitted"] }, createdById: actor.id }, data: { status: "discarded" } });
const approval = (id: string, row: { revision: number }, currentId: string) => ({ versionId: id, revision: row.revision, currentId });
const currentId = async () => (await currentMenu())!.id;

test("approval: set up the President, the Vice President and one who is both", async () => {
  presidentId = await person("President", ["PRESIDENT"]);
  vpId = await person("Vp", ["VICE_PRESIDENT"]);
  bothId = await person("Both", ["PRESIDENT", "VICE_PRESIDENT"]);
  await linesAllRing();
  await openDrafts();
});

test("submit: refused when untested, stale, identical to the current menu, or when a ring line has nobody who can answer it", async () => {
  await openDrafts();
  const untested = await freshDraft(menuWith("For events and more"));
  const rev = (await versionRow(untested)).revision;
  assert.equal(errorCode(await submitDraft(actor, { versionId: untested, revision: rev })), "not_tested");
  assert.equal(errorCode(await submitDraft(actor, { versionId: untested, revision: rev + 5 })), "stale");
  for (const bad of [null, {}, { versionId: untested }, { versionId: untested, revision: "1" }, { versionId: "", revision: 1 }]) assert.equal(errorCode(await submitDraft(actor, bad)), "bad_request", JSON.stringify(bad));
  assert.equal(errorCode(await submitDraft(actor, { versionId: randomUUID(), revision: 1 })), "not_found");

  await openDrafts();
  const half = await testedDraft({ schema: 1, options: [{ ...versionOne().options[0], en: { ...(versionOne().options[0] as { en: object }).en, label: "" } } as MenuOption] });
  const incomplete = await send(half);
  assert.ok(!incomplete.ok && incomplete.error === "invalid" && incomplete.issues!.some((i) => i.path === "options.0.en.label"), "an unfinished draft is refused with the validator's issues");

  await openDrafts();
  assert.equal(errorCode(await send(await testedDraft(versionOne()))), "same_as_current");

  // each way a ring line can have nobody who can answer; every line is the bilingual member's until one is changed
  await openDrafts();
  const id = await testedDraft(menuWith("For events and more"));
  const gone = await boardOwner("Gone", true);
  await prisma.boardRole.updateMany({ where: { patientId: gone }, data: { active: false } });
  const unpledged = await boardOwner("Np", true);
  await prisma.confidentialityPledge.deleteMany({ where: { patientId: unpledged } });
  const routing = parseRouting((await prisma.appSetting.findUniqueOrThrow({ where: { key: ROUTING_KEY } })).value);
  routing.numbers.push(num("uv", bilingual, "+19155550193", false), num("ex", gone, "+19155550194"), num("np", unpledged, "+19155550195"));
  await prisma.appSetting.update({ where: { key: ROUTING_KEY }, data: { value: routing as unknown as Prisma.InputJsonValue } });

  const cases: [string, () => Promise<void>, string][] = [
    ["nobody assigned", () => writeLine("duty", "events", "en", null), "events.en:unassigned"],
    ["a number that is gone", () => writeLine("duty", "events", "en", "gone"), "events.en:unassigned"],
    ["not verified", () => writeLine("duty", "events", "en", "uv"), "events.en:unverified"],
    ["no longer on the board", () => writeLine("duty", "events", "en", "ex"), "events.en:not_board"],
    ["no current pledge", () => writeLine("duty", "events", "en", "np"), "events.en:no_pledge"],
    ["not tagged with the language", () => writeLine("duty", "events", "es", "en"), "events.es:language"],
    ["hours that can't be read", () => writeLine("hours", "events", "en", "not hours"), "events.en:hours_unreadable"],
    ["the officer line, Spanish side, with nobody", () => writeLine("duty", "officer", "es", null), "officer.es:unassigned"],
  ];
  for (const [name, apply, want] of cases) {
    await linesAllRing();
    await apply();
    assert.deepEqual(refusal(await send(id)), { error: "targets", targets: [want] }, name);
    assert.equal((await versionRow(id)).status, "draft", `${name}: nothing was sent`);
  }
  // no setting at all: version 1's lines follow today's menu, which here has one number for events and none for the officer
  await prisma.appSetting.deleteMany({ where: { key: { in: [MENU_DUTY_KEY, MENU_HOURS_KEY] } } });
  const bare = refusal(await send(id));
  assert.ok(bare && bare.targets.includes("officer.en:unassigned") && bare.targets.includes("officer.es:unassigned") && !bare.targets.some((t) => t.startsWith("events.en")), JSON.stringify(bare));
  assert.equal((await prisma.auditLog.count({ where: { action: "PHONE_MENU_SUBMITTED", resourceId: id } })), 0);
  await linesAllRing();
  await openDrafts();
});

test("submit and withdraw: the settings account sends a tested draft; only the President is told; availability is not a requirement", async () => {
  await openDrafts();
  await linesAllRing();
  await prisma.phoneMember.update({ where: { patientId: bilingual }, data: { available: false } });
  const id = await testedDraft(menuWith("For events and more"));
  await backgroundSettled();
  clearEmailOutbox();
  const number = (await versionRow(id)).number;
  assert.deepEqual(await send(id), { ok: true });
  await backgroundSettled();
  await prisma.phoneMember.update({ where: { patientId: bilingual }, data: { available: true } });
  let row = await versionRow(id);
  assert.deepEqual([row.status, row.submittedById], ["submitted", actor.id]);
  assert.deepEqual(emailOutbox().map((m) => m.to), [`president@${emailDomain()}`], "the President only");
  const mail = emailOutbox()[0];
  assert.ok(mail.html.includes(`version ${number}`) && mail.html.includes("/admin/settings/phone/menu/review") && mail.html.includes("versión"));
  assert.ok(!mail.html.includes("For events and more") && !holdsPhoneNumber(mail.html), "no typed words, no numbers");
  const submitted = (await auditRows("PhoneMenuVersion")).filter((a) => a.action === "PHONE_MENU_SUBMITTED" && a.resourceId === id);
  assert.equal(submitted.length, 1);
  assert.deepEqual(Object.keys(submitted[0].changes as object).sort(), ["revision", "versionId"], "ids only");
  // submitted: can't be saved, tested, sent again or discarded as a draft
  assert.equal(errorCode(await saveDraft(actor.id, { versionId: id, revision: row.revision, definition: menuWith("Other") })), "not_found");
  assert.equal(errorCode(await send(id)), "not_found");
  assert.equal(errorCode(await discardDraft(actor.id, id)), "not_found");
  assert.equal(errorCode(await createDraft(actor.id, VERSION_ONE_ID)), "draft_open", "a waiting draft is the one open draft");

  // withdrawn: a draft again, still tested at the same revision; one save clears that
  await backgroundSettled();
  clearEmailOutbox();
  assert.deepEqual(await withdrawDraft(actor, { versionId: id }), { ok: true });
  await backgroundSettled();
  row = await versionRow(id);
  assert.deepEqual([row.status, row.submittedById, row.submittedAt, row.testedRevision === row.revision], ["draft", null, null, true]);
  assert.equal(emailOutbox().length, 0, "taking a draft back emails nobody");
  assert.equal(errorCode(await withdrawDraft(actor, { versionId: id })), "not_found");
  assert.equal(errorCode(await withdrawDraft(actor, {})), "bad_request");
  assert.equal((await auditRows("PhoneMenuVersion")).filter((a) => a.action === "PHONE_MENU_WITHDRAWN" && a.resourceId === id).length, 1);
  assert.deepEqual(await send(id), { ok: true }, "and it can be sent again");
  await withdrawDraft(actor, { versionId: id });
  assert.ok((await saveDraft(actor.id, { versionId: id, revision: row.revision, definition: menuWith("For events and also") })).ok);
  assert.equal(errorCode(await send(id)), "not_tested", "a change after taking it back needs a new test");
  await openDrafts();
});

test("decide: only the President, never one who wrote it, and not when what they were shown has changed", async () => {
  await openDrafts();
  await linesAllRing();
  await backgroundSettled();
  clearEmailOutbox();
  const id = await testedDraft(menuWith("For events and more"));
  assert.deepEqual(await send(id), { ok: true });
  const row = await versionRow(id), cur = await currentId();
  const ask = approval(id, row, cur);

  const wrongPeople: [string, DecidingActor, string][] = [
    ["the settings account", decider(actor.id, "Menu Admin", ["PRESIDENT"], true), "not_president"],
    ["the Vice President", decider(vpId, "Vic Vp", ["VICE_PRESIDENT"]), "not_president"],
    ["a President who is also Vice President", decider(bothId, "Both Hats", ["PRESIDENT", "VICE_PRESIDENT"]), "stands_behind_admin"],
  ];
  for (const [who, person, want] of wrongPeople) {
    assert.equal(errorCode(await approveDraft(person, ask, new Date(), afterLaunch)), want, who);
    assert.equal(errorCode(await rejectDraft(person, { versionId: id, revision: row.revision }, new Date(), afterLaunch)), want, `${who} (reject)`);
  }
  for (const field of ["createdById", "editedById", "submittedById"] as const) {
    const was = row[field];
    await prisma.phoneMenuVersion.update({ where: { id }, data: { [field]: presidentId } });
    assert.equal(errorCode(await approveDraft(president(), ask)), "own_draft", field);
    assert.equal(errorCode(await rejectDraft(president(), { versionId: id, revision: row.revision })), "own_draft", `${field} (reject)`);
    await prisma.phoneMenuVersion.update({ where: { id }, data: { [field]: was } });
  }
  for (const bad of [null, {}, { versionId: id }, { versionId: id, revision: row.revision }, { versionId: id, revision: 1.5, currentId: cur }]) assert.equal(errorCode(await approveDraft(president(), bad)), "bad_request", JSON.stringify(bad));
  assert.equal(errorCode(await approveDraft(president(), { ...ask, revision: row.revision + 1 })), "revision_changed");
  assert.equal(errorCode(await approveDraft(president(), { ...ask, currentId: randomUUID() })), "current_changed");
  assert.equal(errorCode(await approveDraft(president(), { ...ask, versionId: randomUUID() })), "not_found");
  assert.equal((await versionRow(id)).status, "submitted", "every refusal left it waiting");
  await backgroundSettled();
  assert.equal(emailOutbox().filter((m) => m.kind === "ADMIN_CHANGE_NOTICE").length, 1, "only the submit notice: refusals email nobody");

  // the ring lines are checked again at approval
  await writeLine("duty", "events", "en", null);
  const blocked = await approveDraft(president(), ask);
  assert.ok(!blocked.ok && blocked.error === "targets" && blocked.targets!.map((t) => `${t.optionId}.${t.language}`).join() === "events.en");
  const rejectedAnyway = await rejectDraft(president(), { versionId: id, revision: row.revision, reason: "x" });
  assert.ok(rejectedAnyway.ok, "a draft with a line gap can still be rejected");
  await linesAllRing();
  await openDrafts();
});

test("approve: becomes the current menu, replaces the one the President saw, emails all four officers with ids only", async () => {
  await openDrafts();
  await linesAllRing();
  const before = await currentId();
  const id = await testedDraft(menuWith("For events and more"));
  await send(id);
  const row = await versionRow(id);
  await backgroundSettled(); // the submit notice reads the switch before it sends: let it land before the outbox is cleared
  clearEmailOutbox();
  const r = await approveDraft(president(), approval(id, row, before));
  assert.ok(r.ok && r.number === row.number, JSON.stringify(r));
  await backgroundSettled();
  const done = await versionRow(id);
  assert.deepEqual([done.status, done.approvedById, done.replacedId, done.approvedAt !== null], ["approved", presidentId, before, true]);
  assert.equal(await currentId(), id, "the newest approved version is the current one");
  assert.deepEqual((await currentMenu())!.menu, menuWith("For events and more"));
  assert.deepEqual(emailOutbox().map((m) => m.to).sort(), officersTo);
  for (const m of emailOutbox()) {
    assert.ok(m.html.includes(`version ${row.number}`) && m.html.includes("Pat President") && m.html.includes("versión") && /still plays today|plays the new menu/.test(m.html) && /sigue con el menú actual|reproduce el menú nuevo/.test(m.html), m.to);
    assert.ok(!m.html.includes("For events and more") && !holdsPhoneNumber(m.html), "no typed words, no numbers");
  }
  const audit = (await auditRows("PhoneMenuVersion")).filter((a) => a.action === "PHONE_MENU_APPROVED" && a.resourceId === id);
  assert.equal(audit.length, 1);
  assert.deepEqual(Object.keys(audit[0].changes as object).sort(), ["replacedId", "revision", "versionId"], "ids only");
  assert.equal(errorCode(await approveDraft(president(), approval(id, row, id))), "not_found", "decided drafts can't be decided again");
  assert.equal(errorCode(await createDraft(actor.id, id)), "ok", "a new draft can be started from an approved one");
  await openDrafts();
});

test("launched: a PHONE_MENU_V2_ON audit row or the switch's settings row, and nothing else", async () => {
  const undo = new Error("rolled back");
  await assert.rejects(prisma.$transaction(async (tx) => {
    await tx.auditLog.deleteMany({ where: { action: "PHONE_MENU_V2_ON" } });
    await tx.appSetting.deleteMany({ where: { key: MENU_V2_KEY } });
    assert.equal(await menuLaunched(tx), false, "never switched on");
    await tx.auditLog.create({ data: { action: "PHONE_MENU_V2_OFF", resourceType: "PhoneMenuV2" } });
    assert.equal(await menuLaunched(tx), false, "an OFF entry alone is not a launch");
    await tx.auditLog.create({ data: { action: "PHONE_MENU_V2_ON", resourceType: "PhoneMenuV2" } });
    assert.equal(await menuLaunched(tx), true, "the audit entry");
    await tx.auditLog.deleteMany({ where: { action: "PHONE_MENU_V2_ON" } });
    await tx.appSetting.create({ data: { key: MENU_V2_KEY, value: menuV2Row(false, null, new Date()) as unknown as Prisma.InputJsonValue } });
    assert.equal(await menuLaunched(tx), true, "the settings row, after the audit entry has been purged");
    throw undo;
  }, { timeout: 15_000 }), undo);
});

test("reject: final, the reason is kept for the settings account and is never emailed or audited", async () => {
  await openDrafts();
  await linesAllRing();
  const id = await testedDraft(menuWith("For events and so on"));
  await send(id);
  const row = await versionRow(id);
  const reason = "Please say the hours   more clearly\u0007.";
  for (const bad of [{ versionId: id }, { versionId: id, revision: row.revision, reason: 5 }, { versionId: id, revision: row.revision, reason: ["x"] }]) assert.equal(errorCode(await rejectDraft(president(), bad)), "bad_request", JSON.stringify(bad));
  assert.equal(errorCode(await rejectDraft(president(), { versionId: id, revision: row.revision, reason: "a".repeat(301) })), "reason_too_long");
  assert.equal(errorCode(await rejectDraft(president(), { versionId: id, revision: row.revision + 1 })), "revision_changed");
  await backgroundSettled();
  clearEmailOutbox();
  const done = await rejectDraft(president(), { versionId: id, revision: row.revision, reason });
  assert.ok(done.ok);
  await backgroundSettled();
  const after = await versionRow(id);
  assert.deepEqual([after.status, after.rejectedById, after.rejectedReason], ["rejected", presidentId, "Please say the hours more clearly."], "trimmed, spaces collapsed, control characters dropped");
  assert.equal(after.approvedAt, null);
  assert.deepEqual(emailOutbox().map((m) => m.to).sort(), officersTo);
  for (const m of emailOutbox()) assert.ok(!m.html.includes("hours") && !m.html.includes("clearly") && m.html.includes(`version ${row.number}`) && m.html.includes("rechaz"), "the reason is not in any email");
  const audit = (await auditRows("PhoneMenuVersion")).filter((a) => a.action === "PHONE_MENU_REJECTED" && a.resourceId === id);
  assert.equal(audit.length, 1);
  assert.ok(!JSON.stringify(audit[0]).includes("clearly") && Object.keys(audit[0].changes as object).sort().join() === "revision,versionId", "or in the audit log");
  assert.equal(errorCode(await rejectDraft(president(), { versionId: id, revision: row.revision })), "not_found", "final");
  assert.equal((await versionRow(id)).status, "rejected");
  // only the settings account sees the reason
  const forSettings = await menuPageView(new Date(), { settings: true }), forOthers = await menuPageView(new Date(), { rollback: true });
  assert.equal(forSettings.history.find((h) => h.id === id)?.reason, "Please say the hours more clearly.");
  assert.equal(forOthers.history.find((h) => h.id === id)?.reason, null);
  assert.equal(forSettings.history.find((h) => h.id === id)?.by, "President " + tag, "who rejected it");
  // blank and missing reasons are nothing, and "start a draft from this" copies a rejected one
  const second = await testedDraft(menuWith("For events and so forth"));
  await send(second);
  assert.ok((await rejectDraft(president(), { versionId: second, revision: (await versionRow(second)).revision, reason: "   " })).ok);
  assert.equal((await versionRow(second)).rejectedReason, null);
  const copy = await createDraft(actor.id, id);
  assert.ok(copy.ok && (await versionRow(copy.versionId)).definition !== null);
  await openDrafts();
});

test("review: what changes, the greeting for voicemail included, who would answer, and who may decide", async () => {
  await openDrafts();
  await linesAllRing();
  const menu = menuWith("For events and the rest") as MenuDefinition & { options: { en: Record<string, unknown>; es: Record<string, unknown> }[] };
  menu.options[0].en.noAnswer = GREETING.en; menu.options[0].es.noAnswer = GREETING.es;
  const id = await testedDraft(menu);
  assert.equal((await menuReviewView(president())).draft, null, "nothing waiting");
  await send(id);
  const view = await menuReviewView(president());
  assert.deepEqual([view.draft!.number, view.current!.id, view.decide, view.blocked], [(await versionRow(id)).number, await currentId(), "ok", 0]);
  assert.deepEqual(view.summary, { added: 0, removed: 0, moved: 0, changed: 1 });
  const events = view.options.find((o) => o.id === "events")!;
  assert.deepEqual(events.fields.map((f) => [f.field, f.before]), [["en.menuText", "For events and more"], ["en.noAnswer", null], ["es.noAnswer", null]]);
  assert.deepEqual(events.fields.map((f) => f.after), ["For events and the rest", GREETING.en, GREETING.es]);
  assert.equal(view.options.find((o) => o.id === "officer")!.status, "unchanged");
  assert.deepEqual(events.lines.map((l) => [l.language, l.owner?.startsWith("Bi"), l.masked?.endsWith("0192"), l.gaps, l.available]), [["en", true, true, [], true], ["es", true, true, [], true]]);
  assert.ok(!JSON.stringify(view).includes(BOTH_LANGS), "numbers leave the server masked");
  // the whole script: the greeting, then the standard notices, in each language
  for (const side of view.sides) {
    const o = side.options[0].outcome;
    assert.ok(o.type === "ring" && o.unanswered.map((l) => l.text).join(" ") === `${GREETING[side.lang]} ${promptText("voicemail_notices", side.lang)}`);
  }
  assert.ok(view.sides[0].options[0].choice.text.startsWith("For events and the rest"));
  assert.equal((await menuReviewView(decider(actor.id, "x", ["PRESIDENT"], true))).decide, "not_president");
  assert.equal((await menuReviewView(decider(vpId, "x", ["VICE_PRESIDENT"]), afterLaunch)).decide, "not_president");
  assert.equal((await menuReviewView(decider(bothId, "x", ["PRESIDENT", "VICE_PRESIDENT"]), afterLaunch)).decide, "stands_behind_admin");
  assert.equal((await menuReviewView(decider(actor.id, "x", ["PRESIDENT"]))).decide, "own_draft");
  // a line with nobody is shown and counted, and approving it is refused
  await writeLine("duty", "events", "es", null);
  const gap = await menuReviewView(president());
  assert.equal(gap.blocked, 1);
  assert.deepEqual(gap.options.find((o) => o.id === "events")!.lines.find((l) => l.language === "es")!.gaps, ["unassigned"]);
  await linesAllRing();
  await openDrafts();
});

test("rollback: one step at a time, walking back to version 1; nobody approves it; the warning shows when a line would ring nobody", async () => {
  await openDrafts();
  await linesAllRing();
  const approve = async (word: string) => {
    const id = await testedDraft(menuWith(word));
    assert.deepEqual(await send(id), { ok: true });
    const done = await approveDraft(president(), approval(id, await versionRow(id), await currentId()));
    assert.ok(done.ok, JSON.stringify(done));
    return id;
  };
  const p = await approve("For events P"), q = await approve("For events Q");
  assert.equal(await currentId(), q);
  assert.equal((await rollbackTarget(q))?.id, p);

  // a draft is waiting while the menu goes back: its approval is refused for what changed, and the President is told why
  const waiting = await testedDraft(menuWith("For events W"));
  await send(waiting);
  const seen = approval(waiting, await versionRow(waiting), q);
  await backgroundSettled();
  clearEmailOutbox();
  assert.equal(errorCode(await rollBack({ id: vpId, name: "Vic Vp" }, {})), "bad_request");
  assert.equal(errorCode(await rollBack({ id: vpId, name: "Vic Vp" }, { currentId: p })), "current_changed", "it must be the version they were looking at");
  const r1 = await rollBack({ id: vpId, name: "Vic Vp" }, { currentId: q });
  assert.ok(r1.ok && r1.restored === (await versionRow(p)).number);
  await backgroundSettled();
  const row1 = await prisma.phoneMenuVersion.findUniqueOrThrow({ where: { id: await currentId() } });
  assert.deepEqual([row1.origin, row1.status, row1.restoredFromId, row1.replacedId, row1.approvedById], ["rollback", "approved", p, q, vpId]);
  assert.deepEqual((await currentMenu())!.menu, menuWith("For events P"), "the earlier menu is back, as a new version");
  assert.deepEqual(emailOutbox().map((m) => m.to).sort(), officersTo);
  for (const m of emailOutbox()) assert.ok(m.html.includes("Vic Vp") && m.html.includes(`version ${r1.number}`) && !m.html.includes("For events P") && !holdsPhoneNumber(m.html), m.to);
  const audit = (await auditRows("PhoneMenuVersion")).filter((a) => a.action === "PHONE_MENU_ROLLED_BACK");
  assert.equal(audit.length, 1);
  assert.deepEqual(Object.keys(audit[0].changes as object).sort(), ["replacedId", "restoredFromId", "versionId"], "ids only");
  assert.equal(errorCode(await approveDraft(president(), seen)), "current_changed", "the draft was seen before the menu went back");
  assert.equal((await versionRow(waiting)).status, "submitted");
  assert.ok((await approveDraft(president(), approval(waiting, await versionRow(waiting), await currentId()))).ok, "shown again, it can be approved");
  assert.equal((await versionRow(waiting)).replacedId, row1.id);

  // walk back from W: the version it replaced (the rollback row, P's menu), then what P replaced (the menu approved
  // earlier in this test file), then what that replaced: version 1's menu. Then there is nothing before.
  const back = async () => { const r = await rollBack({ id: presidentId, name: "Pat President" }, { currentId: await currentId() }); assert.ok(r.ok, JSON.stringify(r)); return (await currentMenu())!.menu; };
  assert.deepEqual(await back(), menuWith("For events P"), "back past the approved W lands on the menu the rollback restored");
  assert.deepEqual(await back(), menuWith("For events and more"), "repeated rollbacks walk further back, not between two menus");
  assert.deepEqual(await back(), versionOne(), "back to version 1's menu");
  assert.equal(errorCode(await rollBack({ id: vpId, name: "Vic Vp" }, { currentId: await currentId() })), "no_previous", "and version 1 has nothing before it");
  assert.equal(errorCode(await rollBack({ id: vpId, name: "Vic Vp" }, { currentId: VERSION_ONE_ID })), "current_changed");
  await openDrafts();
});

test("rollback: the page offers it to the President and Vice President, and warns when a line of the menu it restores would ring nobody", async () => {
  await openDrafts();
  await linesAllRing();
  const id = await testedDraft(menuWith("For events R"));
  await send(id);
  assert.ok((await approveDraft(president(), approval(id, await versionRow(id), await currentId()))).ok);
  const page = await menuPageView(new Date(), { rollback: true });
  assert.ok(page.rollback && page.rollback.currentId === id && page.rollback.nobody === false);
  assert.equal((await menuPageView(new Date(), {})).rollback, null, "the settings account and everyone else are not offered it");
  await writeLine("duty", "officer", "en", null);
  assert.equal((await menuPageView(new Date(), { rollback: true })).rollback!.nobody, true, "a warning, not a refusal");
  const target = (await rollbackTarget(id))!;
  const back = await rollBack({ id: vpId, name: "Vic Vp" }, { currentId: id });
  assert.ok(back.ok, "allowed anyway");
  assert.equal((await menuPageView(new Date(), { rollback: true })).history.find((h) => h.id === id)?.status, "approved");
  const newest = (await menuPageView(new Date(), { rollback: true })).version!;
  assert.deepEqual([newest.origin, newest.by, newest.restored], ["rollback", "Vp " + tag, target.number]);
  await linesAllRing();
  await openDrafts();
});

test("before launch the Vice President approves and rejects, and the approval is marked; after a switch-on they are refused", async () => {
  await openDrafts();
  await linesAllRing();
  const vp = () => decider(vpId, "Vic Vp", ["VICE_PRESIDENT"]);
  const admin = () => decider(actor.id, "Menu Admin", ["VICE_PRESIDENT"], true);
  const before = await currentId();
  const id = await testedDraft(menuWith("For events before launch"));
  await send(id);
  const row = await versionRow(id);
  assert.equal((await menuReviewView(vp(), beforeLaunch)).decide, "ok");
  assert.equal(errorCode(await approveDraft(admin(), approval(id, row, before), new Date(), beforeLaunch)), "not_president", "the settings account, before launch too");
  await backgroundSettled();
  clearEmailOutbox();
  const r = await approveDraft(vp(), approval(id, row, before), new Date(), beforeLaunch);
  assert.ok(r.ok, JSON.stringify(r));
  await backgroundSettled();
  assert.equal((await versionRow(id)).approvedById, vpId);
  const [audit] = (await auditRows("PhoneMenuVersion")).filter((a) => a.action === "PHONE_MENU_APPROVED" && a.resourceId === id);
  assert.deepEqual(Object.keys(audit.changes as object).sort(), ["exception", "replacedId", "revision", "versionId"]);
  assert.equal((audit.changes as { exception: string }).exception, VP_PRE_LAUNCH);
  assert.ok(!JSON.stringify(audit.changes).includes("Vic Vp") && !String(audit.details).includes("Vic Vp"), "no names");
  assert.deepEqual(emailOutbox().map((m) => m.to).sort(), officersTo);
  for (const m of emailOutbox()) assert.ok(m.html.includes("Approved by the Vice President before launch.") && m.html.includes("Aprobado por la vicepresidencia antes del lanzamiento."), m.to);
  assert.deepEqual(Array.from(await approvedPreLaunch([id, before])), [id]);
  const page = await menuPageView();
  assert.deepEqual([page.version?.preLaunchVp, page.history.find((h) => h.id === id)?.preLaunchVp, page.history.find((h) => h.id === before)?.preLaunchVp], [true, true, false]);
  assert.equal((await menuReviewView(president(), beforeLaunch)).current?.preLaunchVp, true);

  // the President's approval before launch is an ordinary one
  const second = await testedDraft(menuWith("For events by the President"));
  await send(second);
  await backgroundSettled();
  clearEmailOutbox();
  assert.ok((await approveDraft(president(), approval(second, await versionRow(second), id), new Date(), beforeLaunch)).ok);
  await backgroundSettled();
  assert.ok(emailOutbox().length > 0 && !emailOutbox().some((m) => m.html.includes("before launch")));
  assert.equal((await approvedPreLaunch([second])).size, 0);

  const third = await testedDraft(menuWith("For events to turn down"));
  await send(third);
  assert.ok((await rejectDraft(vp(), { versionId: third, revision: (await versionRow(third)).revision }, new Date(), beforeLaunch)).ok, "and may reject");

  // a real switch-on entry, read by the services themselves
  const fourth = await testedDraft(menuWith("For events after launch"));
  await send(fourth);
  const waiting = await versionRow(fourth), ask = approval(fourth, waiting, second);
  const on = await prisma.auditLog.create({ data: { action: "PHONE_MENU_V2_ON", resourceType: "PhoneMenuV2", patientId: presidentId } });
  try {
    assert.equal(errorCode(await approveDraft(vp(), ask)), "not_president");
    assert.equal(errorCode(await rejectDraft(vp(), { versionId: fourth, revision: waiting.revision })), "not_president");
    const view = await menuReviewView(vp());
    assert.deepEqual([view.preLaunch, view.decide], [false, "not_president"]);
    assert.equal(errorCode(await approveDraft(admin(), ask)), "not_president");
    assert.equal(errorCode(await approveDraft(president(), ask)), "ok", "the President, unchanged");
  } finally {
    await prisma.auditLog.delete({ where: { id: on.id } });
  }
  await openDrafts();
});

test("the approval routes ask for their own permission first", () => {
  for (const file of ["approve/route.ts", "reject/route.ts"]) {
    const src = readFileSync(`src/app/api/admin/settings/phone-menu/${file}`, "utf8");
    const first = src.indexOf('await requireAnyPermission(["canApprovePhoneMenu", "canRollBackPhoneMenu"])'), then = src.indexOf("await refuseMenuDecision(admin)");
    assert.ok(first > 0 && first < then && then < src.indexOf("req.json()"), file);
    assert.ok(src.includes("if (refused) return refused;"), file);
    assert.match(src, /export async function POST/, file);
  }
  assert.match(readFileSync("src/lib/phone/menu/decider.ts", "utf8"), /if \(mayReview\(admin, !\(await menuLaunched\(\)\)\)\) return null;/);
  const want: Record<string, string> = {
    "rollback/route.ts": "canRollBackPhoneMenu",
    "submit/route.ts": "canManagePhoneRouting", "withdraw/route.ts": "canManagePhoneRouting",
  };
  for (const [file, permission] of Object.entries(want)) {
    const src = readFileSync(`src/app/api/admin/settings/phone-menu/${file}`, "utf8");
    const at = src.indexOf(`requirePermission("${permission}")`);
    assert.ok(at > 0 && at < src.indexOf("req.json()"), file);
    assert.match(src, /export async function POST/, file);
  }
  const review = readFileSync("src/app/admin/settings/phone/menu/review/page.tsx", "utf8");
  const guard = review.indexOf("!mayReview(admin, ");
  assert.ok(guard > 0 && guard < review.indexOf("menuReviewView(", guard));
  assert.equal(typeof submitRoute, "function");
});

// ───────────────────────── what the code can reach ─────────────────────────
const walk = (d: string): string[] => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
const code = (f: string) => readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/[^\n]*/g, "$1");

/** Every source file these files load, directly or not (type-only imports load nothing). */
function loads(entry: string[]): string[] {
  const seen = new Set<string>();
  const find = (from: string, spec: string) => {
    const base = spec.startsWith("@/") ? `src/${spec.slice(2)}` : spec.startsWith(".") ? normalize(join(dirname(from), spec)) : null;
    return base ? [`${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find((f) => existsSync(f)) ?? null : null;
  };
  const visit = (f: string) => {
    if (seen.has(f)) return;
    seen.add(f);
    for (const m of Array.from(code(f).matchAll(/(?:^|\n)\s*(import|export)\s+(?!type\b)[^;]*?from\s+["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g))) {
      const next_ = find(f, m[2] ?? m[3]);
      if (next_) visit(next_);
    }
  };
  entry.forEach(visit);
  return Array.from(seen);
}

test("the test routes load no module that dials, records, emails or reads families", () => {
  const routes = walk("src/app/api/twilio/voice/menu-test");
  assert.deepEqual(routes.map((f) => f.split("menu-test/")[1]).sort(), ["language/route.ts", "option/route.ts", "route.ts"]);
  const loaded = loads(routes);
  assert.ok(loaded.includes("src/lib/phone/menu/test-player.ts") && loaded.includes("src/lib/twilio/twiml.ts"), "the walk follows imports");
  const forbidden = /^src\/lib\/(email|dialer|identity|portal|rsvp|patients|households|invitations)\b|admin-notice|email-service|phone\/(ivr|voicemail|voicemail-board|service|test-number-service|caller)\.ts$|menu\/(notify|line-service|drafts|test-call)\.ts$/;
  assert.deepEqual(loaded.filter((f) => forbidden.test(f)), []);
  for (const f of loaded) assert.ok(!/\.(screenedDial|familyDial|record)\s*\(/.test(code(f)), `${f} calls a dial or record helper`);
  for (const f of routes) assert.match(readFileSync(f, "utf8"), /export const POST = twilioWebhook\(/, f);
  assert.match(code("src/lib/phone/menu/test-player.ts"), /new VoiceTwiml\(\{ mode: "capture", allowlist: \[\] \}\)/);
  assert.equal(code("src/lib/phone/menu/test-player.ts").match(/new VoiceTwiml/g)?.length, 1);
  assert.ok(!/\.twiml\(\)/.test(loaded.filter((f) => f.includes("menu")).map(code).join("")), "never the live reach");
});

test("every admin route of the menu asks for a permission first, and the settings ones for canManagePhoneRouting", () => {
  const files = walk("src/app/api/admin/settings/phone-menu").sort();
  assert.deepEqual(files.map((f) => f.split("phone-menu/")[1]), ["approve/route.ts", "backups/route.ts", "draft/route.ts", "duty/route.ts", "hours/route.ts", "reject/route.ts", "rollback/route.ts", "submit/route.ts", "test-number/route.ts", "test-number/verify/route.ts", "test/route.ts", "withdraw/route.ts"]);
  for (const f of files.filter((x) => !/\/(approve|reject|rollback)\//.test(x))) {
    const src = readFileSync(f, "utf8");
    const handlers = Array.from(src.matchAll(/export async function (GET|POST|PUT|PATCH|DELETE)/g));
    assert.ok(handlers.length > 0, f);
    for (const h of handlers) {
      const body = src.slice(h.index!), at = body.indexOf('requirePermission("canManagePhoneRouting")');
      assert.ok(at > 0 && at < 220, `${f} ${h[1]}`);
    }
  }
  const page = readFileSync("src/app/admin/settings/phone/menu/edit/page.tsx", "utf8");
  const guard = page.indexOf('!admin.can("canManagePhoneRouting")');
  assert.ok(guard > 0 && guard < page.indexOf("menuEditView(", guard));
});

test("the live phone line uses none of this; versions are written in four modules only; the test number is no destination", () => {
  const liveFiles = [
    ...walk("src/app/api/twilio").filter((f) => !f.includes("/menu-test")),
    "src/lib/phone/ivr.ts", "src/lib/phone/service.ts", "src/lib/phone/voicemail.ts", "src/lib/phone/store.ts", "src/lib/phone/definitions.ts", "src/lib/phone/system.ts", "src/lib/phone/answerer.ts",
  ];
  for (const f of liveFiles) assert.ok(!/phone\/menu|from "\.\/menu\//.test(readFileSync(f, "utf8")), f);
  const writers = walk("src").filter((f) => /phoneMenuVersion\.(create|update|upsert|delete)/.test(readFileSync(f, "utf8"))).sort();
  assert.deepEqual(writers, ["approval.ts", "drafts.ts", "test-call.ts", "test-webhooks.ts"].map((f) => `src/lib/phone/menu/${f}`));
  const users = walk("src").filter((f) => /readTestNumber|TEST_NUMBER_KEY/.test(code(f))).map((f) => f.replace("src/lib/phone/", "")).sort();
  assert.deepEqual(users, ["menu/lines.ts", "menu/test-call.ts", "menu/test-webhooks.ts", "menu/view.ts", "service.ts", "test-number-service.ts", "test-number.ts"]);
  assert.match(code("src/lib/phone/service.ts"), /\(await readTestNumber\(\)\)\?\.id === numberId\) return confirmTestNumber/);
});

test("no stored version or draft uses a reserved id ('spanish' marks today's Spanish voicemail, 'closed' the closed switch)", async () => {
  const { RESERVED_IDS } = await import("../src/lib/phone/menu/definition");
  assert.ok(RESERVED_IDS.includes("closed") && RESERVED_IDS.includes("spanish"));
  const rows = await prisma.phoneMenuVersion.findMany({ select: { number: true, definition: true } });
  for (const r of rows) {
    const ids = ((r.definition as { options?: { id?: string }[] })?.options ?? []).map((o) => o.id ?? "");
    for (const id of ids) assert.ok(!RESERVED_IDS.includes(id), `version ${r.number} uses ${id}`);
  }
});
