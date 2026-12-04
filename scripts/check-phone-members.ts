/**
 * Board members' own phone settings and the confidentiality pledge. Run: npm run check:phone-members
 * (db-guard refuses production; DEV database; the stored routing row is put back afterwards. Nothing rings and no email
 * is sent: TWILIO_MODE and EMAIL_MODE are forced to capture.)
 *  - who the line could ring: board role, current pledge, verified number, a language; and, at call time, the person's
 *    own switch and hours
 *  - each person changes only their own settings, and only to their own verified numbers; numbers leave masked
 *  - the pledge: typed name, current version, once; the text can't change under the same version; officers are told
 *  - a changed organization email clears eligibility, on every path that can change an email
 *  - a merge moves pledges and settings with the person
 *  - audit rows hold no name, email or number
 */
import "./_load-env";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { after, before, test } from "node:test";
import type { Prisma } from "@prisma/client";
import { prisma } from "../src/lib/db";
import { emailDomain } from "../src/lib/site";
import { PLEDGE_TEXT, PLEDGE_TEXT_VERSIONS, PLEDGE_VERSION } from "../src/content/legal/pledge";
import { clearEmailOutbox, emailOutbox } from "../src/lib/email/send";
import { assignBoardRole } from "../src/lib/board/assign";
import { backgroundSettled } from "../src/lib/background";
import { NO_SETTINGS, canRing, orgEmailChanged, ringGaps, ringNumber, setupGaps, type MemberFacts } from "../src/lib/phone/eligibility";
import { checkSettings, markPledgesLeft, memberFacts, myPhoneView, onOrgEmailChange, readSettings, saveMySettings } from "../src/lib/phone/members";
import { checkSignature, pledgeTextHash, signPledge } from "../src/lib/phone/pledge";
import { PLEDGE_RETENTION_YEARS } from "../src/lib/retention";
import { ROUTING_KEY, readRouting, removeNumbersOf } from "../src/lib/phone/store";
import { noticeLines, notifyNumbersRemoved } from "../src/lib/phone/notify";
import { numberToRing } from "../src/lib/phone/service";
import { menuChoice } from "../src/lib/phone/ivr";
import type { OptionKey } from "../src/lib/phone/definitions";
import { VoiceTwiml } from "../src/lib/twilio/twiml";
import { reachFrom } from "../src/lib/twilio/mode";
import { isLastActiveRole } from "../src/lib/board/last-role";
import { boardRoleText } from "../src/translation/boardRoles";
import { dutyNumberFor } from "../src/lib/dialer/actor";
import { setBoardOrgEmail } from "../src/lib/identity/admin";
import { mergePeople } from "../src/lib/identity/merge";
import { confirmEmailChange } from "../src/lib/portal/edit";
import { isBoardMember } from "../src/lib/permissions";
import { visibleAdminNavItems } from "../src/translation/adminSidebar";
import { myPhoneText } from "../src/translation/myPhone";
import { generateToken, hashToken } from "../src/lib/tokens";
import { holdsPhoneNumber } from "./_no-numbers";

process.env.TWILIO_PHONE_NUMBER = "+19155550100";

const tag = `phmb${Date.now()}`;
const startedAt = new Date();
const patients: string[] = [];
let routingBefore: Prisma.JsonValue | undefined;

before(async () => {
  routingBefore = (await prisma.appSetting.findUnique({ where: { key: ROUTING_KEY } }))?.value;
  await prisma.appSetting.deleteMany({ where: { key: ROUTING_KEY } });
});
after(async () => {
  await backgroundSettled(); // officer notices still on their way
  await prisma.appSetting.deleteMany({ where: { key: ROUTING_KEY } });
  if (routingBefore !== undefined) await prisma.appSetting.create({ data: { key: ROUTING_KEY, value: routingBefore as Prisma.InputJsonValue } });
  await prisma.auditLog.deleteMany({ where: { OR: [{ patientId: { in: patients } }, { resourceId: { in: patients } }, { resourceType: "ConfidentialityPledge", createdAt: { gte: startedAt } }] } });
  await prisma.emailLog.deleteMany({ where: { sentAt: { gte: startedAt }, templateType: "ADMIN_CHANGE_NOTICE" } });
  // pledges outlive their record, so they are removed by hand (one whose record is gone is found by the name)
  await prisma.confidentialityPledge.deleteMany({ where: { OR: [{ patientId: { in: patients } }, { personName: { contains: tag } }] } });
  await prisma.emailLog.deleteMany({ where: { patientId: { in: patients } } });
  await prisma.patient.deleteMany({ where: { id: { in: patients } } });
  await prisma.$disconnect();
});

const org = (n: string) => `${tag}.${n}@${emailDomain()}`;

async function person(name: string, o: { board?: boolean; email?: string | null; household?: boolean } = {}) {
  const board = o.board ?? true;
  const p = await prisma.patient.create({
    data: {
      email: o.email === undefined ? org(name) : o.email, role: board ? "board" : "patient", source: "web",
      registrationCompletedAt: o.household ? new Date() : null,
      contactProfile: { create: { firstName: name, lastName: tag, phone: o.household ? "+19155550177" : null } },
      ...(board ? { boardRoles: { create: [{ role: "SECRETARY" as const, assignedBy: "test" }] } } : {}),
      ...(o.household ? { consentRecords: { create: [{ type: "data_and_contact", granted: true, textVersion: "v3", method: "web" }] } } : {}),
    },
  });
  patients.push(p.id);
  return p.id;
}

let digit = 0;
/** Add a duty number straight to the stored routing (adding and verifying them is check:phone-routing's subject). */
async function giveNumber(ownerId: string, verifiedAt: string | null = new Date().toISOString()) {
  const routing = await readRouting();
  const n = { id: randomUUID(), ownerId, number: `+191555501${String(20 + digit++).padStart(2, "0")}`, addedAt: new Date().toISOString(), verifiedAt, challenge: null };
  routing.numbers.push(n);
  const value = routing as unknown as Prisma.InputJsonValue;
  await prisma.appSetting.upsert({ where: { key: ROUTING_KEY }, create: { key: ROUTING_KEY, value }, update: { value } });
  return n;
}
const ready = { speaksEn: true, speaksEs: false, available: true, hours: null, ringNumberId: null };
const signature = (name = "Ana Pérez") => ({ version: PLEDGE_VERSION, language: "es", name, agreed: true });
/** Officer notices captured about something: each notice is one message to each of the four officers. */
const noticesAbout = (re: RegExp) => {
  const sent = emailOutbox().filter((m) => re.test(m.subject));
  const to = sent.flatMap((m) => ([] as string[]).concat(m.to));
  if (sent.length) assert.equal(new Set(to).size, 4, "all four officers get it");
  return Math.round(to.length / 4);
};
async function assertAuditIsIdsOnly(ids: string[]) {
  const rows = await prisma.auditLog.findMany({ where: { OR: [{ patientId: { in: ids } }, { resourceId: { in: ids } }] }, select: { details: true, changes: true } });
  for (const r of rows) {
    const text = JSON.stringify(r);
    assert.ok(!text.includes(tag) && !/@/.test(text) && !holdsPhoneNumber(r), text);
  }
}

// ───────────────────────── who the line could ring ─────────────────────────
const facts: MemberFacts = { onBoard: true, pledged: true, hasNumber: true, speaksEn: true, speaksEs: false, available: true, hours: null };
const tuesdayNoon = new Date("2027-01-05T19:00:00Z"); // 12:00 in El Paso

test("set up: board role, current pledge, verified number and a language; the switch and hours count only at call time", () => {
  assert.deepEqual(setupGaps(facts), []);
  assert.deepEqual(setupGaps({ ...facts, onBoard: false, pledged: false, hasNumber: false, speaksEn: false }), ["not_board", "no_pledge", "no_number", "no_language"]);
  assert.deepEqual(setupGaps({ ...facts, available: false }), []);
  assert.deepEqual(ringGaps({ ...facts, available: false }, tuesdayNoon), ["switched_off"]);
  const mornings = { days: [2], start: "08:00", end: "11:00" };
  assert.deepEqual(ringGaps({ ...facts, hours: mornings }, tuesdayNoon), ["outside_hours"]);
  assert.deepEqual(ringGaps({ ...facts, hours: { ...mornings, end: "13:00" } }, tuesdayNoon), []);
});

test("a language is rung only for someone who listed it", () => {
  assert.equal(canRing(facts, "en", tuesdayNoon), true);
  assert.equal(canRing(facts, "es", tuesdayNoon), false);
  assert.equal(canRing({ ...facts, speaksEs: true }, "es", tuesdayNoon), true);
  assert.equal(canRing({ ...facts, pledged: false }, "en", tuesdayNoon), false);
});

test("nothing saved, or unreadable hours: the person is off", () => {
  assert.deepEqual(readSettings(null), NO_SETTINGS);
  const bad = readSettings({ speaksEn: true, speaksEs: true, available: true, hours: { days: [], start: "x", end: "y" }, ringNumberId: null });
  assert.deepEqual([bad.available, bad.hours], [false, null], "damaged hours never become 'any time' while switched on");
});

test("the number rung: the chosen one while verified and theirs, otherwise their newest verified, never HOEP's own", () => {
  const n = (id: string, ownerId: string, number: string, verifiedAt: string | null) => ({ id, ownerId, number, addedAt: "", verifiedAt, challenge: null });
  const routing = {
    options: {} as never,
    numbers: [n("old", "a", "+19155550141", "2027-01-01"), n("new", "a", "+19155550142", "2027-02-01"), n("raw", "a", "+19155550143", null), n("his", "b", "+19155550144", "2027-03-01"), n("hoep", "a", "+19155550100", "2027-04-01")],
  };
  const pick = (chosen: string | null) => ringNumber(routing, "a", chosen, "+19155550100")?.id;
  assert.equal(pick(null), "new");
  assert.equal(pick("old"), "old");
  for (const refused of ["raw", "his", "hoep", "gone"]) assert.equal(pick(refused), "new", refused);
  assert.equal(ringNumber(routing, "c", null, null), null);
});

test("an organization email 'changes' only if the record had one", () => {
  const d = "hemoelpaso.org";
  assert.equal(orgEmailChanged("a@hemoelpaso.org", "b@hemoelpaso.org", d), true);
  assert.equal(orgEmailChanged("a@hemoelpaso.org", "a@gmail.com", d), true);
  assert.equal(orgEmailChanged("a@hemoelpaso.org", null, d), true);
  assert.equal(orgEmailChanged("a@hemoelpaso.org", " A@HemoElPaso.org ", d), false, "case and spaces are not a change");
  for (const before of [null, "a@gmail.com", "a@evilhemoelpaso.org"]) assert.equal(orgEmailChanged(before, "a@hemoelpaso.org", d), false, String(before));
});

// ───────────────────────── who may open it ─────────────────────────
test("the page is for any active board role; never the admin account", () => {
  const role = { role: "SECRETARY" as const, active: true };
  assert.equal(isBoardMember({ isSettingsAdmin: false, boardRoles: [role] }), true);
  assert.equal(isBoardMember({ isSettingsAdmin: true, boardRoles: [role] }), false);
  assert.equal(isBoardMember({ isSettingsAdmin: false, boardRoles: [] }), false);
  assert.equal(isBoardMember(null), false);
  const shown = (member: boolean) => visibleAdminNavItems(() => false, member).some((i) => i.href === "/admin/my-phone");
  assert.deepEqual([shown(true), shown(false)], [true, false]);
  assert.equal(visibleAdminNavItems(() => true).some((i) => i.href === "/admin/my-phone"), false, "holding every permission is not a board role");
  for (const f of ["src/app/api/admin/my-phone/route.ts", "src/app/api/admin/my-phone/pledge/route.ts"]) {
    const src = readFileSync(f, "utf8");
    assert.ok(!/params|searchParams|body\??\.(patientId|userId|memberId|ownerId)/.test(src), `${f}: no id comes from the request`);
    for (const m of Array.from(src.matchAll(/export async function (GET|PUT|POST)\(/g))) assert.ok(src.slice(m.index!).indexOf("requireBoardMember()") < 200, `${f} ${m[1]}`);
  }
});

test("both languages have every line of the page and of the pledge", () => {
  const keys = (o: object): string[] => Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" && !Array.isArray(v) ? keys(v).map((x) => `${k}.${x}`) : [k]));
  assert.deepEqual(keys(myPhoneText.es).sort(), keys(myPhoneText.en).sort());
  assert.equal(PLEDGE_TEXT.es.promises.length, PLEDGE_TEXT.en.promises.length);
});

test("the pledge text can't change under the same version, and an older version's text is kept as it was read", () => {
  // changed the wording? add a NEW version (everyone signs again) and record its hash here; never edit one listed
  // version 1 gained the retention sentence, and version 2 its 7-year one, before anyone in production had signed it
  const known: Record<string, string> = { "1": "6eefbf453fa69f57", "2": "89623f479472410b" };
  assert.deepEqual(Object.keys(PLEDGE_TEXT_VERSIONS), Object.keys(known));
  for (const [version, want] of Object.entries(known)) {
    assert.equal(createHash("sha256").update(JSON.stringify(PLEDGE_TEXT_VERSIONS[version])).digest("hex").slice(0, 16), want, `version ${version}`);
  }
  assert.equal(PLEDGE_VERSION, "2");
  assert.equal(PLEDGE_TEXT, PLEDGE_TEXT_VERSIONS["2"]);
  assert.match(PLEDGE_TEXT.en.intro, /^I may answer or make calls for/);
  assert.match(PLEDGE_TEXT.en.promises[0], /from a call or a call list: who called or whom I called,/);
  assert.match(PLEDGE_TEXT.es.intro, /^Es posible que yo conteste o haga llamadas para/);
  assert.match(PLEDGE_TEXT.es.promises[0], /por una llamada o una lista de llamadas: quién llamó o a quién llamé,/);
  // no promise speaks only of people who called in: the ones that follow cover the people called, too
  assert.match(PLEDGE_TEXT.en.promises[1], /to help the person I spoke with\.$/);
  assert.match(PLEDGE_TEXT.en.promises[2], /anyone’s details from a call or a call list/);
  assert.match(PLEDGE_TEXT.en.promises[3], /^To take and make calls where/);
  assert.match(PLEDGE_TEXT.es.promises[1], /ayudar a la persona con quien hablé\.$/);
  assert.match(PLEDGE_TEXT.es.promises[2], /los datos de nadie que conozca por una llamada o una lista de llamadas\.$/);
  assert.match(PLEDGE_TEXT.es.promises[3], /^Atender y hacer las llamadas donde/);
});

test("the pledge says it is kept for 7 years after leaving the board, in both languages and on the page", () => {
  assert.equal(PLEDGE_TEXT.en.retention, "HOEP keeps this signed pledge for 7 years after you leave the board.");
  assert.equal(PLEDGE_TEXT.es.retention, "HOEP conserva este compromiso firmado durante 7 años después de que usted deje la junta.");
  assert.equal(PLEDGE_RETENTION_YEARS, 7, "what the pledge and the policy say");
  assert.ok(readFileSync("src/app/admin/my-phone/MyPhoneClient.tsx", "utf8").includes("{text.retention}"));
  const privacy = readFileSync("src/content/legal/privacy.ts", "utf8"), draft = readFileSync("docs/legal/POLICY_V3_DRAFT.md", "utf8");
  for (const [what, kept] of [
    ["Board members’ signed confidentiality pledges (name, HOEP email, pledge version and dates)", "Kept for 7 years after the member leaves the board, even if they ask us to delete their record"],
    ["Compromisos de confidencialidad firmados por miembros de la junta (nombre, correo de HOEP, versión del compromiso y fechas)", "Se conservan durante 7 años después de que la persona deje la junta, incluso si pide que eliminemos su registro"],
  ]) {
    assert.ok(privacy.includes(`["${what}", "${kept}"]`), what);
    assert.ok(draft.includes(`| ${what} | ${kept} |`), what);
  }
});

test("the retention migration's text hashes are the hashes of version 1's text", () => {
  // The migration is history and is never edited: it keeps version 1's hashes.
  const sql = readFileSync("prisma/migrations/20261205120000_pledge_retention/migration.sql", "utf8");
  assert.equal(/WHEN 'en' THEN '([0-9a-f]{64})'/.exec(sql)?.[1], pledgeTextHash("en", "1"));
  assert.equal(/ELSE '([0-9a-f]{64})' END/.exec(sql)?.[1], pledgeTextHash("es", "1"));
  assert.notEqual(pledgeTextHash("en"), pledgeTextHash("es"));
  assert.notEqual(pledgeTextHash("en"), pledgeTextHash("en", "1"));
});

test("every check script that makes pledges removes them afterwards: they outlive their record", () => {
  const makers = readdirSync("scripts").filter((f) => /^check-.*\.ts$/.test(f)).filter((f) => /confidentialityPledge\.create|signPledge\(|my-phone\/pledge"/.test(readFileSync(join("scripts", f), "utf8")));
  assert.ok(makers.length >= 7, makers.join());
  for (const f of makers) {
    const src = readFileSync(join("scripts", f), "utf8");
    const cleanup = src.slice(src.search(/^after\(/m));
    assert.match(cleanup.slice(0, cleanup.indexOf("\n});")), /confidentialityPledge\.deleteMany\([^\n]*personName: \{ contains: tag \}/, f);
  }
});

// ───────────────────────── own settings ─────────────────────────
test("settings must be complete: nothing is defaulted, and only an explicit null means any time", () => {
  assert.deepEqual(checkSettings(ready), { ok: true, settings: ready });
  const { hours: _hours, ...noHours } = ready;
  assert.deepEqual(checkSettings(noHours), { ok: false, error: "bad_hours" });
  assert.deepEqual(checkSettings({ ...ready, hours: { days: [1], start: "17:00", end: "09:00" } }), { ok: false, error: "bad_hours" });
  for (const bad of [null, {}, { ...ready, available: "yes" }, { ...ready, speaksEs: undefined }, { ...ready, ringNumberId: 7 }, { ...ready, ringNumberId: "" }]) {
    assert.deepEqual(checkSettings(bad), { ok: false, error: "bad_input" }, JSON.stringify(bad));
  }
});

test("a board member saves their own settings, only with their own verified numbers; audited without numbers", async () => {
  const me = await person("saver"), other = await person("other"), outsider = await person("outsider", { board: false });
  const mine = await giveNumber(me, "2027-01-01T00:00:00.000Z"), newer = await giveNumber(me, "2027-02-01T00:00:00.000Z");
  const raw = await giveNumber(me, null), theirs = await giveNumber(other);

  assert.deepEqual((await myPhoneView(me)).gaps, ["no_pledge", "no_language", "switched_off"]);
  assert.deepEqual(await saveMySettings(me, { ...ready, ringNumberId: theirs.id }), { ok: false, error: "unknown_number" });
  assert.deepEqual(await saveMySettings(me, { ...ready, ringNumberId: raw.id }), { ok: false, error: "not_verified" });
  assert.deepEqual(await saveMySettings(outsider, ready), { ok: false, error: "not_board" });
  assert.equal(await prisma.phoneMember.count({ where: { patientId: { in: [me, outsider] } } }), 0, "refusals write nothing");

  assert.equal(await dutyNumberFor(me), newer.number, "no choice yet: the newest verified");
  const hours = { days: [1, 2], start: "09:00", end: "17:00" };
  assert.deepEqual(await saveMySettings(me, { ...ready, hours, ringNumberId: mine.id }), { ok: true });
  assert.deepEqual((await memberFacts(me)).settings, { ...ready, hours, ringNumberId: mine.id });
  assert.equal(await dutyNumberFor(me), mine.number, "\"Ring my phone\" uses the chosen number");
  assert.equal(await prisma.phoneMember.count({ where: { patientId: other } }), 0);

  assert.deepEqual(await saveMySettings(me, { ...ready, hours, ringNumberId: mine.id }), { ok: true });
  assert.equal(await prisma.auditLog.count({ where: { action: "PHONE_MEMBER_CHANGED", resourceId: me } }), 1, "saving the same thing is not a change");
  assert.deepEqual(await saveMySettings(me, ready), { ok: true });
  assert.equal((await prisma.phoneMember.findUniqueOrThrow({ where: { patientId: me } })).hours, null);

  const view = await myPhoneView(me);
  assert.equal(view.numbers.length, 3, "only their own");
  assert.ok(!holdsPhoneNumber(view), "masked");
  await assertAuditIsIdsOnly([me]);
});

// ───────────────────────── the pledge ─────────────────────────
test("signing: agree, a typed name, the current version", () => {
  assert.deepEqual(checkSignature(signature("  Ana   Pérez ")), { ok: true, name: "Ana Pérez", language: "es" });
  const refused = (o: object) => { const r = checkSignature({ ...signature(), ...o }); return r.ok ? "ok" : r.error; };
  assert.equal(refused({ agreed: "true" }), "not_agreed");
  assert.equal(refused({ version: "0" }), "stale");
  assert.equal(refused({ language: "fr" }), "bad_input");
  for (const name of ["", "A", "1234", "x".repeat(101), 5]) assert.equal(refused({ name }), "bad_name", String(name));
});

test("signing stores version, language, name and date once; the officers are told; the audit holds no name", async () => {
  const me = await person("signer");
  clearEmailOutbox();
  const results = await Promise.all([signPledge(me, signature()), signPledge(me, signature())]);
  assert.deepEqual(results.map((r) => (r.ok ? "ok" : r.error)).sort(), ["already_signed", "ok"], "two at once: one signature");
  const rows = await prisma.confidentialityPledge.findMany({ where: { patientId: me } });
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0].version, rows[0].language, rows[0].signedName, rows[0].voidedAt], [PLEDGE_VERSION, "es", "Ana Pérez", null]);
  assert.equal((await myPhoneView(me)).pledge.signedAt, rows[0].signedAt.toISOString());
  assert.equal(noticesAbout(/pledge signed/i), 1);
  await assertAuditIsIdsOnly([me, rows[0].id]);

  // a signature of an older version no longer counts
  await prisma.confidentialityPledge.updateMany({ where: { patientId: me }, data: { version: "0" } });
  assert.equal((await memberFacts(me)).facts.pledged, false);

  const outsider = await person("nosign", { board: false });
  assert.deepEqual(await signPledge(outsider, signature()), { ok: false, error: "not_board" });
});

// ───────────────────────── kept after leaving ─────────────────────────
const pledgesOf = (personName: string) => prisma.confidentialityPledge.findMany({ where: { personName }, orderBy: { signedAt: "asc" } });

test("signing takes a snapshot: the record's name, its HOEP email and the hash of the text read", async () => {
  const me = await person("snap");
  assert.ok((await signPledge(me, signature("Typed Differently"))).ok);
  const [row] = await pledgesOf(`snap ${tag}`);
  assert.deepEqual(
    [row.patientId, row.personName, row.signedName, row.orgEmail, row.textHash, row.leftAt],
    [me, `snap ${tag}`, "Typed Differently", org("snap"), pledgeTextHash("es"), null],
  );
  const outside = await person("snapout", { email: `${tag}.snapout@example.org` });
  assert.ok((await signPledge(outside, { ...signature(), language: "en" })).ok);
  const [other] = await pledgesOf(`snapout ${tag}`);
  assert.deepEqual([other.orgEmail, other.textHash], [null, pledgeTextHash("en")], "a personal address is not kept");

  assert.ok((await setBoardOrgEmail(me, org("snap2"), { id: me })).ok);
  const [after] = await pledgesOf(`snap ${tag}`);
  assert.deepEqual([after.orgEmail, after.voidReason, after.leftAt], [org("snap"), "ORG_EMAIL_CHANGED", null], "voided as before; the address at signing stays");
});

test("left and returned: the first departure date is kept; returning clears it only on a pledge that still counts", async () => {
  const me = await person("leaver");
  assert.ok((await signPledge(me, signature())).ok);
  await prisma.confidentialityPledge.create({ data: { patientId: me, version: "0", language: "en", signedName: "Old", personName: `leaver ${tag}`, voidedAt: new Date(), voidReason: "ORG_EMAIL_CHANGED" } });
  const first = new Date("2026-01-02T00:00:00Z");
  await markPledgesLeft(prisma, me, first);
  await markPledgesLeft(prisma, me, new Date("2026-03-04T00:00:00Z"));
  assert.ok((await pledgesOf(`leaver ${tag}`)).every((p) => p.leftAt?.getTime() === first.getTime()));

  await prisma.boardRole.updateMany({ where: { patientId: me }, data: { active: false } });
  assert.ok((await assignBoardRole({ patientId: me, role: "SECRETARY", admin: { id: me, email: org("leaver") } })).ok);
  const rows = await pledgesOf(`leaver ${tag}`);
  assert.deepEqual(rows.map((p) => [p.version, p.leftAt?.toISOString() ?? null]).sort(), [["0", first.toISOString()], [PLEDGE_VERSION, null]]);
  assert.equal((await memberFacts(me)).facts.pledged, true);
});

test("deleting the record keeps the pledge and its snapshot; only the link is cleared", async () => {
  const me = await person("gone");
  assert.ok((await signPledge(me, signature())).ok);
  const [before] = await pledgesOf(`gone ${tag}`);
  await prisma.patient.delete({ where: { id: me } });
  const [after] = await pledgesOf(`gone ${tag}`);
  assert.deepEqual(after, { ...before, patientId: null });
});

// ───────────────────────── a changed organization email ─────────────────────────
async function setUp(id: string) {
  const n = await giveNumber(id);
  assert.deepEqual(await saveMySettings(id, ready), { ok: true });
  assert.ok((await signPledge(id, signature())).ok);
  return n;
}
async function assertCleared(id: string, numberId: string) {
  assert.equal(await prisma.phoneMember.count({ where: { patientId: id } }), 0, "settings removed");
  const pledges = await prisma.confidentialityPledge.findMany({ where: { patientId: id } });
  assert.ok(pledges.length > 0 && pledges.every((p) => p.voidedAt && p.voidReason === "ORG_EMAIL_CHANGED"), "pledges voided and kept");
  assert.equal((await readRouting()).numbers.find((n) => n.id === numberId)!.verifiedAt, null, "number must be verified again");
  assert.equal(await dutyNumberFor(id), null);
  assert.deepEqual((await memberFacts(id)).facts, { onBoard: true, pledged: false, hasNumber: false, speaksEn: false, speaksEs: false, available: false, hours: null });
}

test("admin@ changes a record's HOEP email: eligibility is cleared and the officers are told; a first or unchanged address clears nothing", async () => {
  const actor = { id: await person("actor") };
  const me = await person("mover"), bystander = await person("bystander");
  const mine = await setUp(me), theirs = await setUp(bystander);

  clearEmailOutbox();
  assert.ok((await setBoardOrgEmail(me, org("mover").toUpperCase(), actor)).ok);
  assert.equal((await memberFacts(me)).facts.pledged, true, "the same address");

  assert.ok((await setBoardOrgEmail(me, org("mover2"), actor)).ok);
  await assertCleared(me, mine.id);
  assert.equal(noticesAbout(/Phone settings cleared/), 1);
  assert.equal((await memberFacts(bystander)).facts.pledged, true, "nobody else");
  assert.ok((await readRouting()).numbers.find((n) => n.id === theirs.id)!.verifiedAt);
  assert.ok((await signPledge(me, signature())).ok, "they can sign again");

  const first = await person("first", { email: `${tag}.first@example.org` });
  await giveNumber(first);
  clearEmailOutbox();
  assert.ok((await setBoardOrgEmail(first, org("first"), actor)).ok);
  assert.ok(await dutyNumberFor(first), "getting a first HOEP address keeps the number");
  assert.equal(noticesAbout(/Phone settings cleared/), 0);
  await assertAuditIsIdsOnly([me, first]);
});

test("the family page's confirmed email change clears it too", async () => {
  const me = await person("portal", { household: true });
  const mine = await setUp(me);
  const token = generateToken();
  await prisma.emailChangeRequest.create({ data: { patientId: me, newEmail: `${tag}.portal@example.org`, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 3_600_000) } });
  clearEmailOutbox();
  assert.deepEqual(await confirmEmailChange(token, { householdId: me, actor: { kind: "primary" } }), { ok: true });
  await assertCleared(me, mine.id);
  assert.equal(noticesAbout(/Phone settings cleared/), 1);
});

test("every place in the app that changes a person's email asks about phone eligibility", () => {
  const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(p) ? [p] : []; });
  const writers = walk("src").filter((f) => {
    const src = readFileSync(f, "utf8");
    return Array.from(src.matchAll(/patient\.(update|updateMany|upsert)\(/g)).some((m) => /\bemail:/.test(src.slice(m.index!, src.indexOf(");", m.index!))));
  }).sort();
  assert.deepEqual(writers, ["src/app/api/admin/patients/[id]/route.ts", "src/lib/identity/admin.ts", "src/lib/identity/merge.ts", "src/lib/portal/edit.ts"]);
  for (const f of writers) assert.ok(readFileSync(f, "utf8").includes("onOrgEmailChange("), f);
});

test("onOrgEmailChange with nothing to clear writes nothing", async () => {
  const me = await person("empty");
  const cleared = await prisma.$transaction((tx) => onOrgEmailChange(tx, { patientId: me, before: org("empty"), after: null, actor: { type: "system", id: null } }));
  assert.equal(cleared, false);
  assert.equal(await prisma.auditLog.count({ where: { resourceId: me, action: "PHONE_ELIGIBILITY_CLEARED" } }), 0);
});

// ───────────────────────── merges ─────────────────────────
test("a merge moves pledges, settings and numbers with the person", async () => {
  const actor = await person("merger");
  const board = await person("onlyboard"), home = await person("home", { board: false, household: true, email: `${tag}.home@example.org` });
  const n = await setUp(board);
  const r = await mergePeople(board, home, actor);
  assert.ok(r.ok, JSON.stringify(r));
  assert.equal(r.keptId, home);
  const after = await memberFacts(home);
  assert.deepEqual([after.facts.pledged, after.facts.available, after.facts.hasNumber], [true, true, true]);
  assert.equal(await dutyNumberFor(home), n.number);
  assert.equal(await prisma.phoneMember.count({ where: { patientId: board } }), 0);
  assert.equal(await prisma.confidentialityPledge.count({ where: { patientId: board } }), 0);
});

test("a merge that replaces the survivor's own HOEP email clears eligibility", async () => {
  const actor = await person("merger2");
  const keep = await person("keeper", { household: true }), drop = await person("spare", { board: false, email: `${tag}.spare@example.org` });
  const n = await setUp(keep);
  clearEmailOutbox();
  const r = await mergePeople(keep, drop, actor, keep, { primaryEmail: "other" });
  assert.ok(r.ok, JSON.stringify(r));
  assert.equal(r.keptId, keep);
  await assertCleared(keep, n.id);
  assert.equal(noticesAbout(/Phone settings cleared/), 1);
});

// a pledge of someone who had left the board
const LEFT = new Date("2026-02-03T00:00:00Z");
const leftPledge = (patientId: string, o: { version?: string; voidedAt?: Date; voidReason?: string } = {}) =>
  prisma.confidentialityPledge.create({ data: { patientId, version: PLEDGE_VERSION, language: "en", signedName: "Left", personName: `pledger ${tag}`, leftAt: LEFT, ...o } });
const pledgeRow = (id: string) => prisma.confidentialityPledge.findUniqueOrThrow({ where: { id } });
const outside = (n: string) => `${tag}.${n}@example.org`;

test("a merge that brings a board role to someone who had left: the counting pledge is no longer 'left'; a voided one keeps its date", async () => {
  const actor = await person("merger3");
  const home = await person("returnhome", { board: false, household: true, email: outside("returnhome") });
  const counting = await leftPledge(home), voided = await leftPledge(home, { version: "0", voidedAt: new Date(), voidReason: "ORG_EMAIL_CHANGED" });
  const r = await mergePeople(await person("returnrole"), home, actor);
  assert.ok(r.ok && r.keptId === home, JSON.stringify(r));
  assert.equal((await pledgeRow(counting.id)).leftAt, null);
  assert.deepEqual((await pledgeRow(voided.id)).leftAt, LEFT);
  assert.equal((await memberFacts(home)).facts.pledged, true);
});

test("a merge that moves a 'left' pledge onto someone on the board clears it too", async () => {
  const actor = await person("merger4");
  const keep = await person("boardkeep", { household: true }), drop = await person("leftdrop", { board: false, email: outside("leftdrop") });
  const pledge = await leftPledge(drop);
  const r = await mergePeople(keep, drop, actor, keep);
  assert.ok(r.ok && r.keptId === keep, JSON.stringify(r));
  const after = await pledgeRow(pledge.id);
  assert.deepEqual([after.patientId, after.leftAt], [keep, null]);
});

test("a merge that leaves nobody on the board keeps the date", async () => {
  const actor = await person("merger5");
  const home = await person("quiethome", { board: false, household: true, email: outside("quiethome") });
  const drop = await person("quietdrop", { board: false, email: outside("quietdrop") });
  const pledge = await leftPledge(drop);
  const r = await mergePeople(home, drop, actor);
  assert.ok(r.ok && r.keptId === home, JSON.stringify(r));
  const after = await pledgeRow(pledge.id);
  assert.deepEqual([after.patientId, after.leftAt], [home, LEFT]);
});

test("a pledge voided by the same merge (the survivor's HOEP email is replaced) keeps its date", async () => {
  const actor = await person("merger6");
  const home = await person("rehomed", { board: false, household: true });
  const pledge = await leftPledge(home);
  const r = await mergePeople(await person("rehomedrole"), home, actor, home, { primaryEmail: "other" });
  assert.ok(r.ok && r.keptId === home, JSON.stringify(r));
  const after = await pledgeRow(pledge.id);
  assert.deepEqual([after.voidReason, after.leftAt], ["ORG_EMAIL_CHANGED", LEFT]);
});

// ───────────────────────── leaving: the duty numbers go ─────────────────────────
async function assignTo(options: Partial<Record<OptionKey, string>>) {
  const routing = await readRouting();
  for (const [key, numberId] of Object.entries(options)) routing.options[key as OptionKey].numberId = numberId;
  await prisma.appSetting.update({ where: { key: ROUTING_KEY }, data: { value: routing as unknown as Prisma.InputJsonValue } });
}
/** What the role removal route does for someone's last role. */
const leave = (id: string, actorId: string) =>
  prisma.$transaction(async (tx) => {
    await tx.boardRole.updateMany({ where: { patientId: id }, data: { active: false } });
    return removeNumbersOf(tx, id, actorId, "left_board");
  });
const removals = (actorId: string) => prisma.auditLog.findMany({ where: { patientId: actorId, action: "PHONE_NUMBER_REMOVED" } });

test("leaving the board: all their numbers go and their menu options go to voicemail; nobody else's change", async () => {
  const actor = await person("remover"), leaver = await person("departing"), stayer = await person("staying");
  const first = await giveNumber(leaver), second = await giveNumber(leaver, null), other = await giveNumber(stayer);
  await assignTo({ events: first.id, spanish: other.id, officer: first.id });
  assert.equal(await numberToRing("events"), first.number);
  const count = (await readRouting()).numbers.length;

  const removed = await leave(leaver, actor);
  const routing = await readRouting();
  assert.equal(routing.numbers.length, count - 2);
  assert.ok(!routing.numbers.some((n) => n.ownerId === leaver));
  assert.deepEqual([routing.options.events.numberId, routing.options.officer.numberId, routing.options.spanish.numberId], [null, null, other.id]);
  assert.equal(await numberToRing("events"), null);
  const call = await menuChoice(new VoiceTwiml(reachFrom({})), "1", 1, { numberFor: (o) => numberToRing(o), callerId: "+19155550100" });
  assert.match(call.toString(), /<Redirect method="POST">\/api\/twilio\/voice\/voicemail\?o=events<\/Redirect>/);

  const rows = await removals(actor);
  assert.deepEqual(rows.map((r) => r.resourceId).sort(), [first.id, second.id].sort(), "one audit row per number");
  assert.ok(rows.every((r) => (r.changes as { why: string }).why === "left_board"));
  await assertAuditIsIdsOnly([actor]);

  clearEmailOutbox();
  assert.equal(await notifyNumbersRemoved(removed, "Admin Check"), true);
  assert.equal(noticesAbout(/Phone settings changed/), 2, "one notice per number, as for a manual removal");
  const html = emailOutbox().map((m) => m.html).join("\n");
  for (const s of [
    `departing ${tag}`, "Admin Check removed the duty number", "Their last board role was removed.", "Now unassigned", "While the phone line is on, those calls go to voicemail.",
    "Se retiró su último cargo en la junta.", "Ahora sin asignar", "esas llamadas pasan a mensaje de voz.",
  ]) assert.ok(html.includes(s), s);
  assert.ok(!html.includes(first.number.slice(2)) && !html.includes(second.number.slice(2)), "numbers are masked");
});

test("deleting a record: its numbers go first, while the name can still be read", async () => {
  const actor = await person("deleter"), gone = await person("erased", { household: true });
  const n = await giveNumber(gone);
  await assignTo({ events: n.id });
  const removed = await prisma.$transaction(async (tx) => {
    const r = await removeNumbersOf(tx, gone, actor, "record_deleted");
    await tx.patient.delete({ where: { id: gone } });
    return r;
  });
  assert.ok(!(await readRouting()).numbers.some((x) => x.ownerId === gone));
  const line = noticeLines(removed.notices[0], "President Check", removed.people);
  assert.ok(line.en.includes(`erased ${tag}`) && line.en.includes("Their record was deleted. Now unassigned: 1 · Events (English)."), line.en);
  assert.ok(line.es.includes("Se eliminó su registro. Ahora sin asignar: 1 · Eventos (inglés)."), line.es);
});

test("no routing, or none of their numbers: nothing is written and nobody is told", async () => {
  const actor = await person("noop"), nobody = await person("numberless");
  const stored = () => prisma.appSetting.findUnique({ where: { key: ROUTING_KEY } });
  await prisma.appSetting.deleteMany({ where: { key: ROUTING_KEY } });
  assert.deepEqual(await leave(nobody, actor), { notices: [], people: [] });
  assert.equal(await stored(), null, "no row is made");
  await giveNumber(await person("bystander2"));
  const unchanged = await stored();
  assert.deepEqual(await leave(nobody, actor), { notices: [], people: [] });
  assert.deepEqual(await stored(), unchanged);
  clearEmailOutbox();
  assert.equal(await notifyNumbersRemoved({ notices: [], people: [] }, "Admin Check"), true);
  assert.equal(emailOutbox().length, 0);
  assert.equal((await removals(actor)).length, 0);
});

test("the removal is all or nothing with the change it belongs to", async () => {
  const actor = await person("rollback"), me = await person("unmoved");
  const n = await giveNumber(me);
  await assignTo({ officer: n.id });
  const before = await readRouting();
  await assert.rejects(prisma.$transaction(async (tx) => {
    assert.equal((await removeNumbersOf(tx, me, actor, "left_board")).notices.length, 1);
    throw new Error("the rest of the change failed");
  }), /the rest of the change failed/);
  assert.deepEqual(await readRouting(), before);
  assert.equal((await removals(actor)).length, 0);
});

test("the board page warns only before removing someone's last active role", () => {
  const r = (id: string, patientId: string, active = true) => ({ id, active, patient: { id: patientId } });
  const roles = [r("1", "a"), r("2", "a"), r("3", "b"), r("4", "b", false)];
  assert.deepEqual(["1", "2", "3", "unknown"].map((id) => isLastActiveRole(roles, id)), [false, false, true, false]);
  assert.equal(boardRoleText.en.lastRole, "This also removes their duty numbers. To change someone's role, add the new one first.");
  assert.equal(boardRoleText.es.lastRole, "Esto también elimina sus números de guardia. Para cambiar el cargo de una persona, agregue primero el nuevo.");
  assert.ok(readFileSync("src/app/admin/settings/board/BoardManagementClient.tsx", "utf8").includes('isLastActiveRole(boardRoles, roleId) ? ` ${boardRoleText[locale].lastRole}` : ""'));
});
