/**
 * Background sends are held until done, and every Settings → Board change reaches the officers.
 * Run: npm run check:background (db-guard refuses production)
 *  - inBackground returns at once, hands the task to Vercel's waitUntil, and logs failures by code only
 *  - role assigned / removed, send-as address, HOEP email, unlinked sign-in: one notice to each of the four officers
 *  - the onboarding audit entry is ids only and says what happened to the send (sent / skipped / failed)
 * Nothing is sent: capture mode, and where the sent/failed paths need allowlist mode, Resend is replaced here.
 */
import "./_load-env";
import "./_react-global";
import assert from "node:assert/strict";
import { test, before, after } from "node:test";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { prisma } from "../src/lib/db";
import { notifyOfficersOfAdminAction } from "../src/lib/admin-notice";
import { backgroundSettled, inBackground } from "../src/lib/background";
import { assignBoardRole } from "../src/lib/board/assign";
import { removeBoardRole } from "../src/lib/board/remove";
import { setSendAsAddress } from "../src/lib/board/send-as";
import { clearEmailOutbox, emailOutbox } from "../src/lib/email/send";
import { officerAddresses } from "../src/lib/email-routing/definitions";
import { setBoardOrgEmail, unlinkBoardOrgIdentity } from "../src/lib/identity/admin";
import { emailDomain } from "../src/lib/site";

const tag = `bg${Date.now()}`;
const startedAt = new Date();
const patients: string[] = [];
const resources: string[] = []; // board role and sign-in ids, for cleaning up the audit log
const TEMPLATE = "BOARD_ROLE_ASSIGNED" as const;
let templateWas: { enabled: boolean } | null = null;

const realFetch = globalThis.fetch;
const envWas = { EMAIL_MODE: process.env.EMAIL_MODE, EMAIL_DEV_ALLOWLIST: process.env.EMAIL_DEV_ALLOWLIST, RESEND_API_KEY: process.env.RESEND_API_KEY };
function restoreSending() {
  globalThis.fetch = realFetch;
  for (const [k, v] of Object.entries(envWas)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
}

before(async () => {
  templateWas = await prisma.emailTemplate.findUnique({ where: { type: TEMPLATE }, select: { enabled: true } });
  if (!templateWas) await prisma.emailTemplate.create({ data: { type: TEMPLATE, name: "Board role assigned", subject: "Your HOEP board role", variables: [] } });
  else if (!templateWas.enabled) await prisma.emailTemplate.update({ where: { type: TEMPLATE }, data: { enabled: true } });
});
after(async () => {
  restoreSending();
  await backgroundSettled();
  if (!templateWas) await prisma.emailTemplate.deleteMany({ where: { type: TEMPLATE } });
  else await prisma.emailTemplate.update({ where: { type: TEMPLATE }, data: { enabled: templateWas.enabled } });
  await prisma.userIdentity.deleteMany({ where: { auth0Sub: { contains: tag } } });
  await prisma.confidentialityPledge.deleteMany({ where: { OR: [{ patientId: { in: patients } }, { personName: { contains: tag } }] } });
  await prisma.auditLog.deleteMany({ where: { OR: [{ patientId: { in: patients } }, { resourceId: { in: [...patients, ...resources] } }] } });
  await prisma.emailLog.deleteMany({ where: { OR: [{ patientId: { in: patients } }, { templateType: "ADMIN_CHANGE_NOTICE", sentAt: { gte: startedAt } }] } });
  await prisma.patient.deleteMany({ where: { id: { in: patients } } });
  await prisma.$disconnect();
});

const org = (n: string) => `${tag}.${n}@${emailDomain()}`;
async function make(name: string, o: { role?: string; email?: string | null } = {}) {
  const p = await prisma.patient.create({
    data: { email: o.email === undefined ? `${tag}.${name}@example.org` : o.email, role: o.role ?? "patient", contactProfile: { create: { firstName: name, lastName: tag } } },
  });
  patients.push(p.id);
  return p;
}
const settingsAccount = async (name: string) => {
  const p = await make(name, { role: "admin" });
  return { id: p.id, email: p.email! };
};
async function boardRecord(name: string) {
  const p = await make(name, { role: "board", email: org(name) });
  const role = await prisma.boardRole.create({ data: { patientId: p.id, role: "SECRETARY", assignedBy: "test" } });
  resources.push(role.id);
  return { id: p.id, roleId: role.id };
}

const notices = (subject: string) => emailOutbox().filter((m) => m.kind === "ADMIN_CHANGE_NOTICE" && m.subject.startsWith(`${subject} / `));
/** One notice with this subject, a copy to each of the four officers, saying these things. */
async function assertNotice(subject: string, says: string[]) {
  await backgroundSettled();
  const officers = [...officerAddresses(emailDomain())].sort();
  assert.equal(new Set(officers).size, 4);
  const sent = notices(subject);
  assert.deepEqual(sent.map((m) => m.to).sort(), officers, subject);
  for (const s of says) assert.ok(sent[0].html.includes(s), `${subject}: ${s}`);
  return sent[0].html;
}
/** Ids and role codes only: no address and none of the names used here. */
const assertIdsOnly = (text: string) => assert.ok(!text.includes("@") && !text.includes(tag), text);
const auditRows = (resourceId: string, action: "USER_UPDATED" | "BOARD_ORG_EMAIL_CHANGED" | "IDENTITY_UNLINKED" | "BOARD_ROLE_ONBOARDING_SENT") =>
  prisma.auditLog.findMany({ where: { resourceId, action } });

// ───────────────────────── the wrapper ─────────────────────────
test("returns before the task finishes; backgroundSettled waits for it", async () => {
  let release!: () => void, done = false;
  const gate = new Promise<void>((r) => (release = r));
  inBackground("t-run", async () => { await gate; done = true; });
  assert.equal(done, false);
  release();
  await backgroundSettled();
  assert.equal(done, true);
});

test("a rejection or a throw is logged by task and error name only, and never rejects", async (t) => {
  const log = t.mock.method(console, "error", () => {});
  inBackground("t-reject", async () => { throw new TypeError("someone@example.org"); });
  inBackground("t-throw", () => { throw new Error("sync"); });
  await backgroundSettled();
  const seen = log.mock.calls.map((c) => JSON.stringify(c.arguments)).sort();
  assert.deepEqual(seen, [
    ["background task failed", { task: "t-reject", error: "TypeError" }],
    ["background task failed", { task: "t-throw", error: "Error" }],
  ].map((a) => JSON.stringify(a)));
});

test("with Vercel's request context, the task is handed to waitUntil", async () => {
  const key = Symbol.for("@vercel/request-context");
  const g = globalThis as unknown as Record<symbol, unknown>;
  const was = g[key], held: Promise<unknown>[] = [];
  g[key] = { get: () => ({ waitUntil: (p: Promise<unknown>) => held.push(p) }) };
  try {
    let done = false;
    inBackground("t-vercel", async () => { done = true; });
    assert.equal(held.length, 1);
    await held[0];
    assert.equal(done, true);
  } finally { g[key] = was; }
});

test("an officer notice that throws returns false and is logged by task and error name only", async (t) => {
  const log = t.mock.method(console, "error", () => {});
  assert.equal(await notifyOfficersOfAdminAction({ subjectEn: "x", subjectEs: "x" } as never), false);
  assert.deepEqual(log.mock.calls.map((c) => c.arguments), [["officer notice failed", { task: "admin-change-notice", error: "TypeError" }]]);
});

// ───────────────────────── Settings → Board ─────────────────────────
test("assigning and removing a role each put a notice to all four officers in the outbox", async () => {
  const actor = await settingsAccount("actor");
  const person = await make("person");
  clearEmailOutbox();
  const a = await assignBoardRole({ patientId: person.id, role: "YOUTH_COORDINATOR", admin: actor });
  assert.ok(a.ok);
  resources.push(a.boardRole.id);
  await assertNotice("Board role assigned", [a.boardRole.id, "YOUTH_COORDINATOR"]);

  assert.deepEqual(await removeBoardRole({ roleId: a.boardRole.id, admin: actor }), { ok: true, demoted: true });
  await assertNotice("Board role removed", [a.boardRole.id, "YOUTH_COORDINATOR"]);
  assert.deepEqual(await removeBoardRole({ roleId: `${tag}-none`, admin: actor }), { ok: false });
});

test("a changed send-as address is audited and told to the officers; the same value is neither", async () => {
  const actor = await settingsAccount("sendas-actor");
  const rec = await boardRecord("sendas");
  clearEmailOutbox();
  const saved = await setSendAsAddress({ roleId: rec.roleId, fromEmail: org("alias"), actorId: actor.id });
  assert.equal(saved?.fromEmail, org("alias"));
  assertIdsOnly(await assertNotice("Board send-as address changed", [actor.id, rec.roleId, "SECRETARY"]));
  const rows = await auditRows(rec.roleId, "USER_UPDATED");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].patientId, actor.id);
  assertIdsOnly(JSON.stringify(rows[0]));

  clearEmailOutbox();
  for (const fromEmail of [org("alias"), undefined]) assert.ok(await setSendAsAddress({ roleId: rec.roleId, fromEmail, actorId: actor.id }));
  await backgroundSettled();
  assert.equal(emailOutbox().length, 0, "nothing changed, nobody told");
  assert.equal((await auditRows(rec.roleId, "USER_UPDATED")).length, 1);

  assert.equal((await setSendAsAddress({ roleId: rec.roleId, fromEmail: "", actorId: actor.id }))?.fromEmail, null, "clearing it is a change");
  await assertNotice("Board send-as address changed", [rec.roleId]);
  assert.equal(await setSendAsAddress({ roleId: `${tag}-none`, fromEmail: org("alias"), actorId: actor.id }), null);
});

test("a changed HOEP email always tells the officers, and also says when phone eligibility was cleared", async () => {
  const actor = await settingsAccount("email-actor");
  const rec = await boardRecord("mail");
  clearEmailOutbox();
  assert.ok((await setBoardOrgEmail(rec.id, org("mail2"), actor)).ok);
  assertIdsOnly(await assertNotice("Board HOEP email changed", [actor.id, rec.id, "Active roles: SECRETARY.", "Cargos activos: SECRETARY."]));
  assert.equal(notices("Phone settings cleared").length, 0, "there was nothing to clear");

  await prisma.confidentialityPledge.create({ data: { patientId: rec.id, version: "check", language: "en", signedName: "Check", personName: `mail ${tag}` } });
  clearEmailOutbox();
  assert.ok((await setBoardOrgEmail(rec.id, org("mail3"), actor)).ok);
  await assertNotice("Board HOEP email changed", [rec.id]);
  await assertNotice("Phone settings cleared", []);
  for (const row of await auditRows(rec.id, "BOARD_ORG_EMAIL_CHANGED")) assertIdsOnly(JSON.stringify(row));

  clearEmailOutbox();
  assert.ok((await setBoardOrgEmail(rec.id, org("mail3").toUpperCase(), actor)).ok, "the same address");
  assert.equal((await setBoardOrgEmail(rec.id, "someone@example.org", actor)).ok, false);
  await backgroundSettled();
  assert.equal(emailOutbox().length, 0, "nothing changed, nobody told");
});

test("unlinking an org sign-in tells the officers; a refused unlink does not", async () => {
  const actor = await settingsAccount("unlink-actor");
  const rec = await boardRecord("unlink");
  const link = async (name: string, email: string) => {
    const i = await prisma.userIdentity.create({ data: { auth0Sub: `google-oauth2|${tag}${name}`, provider: "google-oauth2", email, emailVerified: true, patientId: rec.id, linkedVia: "auto" } });
    resources.push(i.id);
    return i;
  };
  const mine = await link("org", org("unlink")), other = await link("personal", `${tag}.unlink@example.org`);
  clearEmailOutbox();
  assert.equal((await unlinkBoardOrgIdentity(rec.id, other.id, actor)).ok, false);
  await backgroundSettled();
  assert.equal(emailOutbox().length, 0);

  assert.ok((await unlinkBoardOrgIdentity(rec.id, mine.id, actor)).ok);
  assertIdsOnly(await assertNotice("Board HOEP sign-in unlinked", [actor.id, rec.id, mine.id, "Active roles: SECRETARY."]));
  for (const row of await auditRows(mine.id, "IDENTITY_UNLINKED")) assertIdsOnly(JSON.stringify(row));
});

// ───────────────────────── the onboarding audit entry ─────────────────────────
/** Assign a role to a new record and read back what was written about the onboarding email. */
async function onboard(name: string, email?: string | null) {
  const actor = await settingsAccount(`${name}-actor`);
  const person = await make(name, { email });
  const a = await assignBoardRole({ patientId: person.id, role: "YOUTH_COORDINATOR", admin: actor });
  assert.ok(a.ok);
  resources.push(a.boardRole.id);
  await backgroundSettled();
  const rows = await auditRows(a.boardRole.id, "BOARD_ROLE_ONBOARDING_SENT");
  assert.equal(rows.length, 1);
  assert.ok(!JSON.stringify(rows[0]).includes("@"), JSON.stringify(rows[0]));
  assert.equal(rows[0].patientId, actor.id);
  const { status, reason } = rows[0].changes as { status: string; reason: string | null };
  const record = await prisma.boardOnboarding.findUniqueOrThrow({ where: { boardRoleId: a.boardRole.id } });
  return { status, reason, marked: record.emailSentAt !== null };
}

test("onboarding audit: captured, no address and a switched-off template are all 'skipped'", async () => {
  assert.deepEqual(await onboard("captured"), { status: "skipped", reason: "captured", marked: false });
  assert.deepEqual(await onboard("noemail", null), { status: "skipped", reason: "no_recipient", marked: false });
  await prisma.emailTemplate.update({ where: { type: TEMPLATE }, data: { enabled: false } });
  try {
    assert.deepEqual(await onboard("disabled"), { status: "skipped", reason: "template_disabled", marked: false });
  } finally {
    await prisma.emailTemplate.update({ where: { type: TEMPLATE }, data: { enabled: true } });
  }
});

test("onboarding audit: 'sent' only when Resend accepts it, 'failed' when it refuses", async (t) => {
  t.mock.method(console, "error", () => {});
  let answer = 200;
  const asked: string[] = [];
  globalThis.fetch = (async (url: unknown, init?: RequestInit) => {
    if (!String(url).includes("resend")) return realFetch(url as never, init);
    asked.push(String(JSON.parse(String(init?.body)).to));
    const body = answer === 200 ? { id: "re_check" } : { name: "validation_error", message: "refused", statusCode: answer };
    return new Response(JSON.stringify(body), { status: answer, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;
  process.env.RESEND_API_KEY = "re_check_not_a_key";
  process.env.EMAIL_MODE = "allowlist"; // only the two test addresses; the officers' copies stay captured
  process.env.EMAIL_DEV_ALLOWLIST = [`${tag}.accepted@example.org`, `${tag}.refused@example.org`].join(",");
  try {
    assert.deepEqual(await onboard("accepted"), { status: "sent", reason: null, marked: true });
    answer = 422;
    assert.deepEqual(await onboard("refused"), { status: "failed", reason: null, marked: false });
    assert.deepEqual(asked, [`${tag}.accepted@example.org`, `${tag}.refused@example.org`], "nothing else reached Resend");
  } finally {
    restoreSending();
  }
});

// ───────────────────────── source guards ─────────────────────────
test("no send is left on a bare void, and the invite message no longer mentions an allow-list", () => {
  for (const dir of ["src/lib", "src/app"]) {
    for (const f of readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((n) => /\.tsx?$/.test(n))) {
      assert.doesNotMatch(readFileSync(join(dir, f), "utf8"), /\bvoid\s+(notify|send|deliver|announce|placeCall)\w*\(/, join(dir, f));
    }
  }
  for (const f of ["src/app/admin/settings/board/BoardManagementClient.tsx", "src/translation/boardRoles.ts"]) {
    assert.doesNotMatch(readFileSync(f, "utf8"), /Auth0|allow-?list|lista de permitidos/i, f);
  }
});
