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
import { PLEDGE_TEXT, PLEDGE_VERSION } from "../src/content/legal/pledge";
import { clearEmailOutbox, emailOutbox } from "../src/lib/email/send";
import { assignBoardRole } from "../src/lib/board/assign";
import { NO_SETTINGS, canRing, orgEmailChanged, ringGaps, ringNumber, setupGaps, type MemberFacts } from "../src/lib/phone/eligibility";
import { checkSettings, markPledgesLeft, memberFacts, myPhoneView, onOrgEmailChange, readSettings, saveMySettings } from "../src/lib/phone/members";
import { checkSignature, pledgeTextHash, signPledge } from "../src/lib/phone/pledge";
import { ROUTING_KEY, readRouting } from "../src/lib/phone/store";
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

test("the pledge text can't change under the same version", () => {
  const hash = createHash("sha256").update(JSON.stringify(PLEDGE_TEXT)).digest("hex").slice(0, 16);
  // changed the wording? raise PLEDGE_VERSION (everyone signs again), then record the new pair here
  // version 1 gained the retention sentence before anyone in production had signed it
  const known: Record<string, string> = { "1": "6eefbf453fa69f57" };
  assert.equal(hash, known[PLEDGE_VERSION]);
});

test("the pledge says it is kept permanently, in both languages and on the page", () => {
  assert.equal(PLEDGE_TEXT.en.retention, "HOEP keeps this signed pledge permanently, including after you leave the board.");
  assert.match(PLEDGE_TEXT.es.retention, /de forma permanente/);
  assert.ok(readFileSync("src/app/admin/my-phone/MyPhoneClient.tsx", "utf8").includes("{text.retention}"));
  const privacy = readFileSync("src/content/legal/privacy.ts", "utf8"), draft = readFileSync("docs/legal/POLICY_V3_DRAFT.md", "utf8");
  for (const [what, kept] of [
    ["Board members’ signed confidentiality pledges (name, HOEP email, pledge version and dates)", "Kept permanently, including after the member leaves the board or asks us to delete their record"],
    ["Compromisos de confidencialidad firmados por miembros de la junta (nombre, correo de HOEP, versión del compromiso y fechas)", "Se conservan de forma permanente, incluso después de que la persona deje la junta o pida que eliminemos su registro"],
  ]) {
    assert.ok(privacy.includes(`["${what}", "${kept}"]`), what);
    assert.ok(draft.includes(`| ${what} | ${kept} |`), what);
  }
});

test("the retention migration's text hashes are the hashes of version 1's text", () => {
  // The migration is history and is never edited: from version 2 on it keeps version 1's hashes.
  if (PLEDGE_VERSION !== "1") return;
  const sql = readFileSync("prisma/migrations/20261205120000_pledge_retention/migration.sql", "utf8");
  assert.equal(/WHEN 'en' THEN '([0-9a-f]{64})'/.exec(sql)?.[1], pledgeTextHash("en"));
  assert.equal(/ELSE '([0-9a-f]{64})' END/.exec(sql)?.[1], pledgeTextHash("es"));
  assert.notEqual(pledgeTextHash("en"), pledgeTextHash("es"));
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

// ───────────────────────── kept permanently ─────────────────────────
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
