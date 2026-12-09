/**
 * The sign-in code gate. Run: npm run check:signin-gate   (db-guard refuses production; DEV database, rows are deleted after)
 *  - config: observe by default, enforce only when asked; defaults of every cap; social buttons = Google only unless listed
 *  - decide(): org refusal, unknown, known vs pass, caps, per-address limits (known 3/h 5/d, pass 5/h 10/d)
 *  - /api/internal/signin-email: bearer auth, test type, observe vs enforce, pass sends (3 then none), language order,
 *    identical answers for known and unknown, no code / address in the console, EmailLog, events or responses
 *  - /api/signin/pass: honeypot (fake success), Turnstile, per-IP and per-address limits, identical for known and unknown,
 *    the hint cookie is encrypted + httpOnly + never in a URL; login params take the email from the cookie ONLY
 *  - retention (30 days / expired passes) and the "nothing sent for a day" alert
 */
import "./_load-env";
import "./_react-global";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test, after, before } from "node:test";
import { NextRequest } from "next/server";
import { prisma } from "../src/lib/db";
import { gateMode, signinLimits, socialProviders, PASS_SENDS } from "../src/lib/signin/config";
import { bearerMatches, hmacOf, normalizeAddress, open, seal } from "../src/lib/signin/keys";
import { HINT_COOKIE, openHint, sealHint } from "../src/lib/signin/hint";
import { safeReturnTo, signInPath } from "../src/lib/signin/return-to";
import { decide, handleSigninEmail, parseGateBody } from "../src/lib/signin/gate";
import { handlePassRequest } from "../src/lib/signin/pass";
import { checkSigninGateHealth, gateLooksBroken } from "../src/lib/signin/health";
import { loginAuthParams } from "../src/lib/auth0-login-params";
import { BOARD_LOGIN_HREF, BOARD_STATE, boardSignInRefused } from "../src/lib/signin/board";
import { purgeSigninRecords } from "../src/lib/retention";
import { clearEmailOutbox, emailOutbox } from "../src/lib/email/send";
import { ESSENTIAL_EMAIL_KINDS } from "../src/lib/email/policy";
import { emailDomain } from "../src/lib/site";

const tag = `sg${Date.now()}`;
const D = "example.org";
const addr = (n: string) => `${tag}.${n}@${D}`;
const SECRET = "test-gate-secret";
const env0 = { ...process.env };
const hmacs = new Set<string>();
const patients: string[] = [];
const realFetch = globalThis.fetch;
const logs: string[] = [];
const spies = (["log", "info", "warn", "error"] as const).map((m) => {
  const orig = console[m];
  console[m] = (...a: unknown[]) => { logs.push(a.map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join(" ")); };
  return () => { console[m] = orig; };
});

before(() => {
  Object.assign(process.env, { SIGNIN_GATE_SECRET: SECRET, SIGNIN_HMAC_KEY: "k".repeat(32), SIGNIN_COOKIE_KEY: "ab".repeat(32) });
  for (const k of Object.keys(process.env)) if (/^SIGNIN_(CAP|KNOWN|PASS)_/.test(k) || k === "SIGNIN_GATE_MODE" || k === "SIGNIN_SOCIAL_PROVIDERS") delete process.env[k];
  delete process.env.TURNSTILE_SECRET_KEY;
});
after(async () => {
  spies.forEach((u) => u());
  globalThis.fetch = realFetch;
  Object.assign(process.env, env0);
  const h = Array.from(hmacs);
  await prisma.signinCodeEvent.deleteMany({ where: { emailHmac: { in: h } } });
  await prisma.signinPass.deleteMany({ where: { emailHmac: { in: h } } });
  await prisma.userIdentity.deleteMany({ where: { email: { startsWith: tag } } });
  await prisma.patient.deleteMany({ where: { id: { in: patients } } });
  await prisma.$disconnect();
});

const hm = (email: string) => { const h = hmacOf("email", email); hmacs.add(h); return h; };
const gateReq = (body: unknown, auth: string | null = `Bearer ${SECRET}`) =>
  new NextRequest("http://localhost/api/internal/signin-email", { method: "POST", headers: { "content-type": "application/json", ...(auth ? { authorization: auth } : {}) }, body: JSON.stringify(body) });
const gate = (to: string, extra: Record<string, unknown> = {}) => handleSigninEmail(gateReq({ to, code: "123456", messageType: "passwordless_email", locale: "en", ip: "203.0.113.9", ...extra }));
const passReq = (body: unknown, ip = "198.51.100.7") =>
  new NextRequest("http://localhost/api/signin/pass", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": ip }, body: JSON.stringify(body) });
const events = (email: string) => prisma.signinCodeEvent.findMany({ where: { emailHmac: hmacOf("email", email) }, orderBy: { createdAt: "asc" } });
const mkPass = async (email: string, o: { sendsLeft?: number; lang?: string; minutes?: number } = {}) =>
  prisma.signinPass.create({ data: { emailHmac: hm(email), lang: o.lang ?? "en", ipHash: "x", sendsLeft: o.sendsLeft ?? 3, expiresAt: new Date(Date.now() + (o.minutes ?? 15) * 60_000) } });
async function mkHousehold(email: string, lang = "en") {
  const p = await prisma.patient.create({ data: { email, role: "patient", source: "web", preferredLanguage: lang, contactProfile: { create: { firstName: "T", lastName: tag, phone: "9155550100" } } } });
  patients.push(p.id);
  return p;
}

// ── config and pure rules ───────────────────────────────────────────────────────────────────────────
test("config: observe unless enforce is asked for; defaults; Google-only buttons unless others are listed", () => {
  assert.equal(gateMode({}), "observe");
  for (const v of ["", "on", "true", "ENFORCEX"]) assert.equal(gateMode({ SIGNIN_GATE_MODE: v }), "observe");
  assert.equal(gateMode({ SIGNIN_GATE_MODE: " Enforce " }), "enforce");
  assert.deepEqual(signinLimits({}), { capKnownDaily: 300, capPassDaily: 100, knownPerHour: 3, knownPerDay: 5, passPerHour: 5, passPerDay: 10, passIpPerHour: 10, passAddrPerHour: 5 });
  assert.equal(signinLimits({ SIGNIN_KNOWN_PER_HOUR: "x" }).knownPerHour, 3);
  assert.deepEqual(socialProviders({}), ["google-oauth2"]);
  assert.deepEqual(socialProviders({ SIGNIN_SOCIAL_PROVIDERS: "facebook, nonsense,apple" }), ["apple", "facebook"]);
  assert.deepEqual(socialProviders({ SIGNIN_SOCIAL_PROVIDERS: "nonsense" }), ["google-oauth2"]);
});

test("decide(): every rule and limit", () => {
  const lim = signinLimits({});
  const z = { dayAll: 0, hour: 0, day: 0 };
  const f = (o: Partial<{ org: boolean; known: boolean; usablePass: boolean }> = {}, counts = z) => decide({ org: false, known: false, usablePass: false, counts, ...o }, lim);
  assert.deepEqual(f(), { send: false, outcome: "unknown" });
  assert.deepEqual(f({ org: true, known: true, usablePass: true }), { send: false, outcome: "unknown" }, "org domain: never");
  assert.deepEqual(f({ known: true }), { send: true, kind: "known", outcome: "sent" });
  assert.deepEqual(f({ usablePass: true }), { send: true, kind: "pass", outcome: "sent_pass" });
  assert.deepEqual(f({ known: true, usablePass: true }), { send: true, kind: "pass", outcome: "sent_pass" }, "a known address with a pass counts as a pass send");
  // known without a pass: 3/hour, 5/day
  assert.equal(f({ known: true }, { ...z, hour: 2 }).send, true);
  assert.deepEqual(f({ known: true }, { ...z, hour: 3 }), { send: false, outcome: "limited" });
  assert.equal(f({ known: true }, { ...z, hour: 1, day: 4 }).send, true);
  assert.deepEqual(f({ known: true }, { ...z, day: 5 }), { send: false, outcome: "limited" });
  // pass sends: 5/hour, 10/day
  assert.equal(f({ usablePass: true }, { ...z, hour: 4 }).send, true);
  assert.deepEqual(f({ usablePass: true }, { ...z, hour: 5 }), { send: false, outcome: "limited" });
  assert.equal(f({ usablePass: true }, { ...z, day: 9 }).send, true);
  assert.deepEqual(f({ usablePass: true }, { ...z, day: 10 }), { send: false, outcome: "limited" });
  // global caps, separate per kind
  assert.deepEqual(f({ known: true }, { ...z, dayAll: 300 }), { send: false, outcome: "capped" });
  assert.equal(f({ known: true }, { ...z, dayAll: 299 }).send, true);
  assert.deepEqual(f({ usablePass: true }, { ...z, dayAll: 100 }), { send: false, outcome: "capped" });
  assert.equal(f({ usablePass: true }, { ...z, dayAll: 99 }).send, true);
  assert.deepEqual(f({ known: true }, { dayAll: 300, hour: 9, day: 9 }), { send: false, outcome: "capped" }, "capped is checked before the address limits");
  assert.deepEqual(f({}, { dayAll: 999, hour: 9, day: 9 }), { send: false, outcome: "unknown" }, "unknown never reveals a cap");
});

test("keys, hint cookie, return path, request body", () => {
  assert.equal(hmacOf("email", "a@b.co"), hmacOf("email", "a@b.co"));
  assert.notEqual(hmacOf("email", "a@b.co"), hmacOf("ip", "a@b.co"));
  assert.ok(!hmacOf("email", "a@b.co").includes("b.co"));
  assert.equal(normalizeAddress("  Pat@Example.ORG "), "pat@example.org");
  for (const bad of ["", "no-at", "a@b", "a b@c.de", "<x>@y.zz", 5, null]) assert.equal(normalizeAddress(bad), "");
  assert.ok(bearerMatches("Bearer abc", "abc"));
  for (const [h, s] of [["Bearer abd", "abc"], ["abc", "abc"], [null, "abc"], ["Bearer ", "abc"], ["Bearer abc", undefined], ["Bearer abc", ""]] as const) assert.equal(bearerMatches(h, s), false, String(h));
  const sealed = sealHint("pat@example.org");
  assert.ok(!sealed.includes("pat") && !sealed.includes("example"), "encrypted");
  assert.equal(openHint(sealed), "pat@example.org");
  assert.equal(openHint(sealed, Date.now() + 11 * 60_000), null, "expires after 10 minutes");
  assert.equal(openHint(sealed.slice(0, -2) + "xx"), null, "tampered");
  assert.equal(openHint(undefined), null);
  assert.equal(open(seal("x")), "x");
  assert.equal(safeReturnTo("/portal/dashboard?x=1"), "/portal/dashboard?x=1");
  for (const bad of ["/admin", "//evil.com", "https://evil.com", "/portal//x", "/portalx", "/portal\\x", undefined, 4, "/portal\n"]) assert.equal(safeReturnTo(bad), "/portal", String(bad));
  assert.equal(signInPath("/admin"), "/sign-in?returnTo=%2Fportal");
  assert.equal(signInPath("/portal", { prompt: true }), "/sign-in?returnTo=%2Fportal&prompt=login");
  assert.equal(parseGateBody({ to: "a@b.co", code: "12", messageType: "x" }), null, "short code");
  assert.equal(parseGateBody({ to: "a@b.co", code: "123456" }), null, "no type");
  assert.equal(parseGateBody({ to: "a@b.co", code: "123 456", messageType: "x" }), null);
  assert.equal(parseGateBody({ to: "a@b.co", messageType: "test", test: true })?.test, true, "a test needs no code");
  assert.equal(parseGateBody({ to: "a@b.co", code: "123456", messageType: "test_email" })?.test, true);
  assert.ok(ESSENTIAL_EMAIL_KINDS.has("SIGNIN_CODE"));
});

test("login params: the email comes from the hint ONLY; social needs an enabled provider; nothing else leaks in", () => {
  const social = ["google-oauth2"];
  assert.deepEqual(loginAuthParams(null, "en"), { ui_locales: "en" });
  assert.deepEqual(loginAuthParams(null, undefined, { hintEmail: "pat@example.org" }), { connection: "email", login_hint: "pat@example.org" });
  assert.deepEqual(loginAuthParams(null, undefined, { connection: "google-oauth2", socialAllowed: social }), { connection: "google-oauth2" });
  assert.deepEqual(loginAuthParams(null, undefined, { connection: "facebook", socialAllowed: social }), {}, "not enabled: no button, no connection");
  assert.deepEqual(loginAuthParams(null, undefined, { connection: "email", socialAllowed: social }), {}, "connection=email from a URL is never honored");
  assert.deepEqual(loginAuthParams(null, undefined, { connection: "google-oauth2", socialAllowed: social, hintEmail: "p@e.org" }), { connection: "google-oauth2" }, "a button beats a stale hint");
  assert.deepEqual(loginAuthParams(null, undefined, { hintEmail: "no-at-sign" }), {});
  const src = readFileSync("src/app/api/auth/[auth0]/route.ts", "utf8");
  assert.ok(src.includes("openHint(req.cookies.get(HINT_COOKIE)") && src.includes("maxAge: 0"), "the route reads the cookie and clears it");
  assert.ok(!/searchParams\.get\(["'](login_hint|email)["']\)/.test(src), "no email from the query");
});

test("board link: straight to Google; a personal account gets no session and is told why; the family button is unchanged", () => {
  const board = { [BOARD_STATE]: true };
  const org = { sub: "google-oauth2|1", email: "pres@hemoelpaso.org", email_verified: true };
  assert.equal(boardSignInRefused(board, org, "hemoelpaso.org"), false);
  for (const user of [
    { ...org, email: "someone@gmail.com" }, { ...org, email: "x@mail.hemoelpaso.org" }, { ...org, email_verified: false },
    { ...org, sub: "email|2" }, {},
  ]) assert.equal(boardSignInRefused(board, user, "hemoelpaso.org"), true, JSON.stringify(user));
  for (const state of [{}, undefined, { [BOARD_STATE]: "true" }]) assert.equal(boardSignInRefused(state, { ...org, email: "someone@gmail.com" }, "hemoelpaso.org"), false, "families are untouched");
  const route = readFileSync("src/app/api/auth/[auth0]/route.ts", "utf8");
  assert.ok(route.includes('board ? "google-oauth2"') && route.includes("return undefined") && route.includes("boardSignInRefused("));
  assert.ok(!/\bhd:/.test(route), "hd is not sent: it would have to be fixed on the whole connection");
  const form = readFileSync("src/app/(public)/sign-in/SignInForm.tsx", "utf8");
  assert.ok(form.includes("<GoogleSignInButton href={socialHref(c)}") && form.includes("BOARD_LOGIN_HREF"));
  assert.equal(BOARD_LOGIN_HREF, "/api/auth/login?board=1");
  const button = readFileSync("src/components/auth/GoogleSignInButton.tsx", "utf8");
  for (const s of ["Sign in with Google", "Iniciar sesión con Google", "/brand/google-g.svg", "#747775", "#1F1F1F"]) assert.ok(button.includes(s), s);
  assert.ok(!/https?:\/\//.test(readFileSync("public/brand/google-g.svg", "utf8").replace(/http:\/\/www\.w3\.org\/[^"]*/g, "")), "the logo loads nothing from elsewhere");
});

// ── the send-time gate ───────────────────────────────────────────────────────────────────────────────
test("gate: bearer secret, bad bodies, test type sends nothing", async () => {
  clearEmailOutbox();
  assert.equal((await gate(addr("a"), {})).status, 200);
  assert.equal((await handleSigninEmail(gateReq({ to: addr("a"), code: "123456", messageType: "x" }, null))).status, 401);
  assert.equal((await handleSigninEmail(gateReq({ to: addr("a"), code: "123456", messageType: "x" }, "Bearer wrong"))).status, 401);
  delete process.env.SIGNIN_GATE_SECRET;
  assert.equal((await handleSigninEmail(gateReq({ to: addr("a"), code: "123456", messageType: "x" }, "Bearer "))).status, 401, "no configured secret: nobody gets in");
  process.env.SIGNIN_GATE_SECRET = SECRET;
  assert.equal((await handleSigninEmail(gateReq({ nonsense: 1 }))).status, 400);
  clearEmailOutbox();
  const t = await gate(addr("test"), { test: true, code: "" });
  assert.equal(t.status, 200);
  assert.equal(emailOutbox().length, 0, "test: nothing sent");
  assert.equal((await events(addr("test"))).length, 0);
});

test("gate: org addresses are refused, in enforce and (as would_unknown) in observe", async () => {
  const org = `board@${emailDomain()}`;
  process.env.SIGNIN_GATE_MODE = "enforce";
  clearEmailOutbox();
  assert.equal((await gate(org)).status, 200);
  assert.equal(emailOutbox().length, 0);
  assert.deepEqual((await events(org)).map((e) => e.outcome), ["unknown"]);
  process.env.SIGNIN_GATE_MODE = "observe";
  assert.equal((await gate(org)).status, 200);
  assert.equal(emailOutbox().length, 1, "observe sends every code");
  assert.deepEqual((await events(org)).map((e) => e.outcome), ["unknown", "would_unknown"]);
  hm(org);
});

test("gate (enforce): known sends in its language, unknown is dropped, and both answer the same", async () => {
  process.env.SIGNIN_GATE_MODE = "enforce";
  const known = addr("known"), stranger = addr("stranger"), es = addr("es");
  await mkHousehold(known); await mkHousehold(es, "es");
  hm(known); hm(stranger); hm(es);
  clearEmailOutbox();
  const a = await gate(known), b = await gate(stranger);
  assert.equal(a.status, b.status);
  assert.deepEqual(await a.json(), await b.json(), "no enumeration");
  assert.equal(emailOutbox().length, 1);
  assert.equal(emailOutbox()[0].to, known);
  assert.equal(emailOutbox()[0].kind, "SIGNIN_CODE");
  assert.equal(emailOutbox()[0].subject, "Your HOEP sign-in code");
  assert.ok(emailOutbox()[0].html.includes("Your code is") && emailOutbox()[0].html.includes("123456") && emailOutbox()[0].html.includes("It expires soon. If you didn&#x27;t ask for it, you can ignore this email."));
  assert.deepEqual((await events(known)).map((e) => e.outcome), ["sent"]);
  assert.deepEqual((await events(stranger)).map((e) => e.outcome), ["unknown"]);
  await gate(es, { locale: "en" });
  const m = emailOutbox()[1];
  assert.equal(m.subject, "Su código para iniciar sesión en HOEP");
  assert.ok(m.html.includes("Su código es") && m.html.includes("Vence pronto. Si usted no lo pidió, ignore este correo."));
});

test("gate (enforce): known without a pass is limited to 3/hour; capped globally", async () => {
  process.env.SIGNIN_GATE_MODE = "enforce";
  const e = addr("lim");
  await mkHousehold(e); hm(e);
  clearEmailOutbox();
  for (let i = 0; i < 5; i++) assert.equal((await gate(e)).status, 200, "always 200");
  assert.equal(emailOutbox().length, 3);
  assert.deepEqual((await events(e)).map((x) => x.outcome), ["sent", "sent", "sent", "limited", "limited"]);
  process.env.SIGNIN_CAP_KNOWN_DAILY = "0";
  const c = addr("cap");
  await mkHousehold(c); hm(c);
  assert.equal((await gate(c)).status, 200);
  assert.deepEqual((await events(c)).map((x) => x.outcome), ["capped"]);
  delete process.env.SIGNIN_CAP_KNOWN_DAILY;
});

test("gate (enforce): a fresh pass lets an unknown address have 3 codes, language from the pass; expired / empty pass = unknown", async () => {
  process.env.SIGNIN_GATE_MODE = "enforce";
  const e = addr("pass");
  await mkPass(e, { lang: "es" });
  clearEmailOutbox();
  for (let i = 0; i < PASS_SENDS + 1; i++) assert.equal((await gate(e, { locale: "en" })).status, 200);
  assert.equal(emailOutbox().length, PASS_SENDS);
  assert.equal(emailOutbox()[0].subject, "Su código para iniciar sesión en HOEP", "the pass language beats Auth0's locale");
  assert.deepEqual((await events(e)).map((x) => x.outcome), ["sent_pass", "sent_pass", "sent_pass", "unknown"]);
  assert.equal((await prisma.signinPass.findUniqueOrThrow({ where: { emailHmac: hm(e) } })).sendsLeft, 0);
  const old = addr("old");
  await mkPass(old, { minutes: -1 });
  clearEmailOutbox();
  await gate(old);
  assert.equal(emailOutbox().length, 0);
  assert.deepEqual((await events(old)).map((x) => x.outcome), ["unknown"]);
  // locale is the last resort
  const loc = addr("loc");
  await mkHousehold(loc); hm(loc);
  await prisma.patient.updateMany({ where: { email: loc }, data: { preferredLanguage: "xx" } });
  clearEmailOutbox();
  await gate(loc, { locale: "es-MX" });
  assert.equal(emailOutbox()[0].subject, "Su código para iniciar sesión en HOEP");
});

test("gate (enforce): pass sends are limited 5/hour per address, and capped separately from known sends", async () => {
  process.env.SIGNIN_GATE_MODE = "enforce";
  const e = addr("pl");
  clearEmailOutbox();
  for (let i = 0; i < 7; i++) { await mkPass(e).catch(() => prisma.signinPass.update({ where: { emailHmac: hm(e) }, data: { sendsLeft: 3, expiresAt: new Date(Date.now() + 9e5) } })); await prisma.signinPass.update({ where: { emailHmac: hm(e) }, data: { sendsLeft: 3 } }); await gate(e); }
  assert.deepEqual((await events(e)).map((x) => x.outcome), ["sent_pass", "sent_pass", "sent_pass", "sent_pass", "sent_pass", "limited", "limited"]);
  process.env.SIGNIN_CAP_PASS_DAILY = "0";
  const c = addr("pcap");
  await mkPass(c);
  await gate(c);
  assert.deepEqual((await events(c)).map((x) => x.outcome), ["capped"]);
  assert.equal((await prisma.signinPass.findUniqueOrThrow({ where: { emailHmac: hm(c) } })).sendsLeft, 3, "a refused send keeps the pass");
  delete process.env.SIGNIN_CAP_PASS_DAILY;
});

test("gate (observe): every code is sent; the log says what enforce would have done", async () => {
  process.env.SIGNIN_GATE_MODE = "observe";
  const known = addr("ok"), stranger = addr("nobody");
  await mkHousehold(known); hm(known); hm(stranger);
  clearEmailOutbox();
  for (let i = 0; i < 4; i++) await gate(known);
  await gate(stranger);
  assert.equal(emailOutbox().length, 5, "nothing dropped");
  assert.deepEqual((await events(known)).map((x) => x.outcome), ["would_sent", "would_sent", "would_sent", "would_limited"]);
  assert.deepEqual((await events(stranger)).map((x) => x.outcome), ["would_unknown"]);
  const p = addr("opass");
  await mkPass(p);
  for (let i = 0; i < 4; i++) await gate(p);
  assert.deepEqual((await events(p)).map((x) => x.outcome), ["would_sent_pass", "would_sent_pass", "would_sent_pass", "would_unknown"]);
});

// ── the sign-in page's endpoint ─────────────────────────────────────────────────────────────────────
test("pass: honeypot gets a fake success and nothing else; known and unknown answer the same; the cookie is private", async () => {
  const known = addr("pk"), stranger = addr("ps");
  await mkHousehold(known); hm(known); hm(stranger);
  const bot = await handlePassRequest(passReq({ email: addr("bot"), website: "http://spam", turnstileToken: "x" }));
  assert.equal(bot.status, 200);
  assert.equal(bot.cookies.get(HINT_COOKIE), undefined, "no cookie for a bot");
  assert.equal(await prisma.signinPass.count({ where: { emailHmac: hm(addr("bot")) } }), 0, "no pass for a bot");
  assert.deepEqual((await events(addr("bot"))).map((x) => x.outcome), ["honeypot"]);

  const a = await handlePassRequest(passReq({ email: known, returnTo: "/portal", lang: "es" }, "198.51.100.1"));
  const b = await handlePassRequest(passReq({ email: stranger, returnTo: "/portal", lang: "es" }, "198.51.100.2"));
  assert.equal(a.status, 200); assert.equal(b.status, 200);
  const ja = await a.json(), jb = await b.json();
  assert.deepEqual(ja, jb, "identical for known and unknown");
  assert.deepEqual(ja, { ok: true, redirect: "/api/auth/login?returnTo=%2Fportal" });
  assert.deepEqual(await bot.json(), ja, "the bot's fake success looks the same");
  for (const r of [a, b]) {
    const c = r.cookies.get(HINT_COOKIE)!;
    assert.ok(c.value && !c.value.includes("example") && !c.value.includes(tag), "encrypted");
    const header = r.headers.get("set-cookie")!;
    assert.ok(/HttpOnly/i.test(header) && /SameSite=lax/i.test(header) && /Path=\/api\/auth\/login/i.test(header) && /Max-Age=600/i.test(header));
    assert.ok(!(r.headers.get("location") ?? "").includes("@"));
  }
  assert.equal(openHint(a.cookies.get(HINT_COOKIE)!.value), known);
  const row = await prisma.signinPass.findUniqueOrThrow({ where: { emailHmac: hm(stranger) } });
  assert.equal(row.sendsLeft, PASS_SENDS);
  assert.equal(row.lang, "es");
  assert.ok(row.expiresAt.getTime() - Date.now() <= 15 * 60_000 && row.expiresAt.getTime() - Date.now() > 14 * 60_000);
  assert.equal(JSON.stringify(row).includes(tag), false, "the row holds no readable address");
  // prompt=login and a hostile returnTo
  const p = await (await handlePassRequest(passReq({ email: known, returnTo: "https://evil.example", prompt: "login" }, "198.51.100.3"))).json();
  assert.equal(p.redirect, "/api/auth/login?returnTo=%2Fportal&prompt=login");
  assert.equal((await handlePassRequest(passReq({ email: "nope" }))).status, 400);
});

test("pass: Turnstile failure is refused and logged; per-IP and per-address limits", async () => {
  process.env.TURNSTILE_SECRET_KEY = "s";
  globalThis.fetch = (async (url: unknown, init?: unknown) => String(url).includes("turnstile") ? new Response(JSON.stringify({ success: false }), { status: 200 }) : realFetch(url as never, init as never)) as typeof fetch;
  const e = addr("cf");
  hm(e);
  const r = await handlePassRequest(passReq({ email: e, turnstileToken: "bad" }));
  assert.equal(r.status, 400);
  assert.deepEqual(await r.json(), { error: "captcha_failed" });
  assert.equal(await prisma.signinPass.count({ where: { emailHmac: hm(e) } }), 0);
  assert.deepEqual((await events(e)).map((x) => x.outcome), ["captcha_failed"]);
  globalThis.fetch = (async (url: unknown, init?: unknown) => String(url).includes("turnstile") ? new Response(JSON.stringify({ success: true }), { status: 200 }) : realFetch(url as never, init as never)) as typeof fetch;
  assert.equal((await handlePassRequest(passReq({ email: e, turnstileToken: "good" }, "198.51.100.50"))).status, 200);
  globalThis.fetch = realFetch;
  delete process.env.TURNSTILE_SECRET_KEY;

  const one = addr("addrlim");
  hm(one);
  const codes: number[] = [];
  for (let i = 0; i < 7; i++) codes.push((await handlePassRequest(passReq({ email: one }, `198.51.100.${100 + i}`))).status);
  assert.deepEqual(codes, [200, 200, 200, 200, 200, 429, 429], "5 per address per hour");
  for (let i = 0; i < 12; i++) await handlePassRequest(passReq({ email: addr(`ip${i}`) }, "198.51.100.200")).then(() => hm(addr(`ip${i}`)));
  assert.equal((await handlePassRequest(passReq({ email: addr("ip99") }, "198.51.100.200"))).status, 429, "10 per network address per hour");
  hm(addr("ip99"));
});

// ── nothing readable anywhere ────────────────────────────────────────────────────────────────────────
test("no code and no address in any log, email log, event row or response", async () => {
  process.env.SIGNIN_GATE_MODE = "enforce";
  const e = addr("leak");
  await mkHousehold(e); hm(e);
  const CODE = "987654";
  logs.length = 0;
  const bodies: string[] = [];
  for (const r of [await gate(e, { code: CODE }), await gate(addr("leak2"), { code: CODE }), await handleSigninEmail(gateReq({ to: e, code: CODE, messageType: "x" }, "Bearer nope")), await handleSigninEmail(gateReq({ to: e, code: "!", messageType: "x" }))]) bodies.push(await r.text());
  bodies.push(await (await handlePassRequest(passReq({ email: e }, "198.51.100.77"))).text());
  hm(addr("leak2"));
  // a real failure path: the database call throws -> fixed message
  const orig = prisma.signinCodeEvent.create;
  (prisma.signinCodeEvent as unknown as { create: unknown }).create = () => { throw new Error(`boom for ${e} code ${CODE}`); };
  const failed = await gate(addr("leak3"), { code: CODE });
  (prisma.signinCodeEvent as unknown as { create: unknown }).create = orig;
  assert.equal(failed.status, 500);
  assert.deepEqual(await failed.json(), { error: "signin_gate_error" });

  const hay = [...logs, ...bodies];
  for (const needle of [CODE, e, tag, "leak2", "leak3"]) assert.ok(!hay.some((s) => s.includes(needle)), `"${needle}" leaked into a log or response`);
  const emailLogs = await prisma.emailLog.findMany({ where: { templateType: "SIGNIN_CODE" }, orderBy: { sentAt: "desc" }, take: 30 });
  assert.ok(emailLogs.length > 0);
  for (const l of emailLogs) assert.equal(JSON.stringify(l).includes(CODE) || JSON.stringify(l).includes(tag), false);
  assert.ok(emailLogs.every((l) => l.recipient === "" && l.subject === ""), "EmailLog holds no recipient or subject");
  const rows = await prisma.signinCodeEvent.findMany({ where: { emailHmac: { in: Array.from(hmacs) } } });
  for (const r of rows) assert.ok(!JSON.stringify(r).includes(tag) && !JSON.stringify(r).includes(CODE) && /^[0-9a-f]{64}$/.test(r.emailHmac));
  assert.equal(await prisma.auditLog.count({ where: { OR: [{ details: { contains: CODE } }, { details: { contains: tag } }] } }), 0, "nothing in the audit log");
  // the sources never hand the code or address to console / audit
  for (const f of ["gate", "pass", "health", "events", "known"]) {
    const src = readFileSync(`src/lib/signin/${f}.ts`, "utf8");
    assert.ok(!/console\.\w+\([^)]*(body|code|email|\bto\b)/.test(src.replace(/error: e instanceof Error/g, "")), `${f}.ts: console call with request data`);
    assert.ok(!/audit\(/.test(src), `${f}.ts: no audit rows`);
  }
});

// ── retention and the alert ──────────────────────────────────────────────────────────────────────────
test("retention: log 30 days, expired passes; alert only when nothing was sent but people were refused", async () => {
  const e = addr("ret"), h = hm(e);
  const now = new Date();
  await prisma.signinCodeEvent.createMany({ data: [
    { emailHmac: h, ipHash: "x", outcome: "sent", createdAt: new Date(now.getTime() - 31 * 864e5) },
    { emailHmac: h, ipHash: "x", outcome: "sent", createdAt: new Date(now.getTime() - 29 * 864e5) },
  ] });
  await mkPass(e, { minutes: -5 });
  const r = await purgeSigninRecords(now);
  assert.ok(r.signinEvents >= 1 && r.signinPasses >= 1);
  assert.equal((await events(e)).length, 1);
  assert.equal(await prisma.signinPass.count({ where: { emailHmac: h } }), 0);

  assert.equal(gateLooksBroken({ sent: 0, blocked: 3 }), true);
  assert.equal(gateLooksBroken({ sent: 0, blocked: 0 }), false, "a quiet day is not an outage");
  assert.equal(gateLooksBroken({ sent: 1, blocked: 50 }), false);
  // end to end, on a clean slate for the last 24h
  const keep = await prisma.signinCodeEvent.findMany({ where: { createdAt: { gte: new Date(now.getTime() - 864e5) } } });
  await prisma.signinCodeEvent.deleteMany({ where: { id: { in: keep.map((k) => k.id) } } });
  clearEmailOutbox();
  assert.equal(await checkSigninGateHealth(now), false);
  await prisma.signinCodeEvent.create({ data: { emailHmac: h, ipHash: "x", outcome: "unknown" } });
  assert.equal(await checkSigninGateHealth(now), true);
  const box = emailOutbox(); // capture keeps one entry per recipient
  assert.deepEqual(box.map((m) => m.to).sort(), [`president@${emailDomain()}`, `vicepresident@${emailDomain()}`]);
  assert.ok(box.every((m) => !m.html.replace(/president@|vicepresident@/g, "").includes("@") && !m.html.includes(tag)), "one line, no addresses");
  await prisma.signinCodeEvent.create({ data: { emailHmac: h, ipHash: "x", outcome: "would_sent" } });
  clearEmailOutbox();
  assert.equal(await checkSigninGateHealth(now), false, "once codes go out again, no alert");
  await prisma.signinCodeEvent.deleteMany({ where: { emailHmac: h } });
  for (const k of keep) await prisma.signinCodeEvent.create({ data: { emailHmac: k.emailHmac, ipHash: k.ipHash, outcome: k.outcome, createdAt: k.createdAt } });
});
