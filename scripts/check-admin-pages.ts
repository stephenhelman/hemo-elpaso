/**
 * Admin household pages in a PRODUCTION build. Run: npm run check:admin-pages   (builds first; db-guard refuses production)
 *
 * Why: in `next dev` a server component can call a function exported from a "use client" module and it works; in the
 * production build that export is only a client reference and the page throws "TypeError: (0 , x.y) is not a function".
 * This starts `next start`, signs in as throw-away board people (a forged session cookie, made with the SAME encryption
 * the Auth0 SDK uses and the real AUTH0_SECRET), and fetches the real pages:
 *   - /admin/patients/[id], /admin/patients/new and /admin/review/[id] answer 200 with the page, not an error
 *   - the review page's data route works
 *   - President sees the household's diagnoses (own and members') on the patient page
 *   - a reviewer (Secretary) is turned away from the patient page and its data route carries no diagnoses
 *   - Settings > Phone: admin@ manages, the President swaps, the Secretary gets neither; numbers are masked
 *   - the phone webhook answers a signed request and refuses others (TWILIO_MODE=capture, throw-away credentials)
 *   - Voicemail: the President sees masked numbers and can ask for one in full (audited); nobody else gets the page,
 *     the audio or a number, or can delete
 *   - My phone: any board member sees and saves their own settings and signs the pledge; admin@ gets neither the page
 *     nor the data; changing a record's HOEP email clears that eligibility
 *   - pending photos: the admin is given no public address; the image route redirects to a presigned one
 *   - flyer error reports: signed-in event editors only, small, rate limited, codes only in the log
 *   - without storage settings only the storage routes fail (503); pages still work
 *   - the household record shows the President "Call this family" while the dialer is on, and not while it is off
 *   - targeted events: the President's requests page splits matching from not matching; nobody without canTargetEvents
 *     sees an online RSVP of a condition-targeted event (dashboard, events list, stats, attendance, and their exports,
 *     which are built from the same page data) or opens the requests page or the offer route
 *   - editing vs targeting: the Secretary creates (always a draft) and edits events but cannot publish, unpublish or
 *     cancel, never receives or changes targeting and never triggers matching; President and Vice President publish and
 *     matching runs; the events API lists no targeting; the delete rules
 *   Storage settings here point nowhere (presigning is offline): this check never reaches a bucket.
 *   - a static scan: no server module calls or reads a value imported from a "use client" module (components as JSX only)
 */
import "./_load-env";
import assert from "node:assert/strict";
import { test, before, after } from "node:test";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync, rmSync } from "node:fs";
import { createHmac, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { join } from "node:path";
import { menuLaunched } from "../src/lib/phone/menu/launch";
import { prisma } from "../src/lib/db";
import { ROUTING_KEY, readRouting } from "../src/lib/phone/store";
import { encryptCaller } from "../src/lib/phone/caller";
import { restorePhoneSystem, savePhoneSystem, setPhoneSystem } from "./_phone-flag";
import { PLEDGE_VERSION } from "../src/content/legal/pledge";
import { TEST_NUMBER_KEY } from "../src/lib/phone/menu/lines";
import { VERSION_ONE_ID, versionOne } from "../src/lib/phone/menu/version-one";
import { CLIENT_REPORT_LIMIT } from "../src/lib/flyers/client-report";
import { RATE_LIMIT_PREFIX } from "../src/lib/rate-limit";
import { readR2Config } from "../src/lib/r2-config";
import { restoreFlag, saveFlag, setFlag } from "./_phone-flag";
import { assertIdsOnly } from "../src/lib/audit";
import { DIAGNOSIS_VALUES } from "../src/lib/patients/diagnoses";

const require_ = createRequire(join(process.cwd(), "package.json"));
// jose is the Auth0 SDK's own dependency (the session cookie is a JWE made with it)
const { EncryptJWT } = createRequire(join(process.cwd(), "node_modules/@auth0/nextjs-auth0/package.json"))("jose") as { EncryptJWT: new (p: Record<string, unknown>) => { setProtectedHeader(h: Record<string, unknown>): { encrypt(k: Uint8Array): Promise<string> } } };
const { encryption } = require_(join(process.cwd(), "node_modules/@auth0/nextjs-auth0/dist/auth0-session/utils/hkdf.js")) as { encryption: (secret: string) => Promise<Uint8Array> };

const PORT = 3917;
const BASE = `http://localhost:${PORT}`;
const tag = `adm${Date.now()}`;
const domain = process.env.NEXT_PUBLIC_EMAIL_DOMAIN || "hemoelpaso.org";
const patients: string[] = [];
const events: string[] = [];
const subs: string[] = [];
let server: ChildProcess | null = null;
let serverLog = "";
let houseId = "";
let legacyId = ""; // a household with a legacy one-line address: the page calls emptyAddress() only for these (and for no address)

async function cookieFor(sub: string, email: string) {
  const key = await encryption(process.env.AUTH0_SECRET!);
  const now = Math.floor(Date.now() / 1000);
  const jwe = await new EncryptJWT({ user: { sub, email, email_verified: true, name: "Check" } })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM", iat: now, uat: now, exp: now + 3600 })
    .encrypt(key);
  return `appSession=${jwe}`;
}
const get = (path: string, cookie: string) => fetch(`${BASE}${path}`, { headers: { cookie }, redirect: "manual" });

async function boardPerson(role: "PRESIDENT" | "VICE_PRESIDENT" | "SECRETARY" | "BOARD_MEMBER_AT_LARGE" | "EVENTS_COORDINATOR", suffix = "") {
  // one record per email and sign-in: a second person with the same role needs a suffix, or lookups find either one
  const email = `${tag}.${role.toLowerCase()}${suffix}@${domain}`;
  const p = await prisma.patient.create({
    data: {
      email, role: "board", reviewStatus: "approved", familySize: 1,
      contactProfile: { create: { firstName: role, lastName: tag } },
      boardRoles: { create: [{ role, assignedBy: "test" }] },
    },
  });
  patients.push(p.id);
  const sub = `google-oauth2|${tag}${role}${suffix}`;
  subs.push(sub);
  return cookieFor(sub, email);
}

let president = "", secretary = "", vicePresident = "";
const PHONE_ENV = {
  TWILIO_MODE: "capture", TWILIO_ACCOUNT_SID: `AC${"6".repeat(32)}`, TWILIO_AUTH_TOKEN: "admin-pages-token", TWILIO_PHONE_NUMBER: "+19155550100",
  TWILIO_WEBHOOK_BASE_URL: "https://phone.check.example", PHONE_DATA_KEY: "ab".repeat(32),
};
let routingBefore: unknown;
/** Settings that lead nowhere: enough to presign an address, never a real bucket. */
const STORAGE_ENV = {
  R2_ACCOUNT_ID: "checksonly", R2_ACCESS_KEY_ID: "check-key", R2_SECRET_ACCESS_KEY: "check-secret",
  R2_BUCKET_NAME: "checks-no-bucket", R2_PUBLIC_URL: "https://files.check.example",
};

before(async () => {
  assert.ok(existsSync(".next/BUILD_ID"), "no production build: run `npm run build` (npm run check:admin-pages does it)");
  const h = await prisma.patient.create({
    data: {
      email: `${tag}.family@example.org`, role: "patient", source: "web", reviewStatus: "pending_review", familySize: 2,
      primaryDiagnoses: ["hemophilia_b"], statedDiagnoses: ["hemophilia_b", "von_willebrand"],
      contactProfile: { create: { firstName: `Fam${tag}`, lastName: "Household", phone: "+19155550199", addressLine1: "1 Main St", city: "El Paso", state: "TX", zipCode: "79901" } },
      consentRecords: { create: [{ type: "data_and_contact", granted: true, textVersion: "v3", method: "web" }] },
      householdMembers: { create: [{ firstName: "Kid", lastName: "Household", relationship: "child", ageGroup: "6_12", statedDiagnoses: ["von_willebrand"] }] },
    },
  });
  houseId = h.id;
  patients.push(h.id);
  const l = await prisma.patient.create({
    data: {
      email: `${tag}.legacy@example.org`, role: "patient", source: "web", reviewStatus: "approved", familySize: 1,
      contactProfile: { create: { firstName: `Leg${tag}`, lastName: "Household", phone: "+19155550198", addressLine1: "PO Box 12, El Paso TX 79901" } },
      consentRecords: { create: [{ type: "data_and_contact", granted: true, textVersion: "v3", method: "web" }] },
    },
  });
  legacyId = l.id;
  patients.push(l.id);
  president = await boardPerson("PRESIDENT");
  secretary = await boardPerson("SECRETARY");
  vicePresident = await boardPerson("VICE_PRESIDENT");

  // a permission grid cached by an earlier run must not answer for this one
  rmSync(".next/cache/fetch-cache", { recursive: true, force: true });
  server = spawn("npx", ["next", "start", "-p", String(PORT)], { env: { ...process.env, ...PHONE_ENV, ...STORAGE_ENV, AUTH0_BASE_URL: BASE, PORT: String(PORT) }, stdio: ["ignore", "pipe", "pipe"] });
  server.stdout!.on("data", (d) => (serverLog += d));
  server.stderr!.on("data", (d) => (serverLog += d));
  const until = Date.now() + 60_000;
  for (;;) {
    try { if ((await fetch(`${BASE}/`, { redirect: "manual" })).status < 500) break; } catch { /* not up yet */ }
    if (Date.now() > until) throw new Error(`next start did not come up:\n${serverLog}`);
    await new Promise((r) => setTimeout(r, 500));
  }
});

after(async () => {
  server?.kill("SIGTERM");
  await prisma.userIdentity.deleteMany({ where: { auth0Sub: { in: subs } } });
  await prisma.auditLog.deleteMany({ where: { OR: [{ patientId: { in: patients } }, { resourceId: { in: patients } }] } });
  // pledges outlive their record, so they are removed by hand (one whose record is gone is found by the name)
  await prisma.confidentialityPledge.deleteMany({ where: { OR: [{ patientId: { in: patients } }, { personName: { contains: tag } }] } });
  await prisma.emailLog.deleteMany({ where: { patientId: { in: patients } } });
  await prisma.event.deleteMany({ where: { id: { in: events } } });
  await prisma.patient.deleteMany({ where: { id: { in: patients } } });
  await prisma.$disconnect();
});

const notBroken = (html: string, where: string) => {
  assert.ok(!/Application error|Internal Server Error|is not a function/i.test(html), `${where}: error page`);
  assert.ok(!/TypeError/.test(serverLog), `${where}: the server logged a TypeError:\n${serverLog.slice(-1500)}`);
};

test("production build: /admin/patients/[id] renders for President, with the household's diagnoses", async () => {
  const res = await get(`/admin/patients/${houseId}`, president);
  const html = await res.text();
  assert.equal(res.status, 200, `status ${res.status}\n${serverLog.slice(-1500)}`);
  notBroken(html, "patients/[id]");
  assert.ok(html.includes(`Fam${tag}`), "the household's name is on the page");
  // PHI is passed to the client form / panel only for people who hold canViewPHI (President and VP do)
  // the page hands the PHI to its client components as props, which appear in the page payload (JSON, quotes escaped)
  const flat = html.replace(/\\"/g, '"');
  assert.ok(flat.includes('"diagnoses":["hemophilia_b"]'), "President sees the primary's own diagnoses");
  assert.ok(flat.includes('"diagnoses":["von_willebrand"]'), "President sees the minor member's diagnoses");
});

test("production build: /admin/patients/[id] renders for a household with a legacy one-line address and for one with no address", async () => {
  const none = await prisma.patient.create({
    data: {
      email: `${tag}.noaddr@example.org`, role: "patient", source: "web", reviewStatus: "approved", familySize: 1,
      contactProfile: { create: { firstName: `Non${tag}`, lastName: "Household", phone: "+19155550197" } },
      consentRecords: { create: [{ type: "data_and_contact", granted: true, textVersion: "v3", method: "web" }] },
    },
  });
  patients.push(none.id);
  for (const [id, name] of [[legacyId, `Leg${tag}`], [none.id, `Non${tag}`]]) {
    const res = await get(`/admin/patients/${id}`, president);
    const html = await res.text();
    assert.equal(res.status, 200, `status ${res.status}\n${serverLog.slice(-1500)}`);
    notBroken(html, "patients/[id] (no structured address)");
    assert.ok(html.includes(name));
  }
});

test("production build: the patients list and an event's invitations page log a view that shows diagnoses", async () => {
  const event = await prisma.event.create({ data: { slug: `${tag}-dxview`, titleEn: "View log", titleEs: "Registro", eventDate: new Date(Date.now() + 7 * 86400_000), location: "x", status: "draft" } });
  events.push(event.id);
  await prisma.invitation.create({ data: { eventId: event.id, patientId: houseId, tokenHash: `${tag}-dxview` } });
  const me = (await prisma.patient.findFirstOrThrow({ where: { email: `${tag}.president@${domain}` } })).id;
  const views = (resourceType: string) => prisma.auditLog.findMany({ where: { patientId: me, action: "PATIENT_VIEWED", resourceType }, orderBy: { createdAt: "desc" } });
  const before = (await views("PatientList")).length;

  assert.equal((await get("/admin/patients", president)).status, 200);
  const list = await views("PatientList");
  assert.equal(list.length, before + 1);
  assert.deepEqual((list[0].changes as { fields: string[] }).fields, ["statedDiagnoses"]);

  assert.equal((await get(`/admin/events/${event.id}/invitations`, president)).status, 200);
  const invited = (await views("Event")).filter((a) => a.resourceId === event.id);
  assert.equal(invited.length, 1);
  assert.deepEqual(invited[0].changes, { eventId: event.id, fields: ["statedDiagnoses"], count: 1 });

  for (const row of [list[0], invited[0]]) assert.ok(!/hemophilia|von_willebrand/i.test(`${row.details} ${JSON.stringify(row.changes)}`), "no diagnosis in the log");
  await prisma.auditLog.deleteMany({ where: { id: { in: [list[0].id, invited[0].id] } } });
});

test("audit rows refuse diagnosis values, and still take the ordinary word and code \"other\"", () => {
  for (const value of DIAGNOSIS_VALUES.filter((v) => v !== "other")) {
    assert.throws(() => assertIdsOnly({ details: `Set to ${value}` }), /diagnosis/, value);
    assert.throws(() => assertIdsOnly({ changes: { values: [value.toUpperCase()] } }), /diagnosis/, value);
    assert.throws(() => assertIdsOnly({ changes: { counts: { [value]: 1 } } }), /diagnosis/, value);
  }
  assert.throws(() => assertIdsOnly({ changes: { diagnoses: ["other"] } }), /diagnosis/);
  assert.doesNotThrow(() => assertIdsOnly({ details: "Pair marked not a duplicate of the other record", changes: { reason: "other", relationship: "other", fields: ["diagnoses", "statedDiagnoses"] } }));
});

test("production build: /admin/patients/new renders (it used the same client-module helper)", async () => {
  const res = await get("/admin/patients/new", president);
  const html = await res.text();
  assert.equal(res.status, 200, `status ${res.status}\n${serverLog.slice(-1500)}`);
  notBroken(html, "patients/new");
});

test("production build: the door screen and check-in render for President; a reviewer gets neither the page nor its routes", async () => {
  const event = await prisma.event.create({ data: { slug: `${tag}-door`, titleEn: `Door ${tag}`, titleEs: "Puerta", eventDate: new Date(Date.now() + 864e5), location: "X", status: "published" } });
  events.push(event.id);
  const rsvp = await prisma.rsvp.create({ data: { eventId: event.id, patientId: houseId, attendeeCount: 1, attendees: { create: [{ isPrimary: true }] } } });
  const door = `/admin/patients/new?event=${event.id}&from=checkin`;
  const res = await get(door, president);
  const html = await res.text();
  assert.equal(res.status, 200, `status ${res.status}\n${serverLog.slice(-1500)}`);
  notBroken(html, "door");
  assert.ok(html.includes("Search by name or phone first"), "the door screen opens on search");
  const checkin = await get(`/admin/checkin?event=${event.id}&tab=guests&family=${rsvp.id}`, president);
  assert.equal(checkin.status, 200);
  notBroken(await checkin.text(), "checkin");
  const guests = await (await get(`/api/admin/checkin/guests?eventId=${event.id}&pin=${rsvp.id}`, president)).json();
  assert.equal(guests.guests[0].rsvpId, rsvp.id, "the saved family is pinned first");
  const post = (cookie: string) => fetch(`${BASE}/api/admin/door/search`, { method: "POST", headers: { cookie, "content-type": "application/json" }, body: JSON.stringify({ eventId: event.id, q: `Fam${tag}` }) });
  const found = await post(president);
  assert.equal(found.status, 200);
  assert.ok(!/diagnos|hemophilia|willebrand/i.test(await found.text()), "search carries no health information");
  assert.equal((await post(secretary)).status, 403);
  assert.ok(!(await (await get(door, secretary)).text()).includes("Search by name or phone first"));
});

test("production build: /admin/review/[id] renders and its data route answers, without diagnoses", async () => {
  const res = await get(`/admin/review/${houseId}`, president);
  const html = await res.text();
  assert.equal(res.status, 200, `status ${res.status}\n${serverLog.slice(-1500)}`);
  notBroken(html, "review/[id]");
  const api = await get(`/api/admin/review/${houseId}`, president);
  assert.equal(api.status, 200);
  const body = JSON.stringify(await api.json());
  assert.ok(body.includes(`Fam${tag}`));
  assert.ok(!/hemophilia|von_willebrand/.test(body), "the review data carries no diagnoses");
});

test("production build: a reviewer (Secretary) reaches the review page but not the patient page, and sees no diagnoses", async () => {
  const review = await get(`/admin/review/${houseId}`, secretary);
  assert.equal(review.status, 200);
  const api = await get(`/api/admin/review/${houseId}`, secretary);
  assert.equal(api.status, 200);
  assert.ok(!/hemophilia|von_willebrand/.test(JSON.stringify(await api.json())));
  const patient = await get(`/admin/patients/${houseId}`, secretary);
  assert.ok(patient.status >= 300 && patient.status < 400, `redirected away, got ${patient.status}`);
  assert.ok(!(await patient.text()).includes("hemophilia_b"));
});

// ── targeted events ──
test("production build: a targeted event's online families are seen by the President only; the requests page splits matches", async () => {
  const member = await boardPerson("BOARD_MEMBER_AT_LARGE", ".targeted");
  const event = await prisma.event.create({
    data: {
      slug: `${tag}-target`, titleEn: `Target ${tag}`, titleEs: `Target ${tag}`, eventDate: new Date(Date.now() + 9 * 864e5), location: "Hall", createdBy: "check", status: "published",
      targeting: { create: { targetConditions: ["hemophilia_a"], targetAgeGroups: [], targetInterests: [] } },
    },
  });
  events.push(event.id);
  const family = async (name: string, diagnoses: string[]) => {
    const p = await prisma.patient.create({
      data: { email: `${tag}.${name.toLowerCase()}@example.org`, role: "patient", source: "web", reviewStatus: "approved", familySize: 1, primaryDiagnoses: diagnoses, contactProfile: { create: { firstName: `${name}${tag}`, lastName: "Household" } } },
    });
    patients.push(p.id);
    return p;
  };
  const attending = await family("Here", ["hemophilia_a"]), online = await family("Online", []);
  const waitingMatch = await family("AskMatch", ["hemophilia_a"]), waitingOther = await family("AskOther", []);
  for (const [p, attendanceType] of [[attending, "in_person"], [online, "virtual"]] as const) {
    await prisma.rsvp.create({ data: { eventId: event.id, patientId: p.id, status: "confirmed", attendeeCount: 1, attendanceType, source: "request" } });
    await prisma.checkIn.create({ data: { eventId: event.id, patientId: p.id, attendeeRole: "patient", sessionToken: randomUUID(), sessionExpiresAt: new Date(Date.now() + 864e5) } });
  }
  for (const p of [waitingMatch, waitingOther]) await prisma.rsvpRequest.create({ data: { eventId: event.id, patientId: p.id, source: "modal", status: "pending", selPrimary: true, selMemberIds: [], selGuests: 0, partySize: 1 } });

  const page = async (path: string, cookie: string) => {
    const res = await get(path, cookie);
    const html = await res.text();
    assert.equal(res.status, 200, `${path}: status ${res.status}\n${serverLog.slice(-1500)}`);
    notBroken(html, path);
    return html.replace(/\\"/g, '"').replace(/&#x27;/g, "'");
  };
  const count = (html: string) => Number(new RegExp(`"id":"${event.id}"[\\s\\S]*?"_count":\\{"rsvps":(\\d+)`).exec(html)?.[1]);
  const name = (p: string) => `${p}${tag}`;

  for (const [who, cookie, manages] of [["President", president, true], ["Secretary", secretary, false], ["Member at Large", member, false]] as const) {
    const paths = ["/admin/dashboard", ...(who === "Member at Large" ? [] : [`/admin/events/${event.id}/stats`, "/admin/attendance"])];
    for (const path of paths) {
      const html = await page(path, cookie);
      assert.ok(html.includes(name("Here")), `${who} ${path}: in person stays visible`);
      assert.equal(html.includes(name("Online")), manages, `${who} ${path}: the online family`);
      assert.ok(!html.includes(name("AskOther")) && !html.includes(name("AskMatch")), `${who} ${path}: open requests are nowhere here`);
    }
    assert.equal(count(await page("/admin/events", cookie)), manages ? 2 : 1, `${who}: the events list and its export count`);
    if (who !== "Member at Large") assert.ok((await page(`/admin/events/${event.id}/stats`, cookie)).includes(`"totalRsvps":${manages ? 2 : 1}`), `${who}: stats total`);
  }

  const requests = await page(`/admin/events/${event.id}/requests`, president);
  assert.ok(requests.includes("Matches this event (1)") && requests.includes("Doesn't match (1)"), "split and counted");
  assert.ok(requests.includes("Turn on virtual attendance and add the Meet and YouTube links first."), "the offer is off: no switch");
  for (const cookie of [secretary, member]) {
    const res = await get(`/admin/events/${event.id}/requests`, cookie);
    const html = await res.text();
    assert.ok(!html.includes(name("AskOther")) && !html.includes("Doesn't match") && !html.includes("Doesn&#x27;t match"), "no request, no group");
    const api = await fetch(`${BASE}/api/admin/events/${event.id}/requests/offer-virtual`, { method: "POST", headers: { cookie, "Content-Type": "application/json" }, body: JSON.stringify({ requestIds: ["x"] }) });
    assert.equal(api.status, 403);
  }
});

// ── editing vs targeting ──
const api = (method: string, path: string, cookie: string, body?: object) =>
  fetch(`${BASE}${path}`, { method, headers: { cookie, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined, redirect: "manual" });
/** A page as its markup and its data, with the escaping of the data undone. */
const flatPage = async (path: string, cookie: string) => {
  const res = await get(path, cookie);
  const html = await res.text();
  assert.equal(res.status, 200, `${path}: status ${res.status}\n${serverLog.slice(-1500)}`);
  notBroken(html, path);
  return html.replace(/\\"/g, '"');
};
const TARGETING_ON_THE_WIRE = ['"targeting"', '"targetConditions"', '"targetAgeGroups"', '"targetAudience"', '"allowUninvitedRequests"', "hemophilia_a"];
const noTargeting = (text: string, where: string) => { for (const s of TARGETING_ON_THE_WIRE) assert.ok(!text.includes(s), `${where}: carries ${s}`); };
const eventBody = (title: string, extra: object = {}) => ({ titleEn: title, titleEs: title, descriptionEn: "d", descriptionEs: "d", eventDate: new Date(Date.now() + 20 * 864e5).toISOString(), location: "Hall", category: "EDUCATION", language: "both", ...extra });
const READY = "Ready for the President or Vice President to publish";
const stored = (id: string) => prisma.event.findUniqueOrThrow({ where: { id }, include: { targeting: true } });
const invited = async (eventId: string, patientId: string) => (await prisma.invitation.count({ where: { eventId, patientId } })) === 1;
async function matchingFamily(label: string) {
  const p = await prisma.patient.create({
    data: {
      email: `${tag}.${label}@example.org`, role: "patient", source: "web", reviewStatus: "approved", familySize: 1, primaryDiagnoses: ["hemophilia_a"], statedDiagnoses: ["hemophilia_a"],
      contactProfile: { create: { firstName: `${label}${tag}`, lastName: "Household" } },
      consentRecords: { create: [{ type: "data_and_contact", granted: true, textVersion: "v3", method: "web" }] },
    },
  });
  patients.push(p.id);
  return p.id;
}

test("production build: the Secretary creates and edits a draft; publishing and targeting belong to the President and Vice President", async () => {
  const targeting = { targetConditions: ["hemophilia_a"], targetAgeGroups: [] as string[], targetAudience: "youth", allowUninvitedRequests: false };
  const made = await api("POST", "/api/admin/events", secretary, eventBody(`Split ${tag}`, { slug: `${tag}-split`, status: "published", ...targeting }));
  const created = await made.text();
  assert.equal(made.status, 201, `${made.status} ${created}\n${serverLog.slice(-1500)}`);
  noTargeting(created, "create response");
  const id = JSON.parse(created).id as string;
  events.push(id);
  const path = `/api/admin/events/${id}`;
  let e = await stored(id);
  assert.deepEqual([e.status, e.targeting!.targetConditions, e.targetAudience, e.allowUninvitedRequests], ["draft", [], "all", true]);

  const draftPage = await flatPage(`/admin/events/${id}/edit`, secretary);
  assert.ok(draftPage.includes(READY) && draftPage.includes("Delete Event"));
  assert.ok(!draftPage.includes('<option value="published"') && !draftPage.includes("Invitation targeting") && !draftPage.includes("Requests from uninvited households"), "no status or targeting controls");
  noTargeting(draftPage, "edit page");
  assert.ok(!draftPage.includes(`/admin/events/${id}/invitations`) && !draftPage.includes(`/admin/events/${id}/requests`) && draftPage.includes(`/admin/events/${id}/photos`));
  const newPage = await flatPage("/admin/events/new", secretary);
  assert.ok(newPage.includes(READY) && !newPage.includes("Target Conditions") && !newPage.includes("Target Audience"));

  const family = await matchingFamily("first");
  // a direct publish request is ignored: the rest of the edit saves, the status does not
  const edit = await api("PATCH", path, secretary, eventBody(`Split edited ${tag}`, { status: "published", ...targeting }));
  assert.equal(edit.status, 200, serverLog.slice(-1500));
  noTargeting(await edit.text(), "edit response");
  e = await stored(id);
  assert.deepEqual([e.status, e.titleEn, e.targeting!.targetConditions, e.targetAudience, e.allowUninvitedRequests], ["draft", `Split edited ${tag}`, [], "all", true]);
  assert.equal(await prisma.invitation.count({ where: { eventId: id } }), 0);

  // the President sets targeting and publishes: matching runs
  const presidentPage = await flatPage(`/admin/events/${id}/edit`, president);
  assert.ok(presidentPage.includes('<option value="published"') && presidentPage.includes("Invitation targeting") && !presidentPage.includes(READY));
  assert.equal((await api("PATCH", path, president, eventBody(`Split ${tag}`, { status: "published", ...targeting }))).status, 200, serverLog.slice(-1500));
  e = await stored(id);
  assert.deepEqual([e.status, e.targeting!.targetConditions, e.targetAudience, e.allowUninvitedRequests], ["published", ["hemophilia_a"], "youth", false]);
  assert.ok(await invited(id, family), "the matching family is invited on publish");

  // the Secretary edits the published event: details save, targeting stays, nothing is matched
  const later = await matchingFamily("later");
  assert.equal((await api("PATCH", path, secretary, eventBody(`Split again ${tag}`, { status: "draft", targetConditions: [], targetAgeGroups: [], targetAudience: "all", allowUninvitedRequests: true }))).status, 200);
  e = await stored(id);
  assert.deepEqual([e.status, e.titleEn, e.targeting!.targetConditions, e.targetAudience, e.allowUninvitedRequests], ["published", `Split again ${tag}`, ["hemophilia_a"], "youth", false], "not unpublished, targeting untouched");
  assert.equal(await invited(id, later), false, "an editor's change never runs matching");
  assert.equal((await api("PATCH", path, secretary, eventBody(`Split ${tag}`, { status: "cancelled" }))).status, 200);
  assert.equal((await stored(id)).status, "published", "not cancelled");
  const publishedPage = await flatPage(`/admin/events/${id}/edit`, secretary);
  noTargeting(publishedPage, "edit page of a published event");
  assert.ok(!publishedPage.includes("Delete Event") && !publishedPage.includes(READY));
  assert.equal((await api("DELETE", path, secretary)).status, 403);

  // the Vice President's edit runs matching, and the President cancels; a cancelled event is closed to editors
  assert.equal((await api("PATCH", path, vicePresident, eventBody(`Split ${tag}`, targeting))).status, 200);
  assert.ok(await invited(id, later));
  assert.equal((await api("PATCH", path, president, eventBody(`Split ${tag}`, { status: "cancelled" }))).status, 200);
  const closed = await api("PATCH", path, secretary, eventBody(`Changed ${tag}`));
  assert.deepEqual([closed.status, (await closed.json()).error], [403, "status_locked"]);
  assert.equal((await stored(id)).titleEn, `Split ${tag}`);
});

test("production build: create and edit controls follow the permissions; the events API lists no targeting", async () => {
  const member = await boardPerson("BOARD_MEMBER_AT_LARGE", ".split");
  const event = await prisma.event.create({
    data: { slug: `${tag}-controls`, titleEn: `Controls ${tag}`, titleEs: "Controles", eventDate: new Date(Date.now() + 5 * 864e5), location: "X", status: "draft", targetAudience: "youth", targeting: { create: { targetConditions: ["hemophilia_a"], targetAgeGroups: [], targetInterests: [] } } },
  });
  events.push(event.id);
  const edit = `href="/admin/events/${event.id}/edit"`, attendees = `/admin/events/${event.id}/attendees`, checkin = `/admin/checkin?event=${event.id}`;
  const create = 'href="/admin/events/new"';
  for (const [who, cookie, editor, targets] of [["President", president, true, true], ["Secretary", secretary, true, false], ["Member at Large", member, false, false]] as const) {
    const list = await flatPage("/admin/events", cookie);
    assert.deepEqual([list.includes(create), list.includes(edit), list.includes(attendees), list.includes(checkin), list.includes(READY)], [editor, editor, targets, targets, editor && !targets], `${who}: events list`);
    if (!targets) for (const s of ['"targetAudience"', '"allowUninvitedRequests"']) assert.ok(!list.includes(s), `${who}: events list carries ${s}`);
    assert.equal((await flatPage("/admin/dashboard", cookie)).includes(create), editor, `${who}: dashboard`);
    const listed = await get("/api/admin/events", cookie);
    assert.equal(listed.status, 200);
    const text = await listed.text();
    assert.ok(text.includes(event.id));
    noTargeting(text, `${who}: GET /api/admin/events`);
  }
  assert.equal((await api("POST", "/api/admin/events", member, eventBody(`No ${tag}`, { slug: `${tag}-no` }))).status, 403);
  assert.equal((await api("PATCH", `/api/admin/events/${event.id}`, member, eventBody(`No ${tag}`))).status, 403);
  assert.equal((await api("DELETE", `/api/admin/events/${event.id}`, member)).status, 403);
  for (const path of [`/admin/events/${event.id}/edit`, "/admin/events/new"]) {
    const res = await get(path, member);
    assert.ok(!(await res.text()).includes("Basic Information"), path);
  }
  // a draft somebody has answered (even cancelled) or been invited to is not an editor's to delete
  const used = await prisma.rsvp.create({ data: { eventId: event.id, patientId: houseId, attendeeCount: 1, cancelledAt: new Date() } });
  const refused = await api("DELETE", `/api/admin/events/${event.id}`, secretary);
  assert.deepEqual([refused.status, (await refused.json()).error], [403, "delete_locked"]);
  await prisma.rsvp.delete({ where: { id: used.id } });
  await prisma.invitation.create({ data: { eventId: event.id, patientId: houseId, tokenHash: randomUUID(), status: "pending" } });
  assert.equal((await api("DELETE", `/api/admin/events/${event.id}`, secretary)).status, 403);
  assert.equal(await prisma.event.count({ where: { id: event.id } }), 1);
});

// ── phone ──
test("production build: Settings > Phone is open to admin@ and the President only, with numbers masked", async () => {
  routingBefore = (await prisma.appSetting.findUnique({ where: { key: ROUTING_KEY } }))?.value;
  const email = `${tag}.admin@${domain}`;
  const account = await prisma.patient.create({ data: { email, role: "admin", familySize: 1, contactProfile: { create: { firstName: "Admin", lastName: tag } } } });
  patients.push(account.id);
  subs.push(`google-oauth2|${tag}ADMIN`);
  const adminCookie = await cookieFor(`google-oauth2|${tag}ADMIN`, email);
  const owner = async (role: "PRESIDENT" | "SECRETARY") => (await prisma.patient.findFirstOrThrow({ where: { email: `${tag}.${role.toLowerCase()}@${domain}` } })).id;
  const num = (id: string, ownerId: string, number: string) => ({ id, ownerId, number, addedAt: new Date().toISOString(), verifiedAt: new Date().toISOString(), challenge: null });
  const value = {
    numbers: [num("check-1", await owner("PRESIDENT"), "+19155550161"), num("check-2", await owner("SECRETARY"), "+19155550162")],
    options: { events: { numberId: "check-1", hours: null }, spanish: { numberId: null, hours: null }, officer: { numberId: null, hours: null } },
  };
  await prisma.appSetting.upsert({ where: { key: ROUTING_KEY }, create: { key: ROUTING_KEY, value }, update: { value } });
  const full = /555-?01[0-9]{2}(?![0-9])/;

  for (const [who, cookie, manages] of [["admin@", adminCookie, true], ["President", president, false]] as const) {
    const res = await get("/admin/settings/phone", cookie);
    const html = await res.text();
    assert.equal(res.status, 200, `${who}: ${res.status}\n${serverLog.slice(-1500)}`);
    notBroken(html, `settings/phone (${who})`);
    assert.ok(html.includes("0161") && !full.test(html), `${who}: masked numbers only`);
    assert.equal(html.includes("Add a number"), manages, `${who}: managing numbers`);
    const api = await get("/api/admin/settings/phone-routing", cookie);
    assert.equal(api.status, 200);
    assert.ok(!full.test(await api.text()));
  }
  const denied = await get("/admin/settings/phone", secretary);
  assert.ok(denied.status >= 300 && denied.status < 400 || !(await denied.text()).includes("0161"), "the Secretary sees no duty numbers");
  assert.equal((await get("/api/admin/settings/phone-routing", secretary)).status, 403);

  const send = (method: string, path: string, cookie: string, body?: unknown) =>
    fetch(`${BASE}${path}`, { method, headers: { cookie, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined, redirect: "manual" });
  const duty = "/api/admin/settings/phone-routing/duty";
  assert.equal((await send("PUT", duty, secretary, { option: "events", numberId: "check-2" })).status, 403);
  assert.equal((await send("POST", "/api/admin/settings/phone-routing", president, { ownerId: "x", number: "915-555-0163" })).status, 403, "officers can't add numbers");
  assert.equal((await send("DELETE", "/api/admin/settings/phone-routing/numbers/check-2", president)).status, 403);
  assert.equal((await send("PUT", "/api/admin/settings/phone-routing/hours", president, { option: "events", hours: null })).status, 403);
  assert.equal((await send("PUT", duty, president, { option: "events", numberId: null })).status, 400, "an officer can't leave a line empty");
  assert.equal((await send("PUT", duty, president, { option: "events", numberId: "check-2" })).status, 200);
  assert.equal((await send("DELETE", "/api/admin/settings/phone-routing/numbers/check-2", adminCookie)).status, 200);
  await prisma.auditLog.deleteMany({ where: { resourceType: "PhoneRouting", resourceId: { in: ["events", "check-1", "check-2"] } } });
  if (routingBefore === undefined) await prisma.appSetting.delete({ where: { key: ROUTING_KEY } });
  else await prisma.appSetting.update({ where: { key: ROUTING_KEY }, data: { value: routingBefore as never } });
});

test("production build: the Phone menu page shows version 1 to admin@, the President and the Vice President, in both languages; the Secretary is refused", async () => {
  const email = `${tag}.menuadmin@${domain}`;
  const account = await prisma.patient.create({ data: { email, role: "admin", familySize: 1, contactProfile: { create: { firstName: "Menu", lastName: tag } } } });
  patients.push(account.id);
  subs.push(`google-oauth2|${tag}menuadmin`);
  const adminCookie = await cookieFor(`google-oauth2|${tag}menuadmin`, email);
  const presidentId = (await prisma.patient.findFirstOrThrow({ where: { email: `${tag}.president@${domain}` } })).id;
  const before = (await prisma.appSetting.findUnique({ where: { key: ROUTING_KEY } }))?.value;
  const value = {
    numbers: [{ id: "menu-1", ownerId: presidentId, number: "+19155550171", addedAt: new Date().toISOString(), verifiedAt: new Date().toISOString(), challenge: null }],
    options: { events: { numberId: "menu-1", hours: { days: [1, 2], start: "09:15", end: "16:45" } }, spanish: { numberId: null, hours: null }, officer: { numberId: "menu-1", hours: null } },
  };
  await prisma.appSetting.upsert({ where: { key: ROUTING_KEY }, create: { key: ROUTING_KEY, value }, update: { value } });
  try {
    const full = /555-?01[0-9]{2}(?![0-9])/;
    // the menu's own words are shown in both languages whatever the reader's language is
    const bothMenus = ["For events, press 1.", "To speak with an officer, press 2.", "Para eventos, oprima 1.", "Para hablar con un directivo, oprima 2.", "For English, press 1.", "0171", "09:15–16:45"];
    for (const [who, cookie] of [["admin@", adminCookie], ["President", president], ["Vice President", vicePresident]] as const) {
      for (const [lang, words] of [["en", ["Phone menu", "live phone line still uses", "Version 1", "Who would answer", "Mon, Tue", "Any time"]], ["es", ["Menú telefónico", "todavía tiene el menú actual", "Versión 1", "Quién contestaría", "Lun, Mar", "A cualquier hora"]]] as const) {
        const res = await get("/admin/settings/phone/menu", `${cookie}; locale=${lang}`);
        const html = await res.text();
        assert.equal(res.status, 200, `${who} ${lang}: ${res.status}\n${serverLog.slice(-1500)}`);
        notBroken(html, `settings/phone/menu (${who}, ${lang})`);
        for (const w of [...words, ...bothMenus]) assert.ok(html.includes(w), `${who} ${lang}: ${w}`);
        assert.ok(!full.test(html), `${who}: masked numbers only`);
      }
      assert.ok((await (await get("/admin/settings/phone", cookie)).text()).includes('href="/admin/settings/phone/menu"'), `${who}: the card on Settings > Phone`);
    }
    const denied = await get("/admin/settings/phone/menu", secretary);
    const body = await denied.text();
    assert.ok(!body.includes("To speak with an officer, press 2.") && !body.includes("0171"), `the Secretary is refused (${denied.status})`);
  } finally {
    if (before === undefined) await prisma.appSetting.delete({ where: { key: ROUTING_KEY } });
    else await prisma.appSetting.update({ where: { key: ROUTING_KEY }, data: { value: before as never } });
  }
});

test("production build: the menu editing page is admin@'s alone: draft, test number, a captured test, and discard", async () => {
  const email = `${tag}.editadmin@${domain}`;
  const account = await prisma.patient.create({ data: { email, role: "admin", familySize: 1, contactProfile: { create: { firstName: "Edit", lastName: tag } } } });
  patients.push(account.id);
  subs.push(`google-oauth2|${tag}editadmin`);
  const adminCookie = await cookieFor(`google-oauth2|${tag}editadmin`, email);
  const send = (method: string, path: string, cookie: string, body?: unknown) =>
    fetch(`${BASE}/api/admin/settings/phone-menu/${path}`, { method, headers: { cookie, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined, redirect: "manual" });
  const startedAt = new Date();
  const setAside = await prisma.phoneMenuVersion.findMany({ where: { status: { in: ["draft", "submitted"] } }, select: { id: true, status: true } });
  for (const v of setAside) await prisma.phoneMenuVersion.update({ where: { id: v.id }, data: { status: "discarded" } });
  const numberBefore = await prisma.appSetting.findUnique({ where: { key: TEST_NUMBER_KEY } });
  await prisma.appSetting.deleteMany({ where: { key: TEST_NUMBER_KEY } });
  try {
    const writes: [string, string][] = [["POST", "draft"], ["PUT", "draft"], ["DELETE", "draft"], ["PUT", "duty"], ["PUT", "hours"], ["POST", "test-number"], ["DELETE", "test-number"], ["POST", "test-number/verify"], ["POST", "test"]];
    for (const [method, path] of writes) {
      for (const [who, cookie] of [["President", president], ["Secretary", secretary]] as const) assert.equal((await send(method, path, cookie, {})).status, 403, `${who} ${method} ${path}`);
    }
    const away = await get("/admin/settings/phone/menu/edit", president);
    assert.ok(!(await away.text()).includes("Edit the phone menu"), `the President gets no editing page (${away.status})`);

    const made = await send("POST", "draft", adminCookie, { fromId: VERSION_ONE_ID });
    assert.equal(made.status, 200, `${made.status}\n${serverLog.slice(-1500)}`);
    const { versionId } = await made.json();
    assert.equal((await send("POST", "draft", adminCookie, { fromId: VERSION_ONE_ID })).status, 409);
    assert.equal((await send("POST", "test-number", adminCookie, { number: "915-555-0175" })).status, 200);
    assert.equal((await send("PUT", "draft", adminCookie, { versionId, revision: 1, definition: versionOne() })).status, 200);
    const test = await send("POST", "test", adminCookie, { versionId, revision: 2 });
    assert.deepEqual(await test.json(), { ok: true, captured: true, counted: true });

    for (const [lang, words] of [["en", ["Edit the phone menu", "Draft version", "Test call", "Tested on", "Who answers the new menu", "0175"]], ["es", ["Editar el menú telefónico", "Borrador: versión", "Llamada de prueba", "Se probó el", "Quién atiende el menú nuevo"]]] as const) {
      const res = await get("/admin/settings/phone/menu/edit", `${adminCookie}; locale=${lang}`);
      const html = await res.text();
      assert.equal(res.status, 200, `${lang}: ${res.status}\n${serverLog.slice(-1500)}`);
      notBroken(html, `settings/phone/menu/edit (${lang})`);
      for (const w of words) assert.ok(html.includes(w), `${lang}: ${w}`);
      assert.ok(!/555-?0175(?![0-9])/.test(html), "the test number is masked");
    }
    const menuPage = await (await get("/admin/settings/phone/menu", president)).text();
    assert.ok(menuPage.includes("is open") && !menuPage.includes('href="/admin/settings/phone/menu/edit"'), "the President sees there is a draft, with no way to edit it");
    assert.equal((await send("DELETE", "draft", adminCookie, { versionId })).status, 200);
  } finally {
    await prisma.phoneMenuVersion.deleteMany({ where: { createdById: account.id } });
    for (const v of setAside) await prisma.phoneMenuVersion.update({ where: { id: v.id }, data: { status: v.status } });
    await prisma.appSetting.deleteMany({ where: { OR: [{ key: TEST_NUMBER_KEY }, { key: { startsWith: `${RATE_LIMIT_PREFIX}phone.menu_test.`, endsWith: account.id } }] } });
    if (numberBefore) await prisma.appSetting.create({ data: { key: TEST_NUMBER_KEY, value: numberBefore.value as never } });
    await prisma.auditLog.deleteMany({ where: { resourceType: { in: ["PhoneMenuVersion", "PhoneTestNumber"] }, createdAt: { gte: startedAt } } });
    await prisma.emailLog.deleteMany({ where: { sentAt: { gte: startedAt }, templateType: "ADMIN_CHANGE_NOTICE" } });
  }
});

test("production build: approving is the President's (before launch also the Vice President's), going back the President's and Vice President's, review is the President's page", async () => {
  const email = `${tag}.reviewadmin@${domain}`;
  const account = await prisma.patient.create({ data: { email, role: "admin", familySize: 1, contactProfile: { create: { firstName: "Review", lastName: tag } } } });
  patients.push(account.id);
  subs.push(`google-oauth2|${tag}reviewadmin`);
  const adminCookie = await cookieFor(`google-oauth2|${tag}reviewadmin`, email);
  const send = (method: string, path: string, cookie: string, body?: unknown) =>
    fetch(`${BASE}/api/admin/settings/phone-menu/${path}`, { method, headers: { cookie, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined, redirect: "manual" });
  const setAside = await prisma.phoneMenuVersion.findMany({ where: { status: { in: ["draft", "submitted"] } }, select: { id: true, status: true } });
  for (const v of setAside) await prisma.phoneMenuVersion.update({ where: { id: v.id }, data: { status: "discarded" } });
  let switchedOn: string | null = null;
  try {
    // before launch (only while this dev database's switch has never been on): the Vice President is let in too
    const note = "Before launch, the President or Vice President can approve.";
    if (!(await menuLaunched())) {
      for (const path of ["approve", "reject"]) {
        assert.equal((await send("POST", path, vicePresident, {})).status, 400, `Vice President ${path} before launch`);
        assert.equal((await send("POST", path, adminCookie, {})).status, 403, `admin@ ${path} before launch`);
      }
      const html = await (await get("/admin/settings/phone/menu/review", vicePresident)).text();
      assert.ok(html.includes("Review the new phone menu") && html.includes(note), "the Vice President's review page before launch");
      assert.ok((await (await get("/admin/settings/phone/menu", president)).text()).includes(note));
    }
    // from here: launched. The entry is removed again below.
    switchedOn = (await prisma.auditLog.create({ data: { action: "PHONE_MENU_V2_ON", resourceType: "PhoneMenuV2", patientId: account.id } })).id;
    assert.ok(!(await (await get("/admin/settings/phone/menu", president)).text()).includes(note), "no note after launch");

    // who may even ask: a refusal is 403, anything else is the request being looked at (an empty body is a bad request)
    const rules: [string, string, [string, string][], [string, string][]][] = [
      ["POST", "submit", [["President", president], ["Vice President", vicePresident], ["Secretary", secretary]], [["admin@", adminCookie]]],
      ["POST", "withdraw", [["President", president], ["Vice President", vicePresident], ["Secretary", secretary]], [["admin@", adminCookie]]],
      ["POST", "approve", [["admin@", adminCookie], ["Vice President", vicePresident], ["Secretary", secretary]], [["President", president]]],
      ["POST", "reject", [["admin@", adminCookie], ["Vice President", vicePresident], ["Secretary", secretary]], [["President", president]]],
      ["POST", "rollback", [["admin@", adminCookie], ["Secretary", secretary]], [["President", president], ["Vice President", vicePresident]]],
    ];
    for (const [method, path, refused, allowed] of rules) {
      for (const [who, cookie] of refused) assert.equal((await send(method, path, cookie, {})).status, 403, `${who} ${path}`);
      for (const [who, cookie] of allowed) assert.equal((await send(method, path, cookie, {})).status, 400, `${who} ${path}: let in, then the empty request is refused`);
    }

    for (const [lang, title, nothing] of [["en", "Review the new phone menu", "Nothing is waiting for approval."], ["es", "Revisar el menú telefónico nuevo", "No hay nada pendiente de aprobación."]] as const) {
      const res = await get("/admin/settings/phone/menu/review", `${president}; locale=${lang}`);
      const html = await res.text();
      assert.equal(res.status, 200, `${lang}: ${res.status}\n${serverLog.slice(-1500)}`);
      notBroken(html, `settings/phone/menu/review (${lang})`);
      assert.ok(html.includes(title) && html.includes(nothing), lang);
    }
    for (const [who, cookie] of [["admin@", adminCookie], ["Vice President", vicePresident], ["Secretary", secretary]] as const) {
      assert.ok(!(await (await get("/admin/settings/phone/menu/review", cookie)).text()).includes("Review the new phone menu"), `${who} gets no review page`);
    }

    // a draft that is waiting
    const draft = await prisma.phoneMenuVersion.create({
      data: { status: "submitted", definition: versionOne() as never, revision: 1, createdById: account.id, editedById: account.id, submittedById: account.id, submittedAt: new Date(), testedRevision: 1, testedById: account.id, testedAt: new Date() },
    });
    const link = 'href="/admin/settings/phone/menu/review"';
    const forPresident = await (await get("/admin/settings/phone/menu", president)).text();
    assert.ok(forPresident.includes("waiting for the President") && forPresident.includes(link), "the President is pointed to the review");
    assert.ok(!(await (await get("/admin/settings/phone/menu", vicePresident)).text()).includes(link), "the Vice President is not");
    const review = await (await get("/admin/settings/phone/menu/review", president)).text();
    for (const w of [`Version ${draft.number} would replace version 1`, "Approve this menu", "only while the New phone menu switch on Settings", "What callers would hear", "Who would answer", "Reason (optional)"]) assert.ok(review.includes(w), w);
    assert.ok(!/555-?01[0-9]{2}(?![0-9])/.test(review), "masked numbers only");
    const editing = await (await get("/admin/settings/phone/menu/edit", adminCookie)).text();
    assert.ok(editing.includes(`Version ${draft.number} is waiting for the President`) && editing.includes("Take it back"), "admin@ can only take it back");
  } finally {
    if (switchedOn) await prisma.auditLog.delete({ where: { id: switchedOn } });
    await prisma.phoneMenuVersion.deleteMany({ where: { createdById: account.id } });
    for (const v of setAside) await prisma.phoneMenuVersion.update({ where: { id: v.id }, data: { status: v.status } });
  }
});

test("production build: the phone webhook answers a signed request and refuses an unsigned one", async (t) => {
  const switchBefore = await savePhoneSystem();
  t.after(() => restorePhoneSystem(switchBefore));
  const path = "/api/twilio/voice";
  const params = { AccountSid: PHONE_ENV.TWILIO_ACCOUNT_SID, CallSid: "CAcheck" };
  const signature = createHmac("sha1", PHONE_ENV.TWILIO_AUTH_TOKEN)
    .update(`${PHONE_ENV.TWILIO_WEBHOOK_BASE_URL}${path}` + Object.entries(params).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => k + v).join("")).digest("base64");
  const post = (headers: Record<string, string>) => fetch(`${BASE}${path}`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", ...headers }, body: new URLSearchParams(params).toString(), redirect: "manual" });
  await setPhoneSystem(false);
  const off = await post({ "x-twilio-signature": signature });
  assert.equal(off.status, 200, `${off.status}\n${serverLog.slice(-1500)}`);
  assert.ok(!(await off.text()).includes("<Gather"), "switched off: no menu");
  await setPhoneSystem(true);
  const res = await post({ "x-twilio-signature": signature });
  assert.equal(res.status, 200, `${res.status}\n${serverLog.slice(-1500)}`);
  assert.match(await res.text(), /<Response><Gather[\s\S]*press 1/);
  assert.equal((await post({})).status, 403);
  assert.ok(serverLog.includes("TWILIO_MODE=capture"));
});

test("production build: My phone is each board member's own; admin@ has none; a changed HOEP email clears it", async () => {
  const email = `${tag}.myadmin@${domain}`;
  const account = await prisma.patient.create({ data: { email, role: "admin", familySize: 1, contactProfile: { create: { firstName: "Mine", lastName: tag } } } });
  patients.push(account.id);
  subs.push(`google-oauth2|${tag}myadmin`);
  const adminCookie = await cookieFor(`google-oauth2|${tag}myadmin`, email);
  const send = (method: string, path: string, cookie: string, body?: unknown) =>
    fetch(`${BASE}${path}`, { method, headers: { cookie, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined, redirect: "manual" });
  const idOf = async (role: "president" | "secretary") => (await prisma.patient.findFirstOrThrow({ where: { email: `${tag}.${role}@${domain}` } })).id;
  const secretaryId = await idOf("secretary"), presidentId = await idOf("president");

  for (const [who, cookie] of [["President", president], ["Secretary", secretary]] as const) {
    const res = await get("/admin/my-phone", cookie);
    const html = await res.text();
    assert.equal(res.status, 200, `${who}: ${res.status}\n${serverLog.slice(-1500)}`);
    notBroken(html, `my-phone (${who})`);
    assert.ok(html.includes("My phone line settings") && html.includes("Phone line confidentiality pledge"), who);
    assert.ok(html.includes('href="/admin/my-phone"'), `${who}: in the menu`);
  }
  const denied = await get("/admin/my-phone", adminCookie);
  assert.ok(!(await denied.text()).includes("My phone line settings"), "admin@ gets no page");
  assert.equal((await get("/api/admin/my-phone", adminCookie)).status, 403);
  assert.equal((await send("PUT", "/api/admin/my-phone", adminCookie, {})).status, 403);
  assert.equal((await send("POST", "/api/admin/my-phone/pledge", adminCookie, {})).status, 403);
  assert.equal((await fetch(`${BASE}/api/admin/my-phone`)).status, 401);

  // the Secretary saves and signs; an id in the body changes nobody else
  const settings = { speaksEn: false, speaksEs: true, available: true, hours: null, ringNumberId: null, patientId: presidentId };
  assert.equal((await send("PUT", "/api/admin/my-phone", secretary, settings)).status, 200);
  assert.equal((await send("PUT", "/api/admin/my-phone", secretary, { speaksEn: true })).status, 400);
  assert.equal((await send("POST", "/api/admin/my-phone/pledge", secretary, { version: PLEDGE_VERSION, language: "es", name: "Sec Check", agreed: false })).status, 400);
  assert.equal((await send("POST", "/api/admin/my-phone/pledge", secretary, { version: PLEDGE_VERSION, language: "es", name: "Sec Check", agreed: true, patientId: presidentId })).status, 200);
  assert.deepEqual((await prisma.phoneMember.findMany({ where: { patientId: { in: [secretaryId, presidentId] } } })).map((m) => m.patientId), [secretaryId]);
  assert.deepEqual((await prisma.confidentialityPledge.findMany({ where: { patientId: { in: [secretaryId, presidentId] } } })).map((x) => x.patientId), [secretaryId]);
  const view = await (await get("/api/admin/my-phone", secretary)).json();
  assert.equal(view.settings.speaksEs, true);
  assert.ok(view.pledge.signedAt);

  // an officer edits a board member's own household record and changes its HOEP address
  const own = await prisma.patient.create({
    data: {
      email: `${tag}.ownhome@${domain}`, role: "board", familySize: 1, reviewStatus: "approved", registrationCompletedAt: new Date(),
      contactProfile: { create: { firstName: "Own", lastName: tag, phone: "+19155550196" } },
      consentRecords: { create: [{ type: "data_and_contact", granted: true, textVersion: "v3", method: "web" }] },
      boardRoles: { create: [{ role: "TREASURER", assignedBy: "test" }] },
    },
  });
  patients.push(own.id);
  await prisma.confidentialityPledge.create({ data: { patientId: own.id, version: PLEDGE_VERSION, language: "en", signedName: "Own Check", personName: `Own ${tag}` } });
  const edit = (to: string) => send("PATCH", `/api/admin/patients/${own.id}`, president, { firstName: "Own", lastName: tag, email: to, phone: "+19155550196", language: "en", diagnoses: [] });
  assert.equal((await edit(`${tag}.ownhome@${domain}`)).status, 200);
  assert.equal((await prisma.confidentialityPledge.findFirstOrThrow({ where: { patientId: own.id } })).voidedAt, null, "same address: nothing cleared");
  assert.equal((await edit(`${tag}.ownhome2@${domain}`)).status, 200);
  assert.ok((await prisma.confidentialityPledge.findFirstOrThrow({ where: { patientId: own.id } })).voidedAt, "new address: the pledge is voided");
});

test("production build: a signed pledge survives removing the role and deleting the record; the duty numbers go", async (t) => {
  // board roles are the settings account's; the patient page is the President's
  const adminEmail = `${tag}.keepadmin@${domain}`;
  const account = await prisma.patient.create({ data: { email: adminEmail, role: "admin", familySize: 1, contactProfile: { create: { firstName: "Keep", lastName: tag } } } });
  patients.push(account.id);
  subs.push(`google-oauth2|${tag}keepadmin`);
  const adminCookie = await cookieFor(`google-oauth2|${tag}keepadmin`, adminEmail);
  const send = (method: string, path: string, body?: unknown, cookie = adminCookie) =>
    fetch(`${BASE}${path}`, { method, headers: { cookie, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined, redirect: "manual" });
  const person = await prisma.patient.create({
    data: {
      email: `${tag}.keeper@${domain}`, role: "board", familySize: 1, reviewStatus: "approved", registrationCompletedAt: new Date(),
      contactProfile: { create: { firstName: "Keeper", lastName: tag, phone: "+19155550195" } },
      boardRoles: { create: [{ role: "EVENTS_COORDINATOR", assignedBy: "test" }, { role: "YOUTH_COORDINATOR", assignedBy: "test" }] },
    },
    include: { boardRoles: true },
  });
  patients.push(person.id);
  const signed = await prisma.confidentialityPledge.create({ data: { patientId: person.id, version: PLEDGE_VERSION, language: "en", signedName: "Keeper", personName: `Keeper ${tag}`, orgEmail: person.email } });
  const pledge = () => prisma.confidentialityPledge.findUniqueOrThrow({ where: { id: signed.id } });
  const remove = (i: number) => send("DELETE", `/api/admin/settings/board/${person.boardRoles[i].id}`);
  const role = async () => (await prisma.patient.findUniqueOrThrow({ where: { id: person.id } })).role;

  const page = await get("/admin/settings/board", adminCookie);
  const html = await page.text();
  assert.equal(page.status, 200, `board settings: ${page.status}\n${serverLog.slice(-1500)}`);
  notBroken(html, "settings/board");
  assert.ok(html.includes("record email") && html.includes(`president@${domain}`) && html.includes(`signin@${domain}`), "the read-only list of refused addresses");

  // one duty number on the events line; the stored routing is put back whatever happens
  const routingWas = (await prisma.appSetting.findUnique({ where: { key: ROUTING_KEY } }))?.value;
  t.after(async () => {
    await prisma.auditLog.deleteMany({ where: { resourceType: "PhoneRouting", resourceId: { in: ["keep-1", "keep-2"] } } });
    if (routingWas === undefined) await prisma.appSetting.deleteMany({ where: { key: ROUTING_KEY } });
    else await prisma.appSetting.update({ where: { key: ROUTING_KEY }, data: { value: routingWas as never } });
  });
  const giveDuty = async (id: string) => {
    const value = {
      numbers: [{ id, ownerId: person.id, number: "+19155550163", addedAt: new Date().toISOString(), verifiedAt: new Date().toISOString(), challenge: null }],
      options: { events: { numberId: id, hours: null }, spanish: { numberId: null, hours: null }, officer: { numberId: null, hours: null } },
    };
    await prisma.appSetting.upsert({ where: { key: ROUTING_KEY }, create: { key: ROUTING_KEY, value }, update: { value } });
  };
  const duty = async () => { const r = await readRouting(); return [r.numbers.map((n) => n.id), r.options.events.numberId]; };
  await giveDuty("keep-1");

  assert.equal((await remove(0)).status, 200);
  assert.deepEqual([(await pledge()).leftAt, await role()], [null, "board"], "another role is still active");
  assert.deepEqual(await duty(), [["keep-1"], "keep-1"], "and the number stays");
  const last = await remove(1);
  assert.deepEqual([last.status, (await last.json()).demoted, await role()], [200, true, "patient"]);
  assert.deepEqual(await duty(), [[], null], "the last role takes the number with it");
  const left = await pledge();
  assert.ok(left.leftAt && !left.voidedAt, "left, not voided");

  assert.equal((await send("POST", "/api/admin/settings/board", { patientId: person.id, role: "YOUTH_COORDINATOR" })).status, 201);
  assert.equal((await pledge()).leftAt, null, "back on the board");
  await prisma.emailLog.deleteMany({ where: { patientId: person.id } }); // the onboarding email's log, before the record goes

  // a patient-page edit may not give a board record a role address
  const edit = await send("PATCH", `/api/admin/patients/${person.id}`, { firstName: "Keeper", lastName: tag, email: ` Treasurer+${tag}@${domain.toUpperCase()} `, phone: "+19155550195", language: "en", diagnoses: [] }, president);
  assert.deepEqual([edit.status, (await edit.json()).error], [400, "role_address"]);

  await giveDuty("keep-2"); // on the board again, with a number, when the record is deleted
  assert.equal((await send("DELETE", `/api/admin/patients/${person.id}`, { confirm: "DELETE" }, president)).status, 200);
  assert.equal(await prisma.patient.count({ where: { id: person.id } }), 0);
  assert.deepEqual(await duty(), [[], null], "deleting the record takes the number too");
  const removals = await prisma.auditLog.findMany({ where: { resourceType: "PhoneRouting", action: "PHONE_NUMBER_REMOVED", resourceId: { in: ["keep-1", "keep-2"] } }, orderBy: { resourceId: "asc" } });
  assert.deepEqual(removals.map((r) => (r.changes as { why: string }).why), ["left_board", "record_deleted"]);
  const kept = await pledge();
  assert.deepEqual([kept.patientId, kept.personName, kept.orgEmail, kept.voidedAt], [null, `Keeper ${tag}`, person.email, null]);
  assert.ok(kept.leftAt);
});

test("production build: Voicemail is for the President (and Vice President) only; audio and deletion too", async () => {
  const id = randomUUID(), caller = "+19155550164";
  await prisma.phoneVoicemail.create({
    data: { id, callSid: `CA${tag}`, recordingSid: `RE${randomUUID().replace(/-/g, "")}`, mailbox: "events", language: "en", status: "ready", durationSeconds: 9, receivedAt: new Date(), noticeSentAt: new Date(), callerEnc: encryptCaller(caller, PHONE_ENV) },
  });
  try {
    const email = `${tag}.vmadmin@${domain}`;
    const admin = await prisma.patient.create({ data: { email, role: "admin", familySize: 1, contactProfile: { create: { firstName: "Settings", lastName: tag } } } });
    patients.push(admin.id);
    subs.push(`google-oauth2|${tag}vmadmin`);
    const adminCookie = await cookieFor(`google-oauth2|${tag}vmadmin`, email);

    const page = await get("/admin/voicemails", president);
    const html = await page.text();
    assert.equal(page.status, 200, `${page.status}\n${serverLog.slice(-1500)}`);
    notBroken(html, "voicemails");
    assert.ok(html.includes("0164") && !html.includes("5550164"), "masked");
    const send = (method: string, path: string, cookie: string, body?: unknown) =>
      fetch(`${BASE}${path}`, { method, headers: { cookie, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined, redirect: "manual" });
    for (const [who, cookie] of [["Secretary", secretary], ["admin@", adminCookie], ["signed out", ""]] as const) {
      const denied = await get("/admin/voicemails", cookie);
      assert.ok(denied.status >= 300 && denied.status < 400 || !(await denied.text()).includes("0164"), `${who}: no page`);
      const want = cookie ? 403 : 401;
      assert.equal((await get(`/api/admin/voicemails/${id}/audio`, cookie)).status, want, `${who}: audio`);
      assert.equal((await send("DELETE", `/api/admin/voicemails/${id}`, cookie)).status, want, `${who}: delete`);
      assert.equal((await send("PATCH", `/api/admin/voicemails/${id}`, cookie, { handled: true })).status, want);
      const number = await send("POST", `/api/admin/voicemails/${id}/caller`, cookie);
      assert.equal(number.status, want, `${who}: number`);
      assert.ok(!(await number.text()).includes("555"), `${who}: no number in the refusal`);
      assert.equal((await send("POST", "/api/admin/voicemails/search", cookie, { number: caller })).status, want);
    }
    const views = () => prisma.auditLog.count({ where: { action: "VOICEMAIL_CALLER_VIEWED", resourceId: id } });
    assert.equal(await views(), 0, "refused requests and page loads are not views");
    const shown = await send("POST", `/api/admin/voicemails/${id}/caller`, president);
    assert.deepEqual([shown.status, shown.headers.get("cache-control"), await shown.json()], [200, "private, no-store", { number: "(915) 555-0164" }]);
    assert.equal(await views(), 1);
    assert.ok(!serverLog.includes("5550164") && !serverLog.includes("555-0164"), "not in the server log");
    // test mode: nothing is asked of the provider, so nothing plays and nothing is marked deleted
    const audio = await get(`/api/admin/voicemails/${id}/audio?play=check-play-0001`, president);
    assert.deepEqual([audio.status, audio.headers.get("cache-control")], [503, "private, no-store"]);
    assert.equal((await send("DELETE", `/api/admin/voicemails/${id}`, president)).status, 503);
    assert.equal((await send("PATCH", `/api/admin/voicemails/${id}`, president, { handled: true })).status, 200);
    const found = await send("POST", "/api/admin/voicemails/search", president, { number: "555" });
    assert.equal(found.status, 400);
    assert.equal((await prisma.phoneVoicemail.findUniqueOrThrow({ where: { id } })).status, "ready");
  } finally {
    await prisma.auditLog.deleteMany({ where: { resourceType: "PhoneVoicemail", OR: [{ resourceId: id }, { patientId: { in: patients } }] } });
    await prisma.phoneVoicemail.delete({ where: { id } });
  }
});

test("production build: a new event needs a valid web address; a refused one saves nothing", async () => {
  const create = (slug: unknown, cookie = president) =>
    fetch(`${BASE}/api/admin/events`, {
      method: "POST", headers: { cookie, "content-type": "application/json" }, redirect: "manual",
      body: JSON.stringify({ slug, titleEn: `Slug ${tag}`, eventDate: new Date(Date.now() + 864e5).toISOString(), location: "x", status: "draft" }),
    });
  const good = `${tag}-slug-check`;
  try {
    for (const bad of [undefined, "", "Spring Dinner", `${tag}_x`, `${tag}-Dinner`, `${tag}/x`, `${tag}-${"a".repeat(80)}`, `${tag}-niño`, 42]) {
      const res = await create(bad);
      assert.equal(res.status, 400, `${String(bad)}: ${res.status}\n${serverLog.slice(-1500)}`);
      assert.match((await res.json()).error, /web address/);
    }
    assert.equal(await prisma.event.count({ where: { titleEn: `Slug ${tag}` } }), 0);
    const res = await create(good);
    assert.equal(res.status, 201, `${res.status}\n${serverLog.slice(-1500)}`);
    assert.equal((await res.json()).slug, good);
  } finally {
    const made = await prisma.event.findMany({ where: { titleEn: `Slug ${tag}` }, select: { id: true } });
    await prisma.auditLog.deleteMany({ where: { resourceId: { in: made.map((e) => e.id) } } });
    await prisma.event.deleteMany({ where: { id: { in: made.map((e) => e.id) } } });
  }
});

// ── storage ──
async function photoEvent() {
  const event = await prisma.event.create({ data: { slug: `${tag}-photos-${randomUUID().slice(0, 8)}`, titleEn: `Photos ${tag}`, titleEs: "Fotos", eventDate: new Date(Date.now() - 864e5), location: "x", createdBy: "check", status: "draft" } });
  const add = (approved: boolean) => {
    const area = approved ? "photos" : "photos-pending", id = randomUUID();
    const key = `${area}/${event.id}/${id}.webp`, thumbKey = `${area}/${event.id}/${id}-t.webp`;
    return prisma.eventPhoto.create({ data: { eventId: event.id, key, thumbKey, url: `${STORAGE_ENV.R2_PUBLIC_URL}/${key}`, thumbUrl: `${STORAGE_ENV.R2_PUBLIC_URL}/${thumbKey}`, approved, uploadedBy: "uploader@check.example" } });
  };
  return { event, pending: await add(false), approved: await add(true) };
}
const post = (base: string, path: string, cookie: string, body: string, method = "POST") =>
  fetch(`${base}${path}`, { method, headers: { cookie, "content-type": "application/json" }, body, redirect: "manual" });

test("production build: pending photos reach the admin only through presigned addresses", async () => {
  const { event, pending, approved } = await photoEvent();
  try {
    const page = await get(`/admin/events/${event.id}/photos`, president);
    const html = await page.text();
    assert.equal(page.status, 200, `${page.status}\n${serverLog.slice(-1500)}`);
    notBroken(html, "photos");
    const api = await (await get(`/api/admin/events/${event.id}/photos`, president)).text();
    for (const [where, text] of [["page", html], ["api", api]] as const) {
      assert.ok(!text.includes(pending.key) && !text.includes(pending.thumbKey!), `${where}: no storage address or key for a pending photo`);
      assert.ok(text.includes(`/photos/${pending.id}/image?size=thumb`), `${where}: our route`);
      assert.ok(text.includes(approved.thumbUrl!), `${where}: approved photos keep their public address`);
      assert.ok(!text.includes("uploader@check.example"), where);
    }
    const path = `/api/admin/events/${event.id}/photos/${pending.id}/image?size=thumb`;
    const res = await get(path, president);
    assert.equal(res.status, 302, serverLog.slice(-1500));
    assert.equal(res.headers.get("cache-control"), "private, no-store");
    const to = new URL(res.headers.get("location")!);
    assert.notEqual(to.host, new URL(STORAGE_ENV.R2_PUBLIC_URL).host, "never the public domain");
    // the storage API addresses the bucket as a subdomain of the account's endpoint
    assert.equal(to.host, `${STORAGE_ENV.R2_BUCKET_NAME}.${new URL(readR2Config(STORAGE_ENV).endpoint).host}`, "the storage API");
    assert.equal(to.pathname, `/${pending.thumbKey}`);
    assert.ok(to.searchParams.get("X-Amz-Signature") && to.searchParams.get("X-Amz-Expires") === "120");
    const out = await get(path, "");
    assert.ok(out.status === 401 && !out.headers.get("location"), "signed out");
  } finally {
    await prisma.event.delete({ where: { id: event.id } });
  }
});

test("production build: flyer error reports need an event editor, are small and limited, and log codes only", async () => {
  const path = `/api/admin/events/${randomUUID()}/flyers/client-error`;
  const secret = "JANEDOE-FILE-CONTENTS";
  try {
    const report = (cookie: string, body: object | string) => post(BASE, path, cookie, typeof body === "string" ? body : JSON.stringify(body));
    assert.equal((await report("", { step: "upload", code: "network" })).status, 401);
    const member = await boardPerson("BOARD_MEMBER_AT_LARGE", ".flyers");
    assert.equal((await report(member, { step: "upload", code: "network" })).status, 403);
    assert.equal((await report(president, { step: "upload", code: "storage_refused", storageCode: "AccessDenied", httpStatus: 403, message: secret, file: secret })).status, 204);
    assert.equal((await report(president, `%PDF ${secret} not json`)).status, 204);
    assert.equal((await report(president, JSON.stringify({ step: "upload", pad: secret.repeat(100) }))).status, 413);
    await new Promise((r) => setTimeout(r, 200));
    assert.match(serverLog, /\[flyers\] upload failed[\s\S]{0,300}storage_refused \(AccessDenied\)/);
    assert.ok(!serverLog.includes(secret), "nothing the browser wrote is logged");
    let last = 0;
    for (let i = 0; i < CLIENT_REPORT_LIMIT.max; i++) last = (await report(president, { step: "upload", code: "network" })).status;
    assert.equal(last, 429);
  } finally {
    await prisma.appSetting.deleteMany({ where: { key: { startsWith: `${RATE_LIMIT_PREFIX}flyer-client-error.`, }, OR: patients.map((id) => ({ key: { endsWith: id } })) } });
  }
});

test("production build: with no storage settings, pages work and only storage actions answer 503", async () => {
  const port = PORT + 1, base = `http://localhost:${port}`;
  const none = Object.fromEntries(Object.keys(STORAGE_ENV).map((k) => [k, ""])); // blank, so .env.local can't fill them
  let log = "";
  const second = spawn("npx", ["next", "start", "-p", String(port)], { env: { ...process.env, ...PHONE_ENV, ...none, AUTH0_BASE_URL: base, PORT: String(port) }, stdio: ["ignore", "pipe", "pipe"], detached: true });
  second.stdout!.on("data", (d) => (log += d));
  second.stderr!.on("data", (d) => (log += d));
  const { event, pending } = await photoEvent();
  try {
    const until = Date.now() + 60_000;
    for (;;) {
      try { await fetch(`${base}/`, { redirect: "manual" }); break; } catch { /* not up yet */ }
      assert.ok(Date.now() < until, `second server did not come up:\n${log}`);
      await new Promise((r) => setTimeout(r, 500));
    }
    for (const path of ["/", "/events", "/gallery", "/privacy"]) assert.equal((await fetch(`${base}${path}`, { redirect: "manual" })).status, 200, `${path}\n${log.slice(-1500)}`);
    for (const path of [`/admin/events/${event.id}/photos`, `/admin/patients/${houseId}`]) assert.equal((await fetch(`${base}${path}`, { headers: { cookie: president }, redirect: "manual" })).status, 200, `${path}\n${log.slice(-1500)}`);
    const api = `/api/admin/events/${event.id}`;
    assert.equal((await fetch(`${base}${api}/photos/${pending.id}/image`, { headers: { cookie: president }, redirect: "manual" })).status, 503);
    assert.equal((await post(base, `${api}/photos/presign`, president, JSON.stringify({ files: [] }))).status, 503);
    assert.equal((await post(base, `${api}/photos/${pending.id}`, president, JSON.stringify({ approved: true }), "PATCH")).status, 503);
    assert.equal((await post(base, `${api}/photos/${pending.id}`, president, JSON.stringify({ caption: "still works" }), "PATCH")).status, 200);
    assert.equal((await post(base, `${api}/flyers/presign`, president, JSON.stringify({ files: [] }))).status, 503);
    assert.equal((await post(base, `${api}/flyers`, president, JSON.stringify({ flyerEnAlt: "alt text only" }))).status, 200);
    assert.equal((await prisma.eventPhoto.findUniqueOrThrow({ where: { id: pending.id } })).approved, false, "nothing was changed");
    assert.match(log, /\[r2\] file storage is unavailable[\s\S]*R2_BUCKET_NAME/);
    assert.match(log, /\[r2\] storage unavailable/);
    // delete rules: an editor deletes an unused draft; the rest is canTargetEvents'
    const remove = async (id: string, cookie: string) => (await fetch(`${base}/api/admin/events/${id}`, { method: "DELETE", headers: { cookie }, redirect: "manual" })).status;
    const make = async (status: string) => {
      const e = await prisma.event.create({ data: { slug: `${tag}-del-${randomUUID().slice(0, 8)}`, titleEn: `Del ${tag}`, titleEs: "Del", eventDate: new Date(Date.now() + 864e5), location: "X", status } });
      events.push(e.id);
      return e.id;
    };
    assert.equal(await remove(await make("draft"), secretary), 200, log.slice(-1500));
    const live = await make("published");
    assert.equal(await remove(live, secretary), 403);
    assert.equal(await remove(live, president), 200);
    assert.equal(await prisma.event.count({ where: { id: live } }), 0);
  } finally {
    try { process.kill(-second.pid!, "SIGTERM"); } catch { second.kill("SIGTERM"); }
    await prisma.auditLog.deleteMany({ where: { resourceId: { in: [event.id, pending.id] } } });
    await prisma.event.delete({ where: { id: event.id } });
  }
});

// ── search ──
test("production build: each public page names itself; events added after the build are in the sitemap", async () => {
  const day = 864e5;
  const add = (name: string, data: Record<string, unknown>) =>
    prisma.event.create({
      data: { slug: `${tag}-seo-${name}`, titleEn: `Seo ${name} </script><script>x</script>`, titleEs: `Seo ${name}`, eventDate: new Date(Date.now() + 9 * day), location: "Hall", createdBy: "check", status: "published", ...data },
    });
  const made = [
    await add("next", { flyerEnUrl: `${STORAGE_ENV.R2_PUBLIC_URL}/flyers/seo.jpg` }),
    await add("past", { status: "completed", eventDate: new Date(Date.now() - 9 * day), recapPublishedAt: new Date() }),
    await add("draft", { status: "draft" }),
  ];
  const [next, past, draft] = made;
  const main = `${STORAGE_ENV.R2_PUBLIC_URL}/photos/seo-main.webp`, thumb = `${STORAGE_ENV.R2_PUBLIC_URL}/photos/seo-thumb.webp`;
  await prisma.eventPhoto.create({ data: { eventId: past.id, key: "photos/seo-main.webp", thumbKey: "photos/seo-thumb.webp", url: main, thumbUrl: thumb, approved: true, uploadedBy: "check" } });
  try {
    const page = async (path: string) => {
      const res = await fetch(`${BASE}${path}`, { redirect: "manual" });
      const html = await res.text();
      const tagValue = (re: RegExp) => re.exec(html)?.[1];
      const pathOf = (u: string | undefined) => (u ? new URL(u).pathname : undefined);
      return {
        status: res.status, html,
        title: tagValue(/<title>([^<]*)<\/title>/),
        canonical: pathOf(tagValue(/<link rel="canonical" href="([^"]+)"/)),
        ogUrl: pathOf(tagValue(/<meta property="og:url" content="([^"]+)"/)),
        ogImage: tagValue(/<meta property="og:image" content="([^"]+)"/),
        robots: tagValue(/<meta name="robots" content="([^"]+)"/),
      };
    };
    for (const path of ["/", "/about", "/events", "/gallery", "/resources", "/scholarships", "/get-involved", "/contact", "/register-info", "/legal", "/privacy", "/terms", "/children", `/events/${next.slug}`, `/events/${past.slug}/recap`]) {
      const p = await page(path);
      assert.equal(p.status, 200, `${path}\n${serverLog.slice(-1500)}`);
      assert.deepEqual([p.canonical, p.ogUrl], [path, path], path);
      assert.ok(p.ogImage?.startsWith("http"), `${path}: share image`);
    }
    const ev = await page(`/events/${next.slug}`);
    assert.match(ev.title!, /^Seo next .*\| Hemophilia Outreach of El Paso$/);
    assert.equal(ev.ogImage, next.flyerEnUrl);
    assert.ok(!ev.html.includes("<script>x</script>"), "the title cannot start a script");
    const blocks = Array.from(ev.html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g), (m) => JSON.parse(m[1]));
    assert.equal(blocks.find((b) => b["@type"] === "Event")?.name, next.titleEn);
    assert.ok(blocks.some((b) => b["@type"] === "NGO"));
    const recap = await page(`/events/${past.slug}/recap`);
    assert.match(recap.title!, /^Recap: /);
    assert.equal((await page(`/events/${draft.slug}`)).status, 404);
    assert.match((await page("/unsubscribe")).robots!, /noindex/);
    assert.match((await page("/")).html, /<h1[\s>]/);

    const gallery = await page("/gallery");
    assert.ok(gallery.html.includes(thumb) && !gallery.html.includes(main), "covers are thumbnails");

    const robotsTxt = await (await fetch(`${BASE}/robots.txt`)).text();
    for (const line of ["Allow: /api/sanity-image/", "Allow: /api/events", "Disallow: /api/*"]) assert.ok(robotsTxt.includes(line), line);
    const xml = await (await fetch(`${BASE}/sitemap.xml`)).text();
    const paths = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), (m) => new URL(m[1]).pathname);
    for (const p of [`/events/${next.slug}`, `/events/${past.slug}`, `/events/${past.slug}/recap`, "/gallery", "/privacy"]) assert.ok(paths.includes(p), `sitemap lacks ${p}`);
    assert.ok(!paths.includes(`/events/${draft.slug}`) && !paths.includes(`/events/${next.slug}/recap`));
    assert.ok(xml.includes(next.updatedAt.toISOString()), "the event's real change date");
    assert.ok(!/changefreq|priority/.test(xml));
  } finally {
    await prisma.event.deleteMany({ where: { id: { in: made.map((e) => e.id) } } });
  }
});

// ── static: a server module may only render a client component, never call or read a client module's other exports ──
const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(n) ? [p] : []; });
const isClient = (src: string) => /^\s*(?:(?:\/\/[^\n]*|\/\*[\s\S]*?\*\/)\s*)*["']use client["']/.test(src);

test("production build: Admin → Call list for a Member at Large holds no phone number; nothing without the pledge or with the dialer off", async () => {
  const atLarge = await boardPerson("BOARD_MEMBER_AT_LARGE");
  const me = (await prisma.patient.findFirstOrThrow({ where: { email: `${tag}.board_member_at_large@${domain}` } })).id;
  const family = `Listed${tag}`, digits = "9155550177";
  const home = await prisma.patient.create({
    data: {
      email: null, role: "patient", source: "web", reviewStatus: "approved", familySize: 3, statedDiagnoses: ["hemophilia_a"], primaryDiagnoses: ["hemophilia_a"],
      contactProfile: { create: { firstName: family, lastName: "Household", phone: `+1${digits}` } },
      consentRecords: { create: [{ type: "data_and_contact", granted: true, textVersion: "v3", method: "web" }] },
    },
  });
  patients.push(home.id);
  const event = await prisma.event.create({ data: { slug: `${tag}-calls`, titleEn: `Open ${tag}`, titleEs: `Abierto ${tag}`, eventDate: new Date(Date.now() + 10 * 864e5), location: "Hall", status: "published", category: "FAMILY_SUPPORT" } });
  await prisma.invitation.create({ data: { eventId: event.id, patientId: home.id, tokenHash: `${tag}-calls`, status: "pending" } });
  const coordinator = await boardPerson("EVENTS_COORDINATOR");
  const flag = await saveFlag("phone_dialer");
  const page = async (cookie: string) => {
    const res = await get(`/admin/call-list?event=${event.id}`, cookie);
    const html = await res.text();
    notBroken(html, "call-list");
    for (const form of [digits, "915-555-0177", "(915) 555-0177", "555-0177"]) assert.ok(!html.includes(form), `the page holds the number (${form})`);
    // the organization's own name (logo alt text) is the one place a condition word belongs
    assert.ok(!/hemophilia|willebrand|diagnos/i.test(html.replace(/<head>[\s\S]*?<\/head>/, "").replaceAll("Hemophilia Outreach of El Paso", "")), "no health information");
    return { status: res.status, html };
  };
  try {
    await setFlag("phone_dialer", true);
    const unsigned = await page(atLarge);
    assert.equal(unsigned.status, 200, serverLog.slice(-1500));
    assert.ok(unsigned.html.includes("Sign the confidentiality pledge before calling.") && unsigned.html.includes('href="/admin/my-phone"') && !unsigned.html.includes(family), "no pledge: no names");

    await prisma.confidentialityPledge.create({ data: { patientId: me, version: PLEDGE_VERSION, language: "en", signedName: "At Large", personName: `AtLarge ${tag}` } });
    const shown = await page(atLarge);
    assert.ok(shown.html.includes(family) && shown.html.includes(`Open ${tag}`) && shown.html.includes("Call only from this page."), "the family is listed");
    assert.ok(shown.html.includes('href="/admin/call-list"'), "in the menu");
    assert.ok((await prisma.auditLog.count({ where: { patientId: me, action: "CALL_LIST_VIEWED", resourceId: event.id } })) >= 1);

    await setFlag("phone_dialer", false);
    const off = await page(atLarge);
    assert.ok(off.html.includes("Calls from the website are switched off.") && !off.html.includes(family), "switched off: no names");

    await setFlag("phone_dialer", true);
    assert.ok(!(await page(coordinator)).html.includes(family), "no dialer permission: no page");
  } finally {
    await restoreFlag("phone_dialer", flag);
    await prisma.event.delete({ where: { id: event.id } });
  }
});

test("production build: the household record offers the President a general call, and no panel while the dialer is off", async () => {
  const who = await prisma.patient.findFirstOrThrow({ where: { email: `${tag}.president@${domain}` }, select: { id: true } });
  if (!(await prisma.confidentialityPledge.findFirst({ where: { patientId: who.id, version: PLEDGE_VERSION, voidedAt: null } }))) {
    await prisma.confidentialityPledge.create({ data: { patientId: who.id, version: PLEDGE_VERSION, language: "en", signedName: "President", personName: `President ${tag}` } });
  }
  const flag = await saveFlag("phone_dialer");
  const page = async () => {
    // the page's language follows the record, which an earlier test may have changed
    await prisma.patient.update({ where: { id: who.id }, data: { boardLanguage: "en" } });
    const res = await get(`/admin/patients/${houseId}`, president);
    const html = await res.text();
    assert.equal(res.status, 200, serverLog.slice(-1500));
    notBroken(html, "patients/[id] with the call panel");
    return html;
  };
  try {
    await setFlag("phone_dialer", true);
    const on = await page();
    assert.ok(on.includes("Call this family") && on.includes("Reason for the call") && on.includes("Choose a reason…"), "the panel");
    assert.ok(on.indexOf("Call this family") < on.indexOf("<form"), "above the edit form");
    await setFlag("phone_dialer", false);
    const off = await page();
    assert.ok(!off.includes("Call this family") && !off.includes("Reason for the call"), "switched off: no panel");
  } finally { await restoreFlag("phone_dialer", flag); }
});

test("no server module calls or reads a value exported from a \"use client\" module", () => {
  const files = walk("src");
  const text = new Map(files.map((f) => [f, readFileSync(f, "utf8")]));
  const clientFiles = new Set(files.filter((f) => isClient(text.get(f)!)));
  const resolve = (spec: string, from: string) => {
    const base = spec.startsWith("@/") ? `src/${spec.slice(2)}` : spec.startsWith(".") ? join(from, "..", spec) : null;
    if (!base) return null;
    return [".tsx", ".ts", "/index.tsx", "/index.ts"].map((e) => base + e).find((p) => text.has(p)) ?? null;
  };
  const bad: string[] = [];
  for (const [f, src] of Array.from(text.entries())) {
    if (clientFiles.has(f)) continue;
    for (const m of Array.from(src.matchAll(/import\s+(?!type\b)([^;]*?)\s+from\s+["']([^"']+)["']/g))) {
      const target = resolve(m[2], f);
      if (!target || !clientFiles.has(target)) continue;
      const names = Array.from(m[1].matchAll(/(?:\{([^}]*)\}|^([A-Za-z_$][\w$]*))/g)).flatMap((x) => (x[1] ? x[1].split(",") : [x[2]])).map((n) => n.trim()).filter((n) => n && !n.startsWith("type "));
      for (const raw of names) {
        const name = raw.split(/\s+as\s+/).pop()!.trim();
        if (/^use[A-Z]/.test(name)) continue; // hooks only run inside client trees (e.g. Footer, rendered by a client layout)
        const rest = src.replace(m[0], "");
        // allowed: <Name .../> (a component). Not allowed: Name( ... ), Name.x
        if (new RegExp(`(?<![<\\w.])${name}\\s*\\(`).test(rest) || new RegExp(`(?<![<\\w.])${name}\\.[A-Za-z]`).test(rest)) bad.push(`${f} uses ${name} from ${target}`);
      }
    }
  }
  assert.deepEqual(bad, [], "move these helpers into a module without \"use client\"");
});

test("production build: saving a language stores it, and both admin switchers then show the page's language", async () => {
  const who = await prisma.patient.findFirstOrThrow({ where: { email: `${tag}.president@${domain}` }, select: { id: true } });
  const save = (language: string) => fetch(`${BASE}/api/admin/my-language`, { method: "PUT", headers: { cookie: president, "Content-Type": "application/json" }, body: JSON.stringify({ language }) });
  // twice each way, ending where it started
  for (const [language, action] of [["es", "Cambiar a English"], ["en", "Switch to Español"], ["es", "Cambiar a English"]]) {
    assert.equal((await save(language)).status, 200);
    assert.equal((await prisma.patient.findUniqueOrThrow({ where: { id: who.id } })).boardLanguage, language);
    // the record decides, whatever this browser's cookie says
    const res = await get("/admin/dashboard", `${president}; locale=${language === "es" ? "en" : "es"}`);
    const html = await res.text();
    assert.equal(res.status, 200);
    notBroken(html, `dashboard in ${language}`);
    assert.ok(html.includes(`<html lang="${language}"`), language);
    const buttons = html.match(/<button[^>]*aria-label="(?:Cambiar a English|Switch to Español)"[^>]*>[\s\S]*?<\/button>/g) ?? [];
    assert.equal(buttons.length, 2, "desktop sidebar and mobile bar");
    for (const b of buttons) {
      assert.ok(b.includes(`aria-label="${action}"`) && b.includes(`title="${action}"`), b);
      assert.equal(b.replace(/<[^>]+>/g, ""), language);
    }
  }
  assert.equal((await save("fr")).status, 400);
});

