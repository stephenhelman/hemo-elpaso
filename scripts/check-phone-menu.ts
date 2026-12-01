/**
 * Phone menu versions. Run: npm run check:phone-menu
 * (db-guard refuses production; DEV database. Database writes are rolled back, or are throw-away rows that are removed;
 * the stored phone settings are put back. Nothing rings and nothing is sent.)
 *  - the validator: shape, limits, characters a voice can't read, both languages, reserved fields refused
 *  - version 1: exactly what the migration inserts, and today's screening words and officer line
 *  - the spoken script, the difference between two versions, and who may approve
 *  - who answers a line and when: stored outside versions, inherited from today's menu, never "any time" by accident
 *  - the database refuses a second open draft, a self-approval and an untested submit
 *  - the live phone line uses none of this, and nothing writes a version yet
 */
import "./_load-env";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { Prisma } from "@prisma/client";
import { prisma } from "../src/lib/db";
import { emptyRouting, parseRouting, type Routing } from "../src/lib/phone/definitions";
import { promptText } from "../src/lib/phone/prompts";
import { ROUTING_KEY } from "../src/lib/phone/store";
import { LIMITS, checkMenu, voicemailTag, type Issue, type MenuDefinition, type MenuOption } from "../src/lib/phone/menu/definition";
import { VERSION_ONE_ID, versionOne } from "../src/lib/phone/menu/version-one";
import { menuScript, openingScript } from "../src/lib/phone/menu/script";
import { diffMenus } from "../src/lib/phone/menu/diff";
import { mayDecide, type Decider, type VersionFacts } from "../src/lib/phone/menu/rules";
import { MENU_DUTY_KEY, MENU_HOURS_KEY, TEST_NUMBER_KEY, inheritedFrom, lineDestination, lineSettings, type LineSources } from "../src/lib/phone/menu/lines";
import { currentMenu } from "../src/lib/phone/menu/store";
import { menuPageView } from "../src/lib/phone/menu/view";

const MIGRATION = "prisma/migrations/20261207120100_phone_menu_versions/migration.sql";
const tag = `menu${Date.now()}`;
const KEYS = [ROUTING_KEY, MENU_DUTY_KEY, MENU_HOURS_KEY];
const patients: string[] = [];
let stored: { key: string; value: Prisma.JsonValue }[] = [];

before(async () => {
  stored = await prisma.appSetting.findMany({ where: { key: { in: KEYS } }, select: { key: true, value: true } });
});
after(async () => {
  await prisma.appSetting.deleteMany({ where: { key: { in: KEYS } } });
  for (const row of stored) await prisma.appSetting.create({ data: { key: row.key, value: row.value as Prisma.InputJsonValue } });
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
  for (const id of ["spanish", "Events", "1x", "", "a".repeat(25), 3]) has(changed((m) => { m.options[0].id = id; }), "options.0.id", "bad_id");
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
    ["en", promptText("welcome", "en")], ["es", promptText("welcome", "es")],
    ["en", promptText("emergency", "en")], ["es", promptText("emergency", "es")],
    ["en", "For English, press 1."], ["es", "Para español, oprima 2."],
  ]);
  const [, news, msg] = menuScript(threeKinds, "es");
  assert.deepEqual(news.outcome, { type: "message", says: [{ lang: "es", text: "Nos reunimos el sábado." }] });
  assert.deepEqual(msg.outcome, { type: "voicemail", says: [{ lang: "es", text: promptText("voicemail_greeting", "es") }] });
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

test("approval: the President only, never their own draft, never a President who is also Vice President", () => {
  const who = (roles: string[], o: Partial<Decider> = {}): Decider => ({ id: "p", isSettingsAdmin: false, boardRoles: roles.map((role) => ({ role, active: true })), ...o });
  const v: VersionFacts = { status: "submitted", createdById: "admin", editedById: "admin", submittedById: "admin" };
  assert.equal(mayDecide(who(["PRESIDENT"]), v), "ok");
  assert.equal(mayDecide(who(["PRESIDENT", "SECRETARY"]), v), "ok");
  for (const roles of [["VICE_PRESIDENT"], ["SECRETARY"], ["TREASURER"], []]) assert.equal(mayDecide(who(roles), v), "not_president", roles.join());
  assert.equal(mayDecide(who(["PRESIDENT"], { isSettingsAdmin: true }), v), "not_president");
  assert.equal(mayDecide(who([], { boardRoles: [{ role: "PRESIDENT", active: false }] }), v), "not_president");
  assert.equal(mayDecide(who(["PRESIDENT", "VICE_PRESIDENT"]), v), "stands_behind_admin");
  assert.equal(mayDecide(who([], { boardRoles: [{ role: "PRESIDENT", active: true }, { role: "VICE_PRESIDENT", active: false }] }), v), "ok", "a past role doesn't count");
  for (const field of ["createdById", "editedById", "submittedById"] as const) assert.equal(mayDecide(who(["PRESIDENT"]), { ...v, [field]: "p" }), "own_draft", field);
  for (const status of ["draft", "approved", "rejected", "discarded"]) assert.equal(mayDecide(who(["PRESIDENT"]), { ...v, status }), "not_submitted", status);
});

// ───────────────────────── lines: who answers, and when ─────────────────────────
const NOW = new Date("2026-11-30T19:00:00Z"); // Monday, noon in El Paso
const num = (id: string, ownerId: string, number: string, verified = true) => ({ id, ownerId, number, addedAt: NOW.toISOString(), verifiedAt: verified ? NOW.toISOString() : null, challenge: null });
const monday = { days: [1], start: "09:00", end: "17:00" }, tuesday = { days: [2], start: "09:00", end: "17:00" };
const today = (): Routing => ({
  numbers: [num("a", "ann", "+19155550181"), num("b", "bo", "+19155550182"), num("c", "cy", "+19155550183"), num("u", "ann", "+19155550184", false)],
  options: { events: { numberId: "a", hours: monday }, spanish: { numberId: "b", hours: tuesday }, officer: { numberId: "c", hours: null } },
});
const sources = (o: Partial<LineSources> = {}): LineSources => ({ routing: today(), duty: undefined, hours: undefined, ...o });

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
  assert.deepEqual(to("a", monday), { ring: true, number: "+19155550181" });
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

// ───────────────────────── what does not happen yet ─────────────────────────
const walk = (d: string): string[] => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));

test("the page checks permission before it reads anything", () => {
  const page = readFileSync("src/app/admin/settings/phone/menu/page.tsx", "utf8");
  const guard = page.indexOf('!admin.can("canManagePhoneRouting") && !admin.can("canSwapPhoneDuty")');
  assert.ok(guard > 0 && guard < page.indexOf("menuPageView()", guard));
});

test("the live phone line uses none of this, and nothing writes a version or a line setting yet", () => {
  const live = [...walk("src/app/api/twilio"), "src/lib/phone/ivr.ts", "src/lib/phone/service.ts", "src/lib/phone/voicemail.ts", "src/lib/phone/store.ts", "src/lib/phone/definitions.ts"];
  for (const f of live) assert.ok(!/phone\/menu|from "\.\/menu\//.test(readFileSync(f, "utf8")), f);
  for (const f of walk("src")) {
    const src = readFileSync(f, "utf8");
    assert.ok(!/phoneMenuVersion\.(create|update|upsert|delete)/.test(src), `${f} writes a menu version`);
    if (!f.endsWith("menu/lines.ts")) assert.ok(!src.includes(TEST_NUMBER_KEY) && !src.includes("TEST_NUMBER_KEY"), `${f} uses the reserved test number key`);
  }
});
