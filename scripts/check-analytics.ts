/**
 * Analytics privacy rules. Run: npm run check:analytics   (pure, no DB, no browser, nothing is sent)
 *  - only the listed public pages are reported, as origin + path; personal links, /portal, /admin and /api never are
 *  - every page under src/app/(public) is classified here, so a new page must be decided on
 *  - custom events: only the listed names, property keys and values, from a listed page, with the flag on
 *  - only lib/analytics.ts and SiteAnalytics.tsx import Vercel's package; the server track() is banned
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, sep } from "node:path";
import { test } from "node:test";
import {
  ANALYTICS_EVENTS, ANALYTICS_PAGES, MAX_EVENT_PROPERTIES, allowedEvent, isAnalyticsPage, planEvent,
  sanitizeAnalyticsEvent, sanitizeAnalyticsUrl, trackEvent, type AnalyticsEvent,
} from "../src/lib/analytics";

const ORIGIN = "https://hemoelpaso.org";
const TOKEN = "Zm9vYmFyMTIzNDU2Nzg5MGFiY2RlZg";

/** Public-layout pages that must NEVER be reported. */
const NEVER = [
  "/[...slug]", "/access-denied", "/confirm/[token]", "/no-household", "/portal", "/portal/confirm-email/[token]",
  "/rsvp/[token]", "/unsubscribe",
];

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : [p]; });

test("every page in the public layout is either reported or deliberately not", () => {
  const root = "src/app/(public)";
  const pages = walk(root).filter((f) => /[\\/]page\.tsx$/.test(f))
    .map((f) => "/" + f.slice(root.length + 1).split(sep).slice(0, -1).join("/"));
  assert.deepEqual(pages.sort(), [...ANALYTICS_PAGES, ...NEVER].sort(),
    "a page was added or removed: list it in ANALYTICS_PAGES (lib/analytics.ts) or in NEVER (this file)");
  assert.deepEqual(ANALYTICS_PAGES.filter((p) => NEVER.includes(p)), []);
});

test("listed pages are reported as origin + path: every query string and hash is dropped", () => {
  for (const page of ANALYTICS_PAGES) {
    const path = page.replace("[slug]", "winter-2026");
    assert.equal(sanitizeAnalyticsUrl(ORIGIN + path), ORIGIN + path, path);
    for (const extra of ["?lang=es", "?lang=en&q=maria", "?token=abc", "?event=cm1&mode=phone", "?email=a%40b.org", "#a@b.org", "?x=1#y"]) {
      assert.equal(sanitizeAnalyticsUrl(ORIGIN + path + extra), ORIGIN + path, path + extra);
    }
  }
  assert.equal(sanitizeAnalyticsUrl("https://user:secret@hemoelpaso.org/about"), `${ORIGIN}/about`);
});

test("personal links, the family page, admin, API and unknown addresses are never reported", () => {
  const never = [
    `/confirm/${TOKEN}`, `/confirm/${TOKEN}?lang=es`, "/confirm", `/portal/confirm-email/${TOKEN}`, "/portal", "/portal/", "/portal?x=1",
    `/rsvp/${TOKEN}`, "/rsvp/abc123?lang=es", "/rsvp", "/unsubscribe", "/unsubscribe?token=x", "/no-household", "/access-denied?reason=error",
    "/admin", "/admin/dashboard", "/admin/studio", "/api/events", "/api/checkin-qr/abc",
    "/definitely-not-a-page", "/About", "/Confirm/abc", "/about/extra", "/events/Not_A_Slug", "/events/a%40b.org", "/events/x/recap/y",
    `/events/${"a".repeat(81)}`, "/events/../confirm/abc", "//confirm/abc",
  ];
  for (const path of never) assert.equal(sanitizeAnalyticsUrl(ORIGIN + path), null, path);
  for (const raw of ["", "not a url", "/about", "file:///about", "javascript:alert(1)"]) assert.equal(sanitizeAnalyticsUrl(raw), null, raw);
  for (const page of NEVER) assert.ok(!isAnalyticsPage(page.replace(/\[[^\]]*\]/g, "abc")) || page === "/[...slug]", page);
});

test("event allow-list: names, keys and values", () => {
  assert.deepEqual(allowedEvent("register_info_submitted", undefined), { name: "register_info_submitted", data: {} });
  assert.deepEqual(allowedEvent("language_switched", { to: "es" }), { name: "language_switched", data: { to: "es" } });
  assert.deepEqual(allowedEvent("rsvp_submitted", { source: "public" }), { name: "rsvp_submitted", data: { source: "public" } });
  const bad: [unknown, unknown][] = [
    ["page_hack", {}], ["toString", {}], ["__proto__", {}], [undefined, {}], [42, {}],
    ["language_switched", undefined], ["language_switched", {}], ["language_switched", { to: "fr" }], ["language_switched", { to: "" }],
    ["language_switched", { to: 1 }], ["language_switched", { to: null }], ["language_switched", { to: { v: "es" } }],
    ["language_switched", { to: "es", email: "a@b.org" }], ["language_switched", { from: "en" }], ["language_switched", ["es"]],
    ["language_switched", "es"], ["register_info_submitted", { note: "hemophilia" }], ["rsvp_submitted", { source: "Maria Lopez" }],
  ];
  for (const [name, data] of bad) assert.equal(allowedEvent(name, data), null, JSON.stringify([name, data]));
  for (const [name, rules] of Object.entries(ANALYTICS_EVENTS)) {
    assert.ok(Object.keys(rules).length <= MAX_EVENT_PROPERTIES, `${name}: more properties than the plan accepts`);
    for (const values of Object.values(rules as Record<string, readonly string[]>)) {
      assert.ok(values.length > 0 && values.every((v) => v.length > 0 && v.length <= 255), name);
    }
  }
});

test("beforeSend: page views and events from other pages are dropped; events are checked again", () => {
  const view = (path: string) => sanitizeAnalyticsEvent({ type: "pageview" as const, url: ORIGIN + path });
  assert.deepEqual(view("/events?lang=es"), { type: "pageview", url: `${ORIGIN}/events` });
  assert.equal(view(`/confirm/${TOKEN}`), null);
  const event = (path: string, payload?: unknown) => sanitizeAnalyticsEvent({ type: "event" as const, url: ORIGIN + path, payload } as { type: "event"; url: string });
  assert.deepEqual(event("/about?x=1", { name: "language_switched", data: { to: "es" } }),
    { type: "event", url: `${ORIGIN}/about`, payload: { name: "language_switched", data: { to: "es" } } });
  assert.ok(event("/register-info", { name: "register_info_submitted" }));
  assert.equal(event("/about", { name: "language_switched", data: { to: "es", name: "Maria" } }), null);
  assert.equal(event("/about", { name: "custom", data: {} }), null);
  assert.equal(event("/about", null), null);
  assert.equal(event("/portal", { name: "language_switched", data: { to: "es" } }), null);
});

test("trackEvent sends only when switched on, from a listed page, with an allowed event", () => {
  const ok: AnalyticsEvent = { name: "language_switched", to: "es" };
  assert.deepEqual(planEvent(ok, `${ORIGIN}/about`, true), { name: "language_switched", data: { to: "es" } });
  assert.equal(planEvent(ok, `${ORIGIN}/about`, false), null);
  assert.equal(planEvent(ok, `${ORIGIN}/portal`, true), null);
  assert.equal(planEvent({ ...ok, extra: "x" } as unknown as AnalyticsEvent, `${ORIGIN}/about`, true), null);

  const calls: unknown[] = [];
  const g = globalThis as unknown as { window?: unknown };
  const before = process.env.NEXT_PUBLIC_ANALYTICS_CUSTOM_EVENTS;
  const at = (path: string) => { g.window = { location: { href: ORIGIN + path }, va: (...a: unknown[]) => calls.push(a) }; };
  try {
    process.env.NEXT_PUBLIC_ANALYTICS_CUSTOM_EVENTS = "true";
    at("/about"); trackEvent(ok);
    assert.equal(calls.length, 1);
    assert.deepEqual(JSON.parse(JSON.stringify(calls[0])), ["event", { name: "language_switched", data: { to: "es" } }]);
    for (const path of [`/rsvp/${TOKEN}`, `/confirm/${TOKEN}`, "/portal", "/admin/dashboard", "/unsubscribe"]) { at(path); trackEvent(ok); }
    process.env.NEXT_PUBLIC_ANALYTICS_CUSTOM_EVENTS = "false"; at("/about"); trackEvent(ok);
    delete process.env.NEXT_PUBLIC_ANALYTICS_CUSTOM_EVENTS; trackEvent(ok);
    assert.equal(calls.length, 1, "nothing else was sent");
  } finally {
    delete g.window;
    if (before === undefined) delete process.env.NEXT_PUBLIC_ANALYTICS_CUSTOM_EVENTS;
    else process.env.NEXT_PUBLIC_ANALYTICS_CUSTOM_EVENTS = before;
  }
});

const sources = ["src", "scripts"].flatMap(walk).filter((f) => /\.(ts|tsx|js|jsx|mjs|cjs)$/.test(f))
  .map((f) => ({ file: f.split(sep).join("/"), text: readFileSync(f, "utf8") }))
  .filter((s) => s.file !== "scripts/check-analytics.ts"); // this file spells out the banned imports
/** Module names in `from "x"`, `import "x"`, `import("x")` and `require("x")`. */
const imported = (text: string) =>
  Array.from(text.matchAll(/(?:\bfrom\s*["']|\bimport\s*["']|\b(?:import|require)\s*\(\s*["'`])(@vercel\/analytics[^"'`]*)["'`]/g), (m) => m[1]);

test("the package is imported in two places only, and the server track() nowhere", () => {
  const allowed: Record<string, string[]> = {
    "src/lib/analytics.ts": ["@vercel/analytics"],
    "src/components/analytics/SiteAnalytics.tsx": ["@vercel/analytics/next"],
  };
  const found: Record<string, string[]> = {};
  for (const { file, text } of sources) {
    const mods = imported(text);
    if (mods.length) found[file] = mods;
  }
  assert.deepEqual(found, allowed);
  assert.deepEqual(sources.filter((s) => /\bwindow\.va\b/.test(s.text)).map((s) => s.file), []);
  // the scan itself catches every spelling of the banned import
  for (const line of [`import { track } from "@vercel/analytics/server";`, `await import('@vercel/analytics/server')`, `require("@vercel/analytics/server")`]) {
    assert.deepEqual(imported(line), ["@vercel/analytics/server"], line);
  }
});

test("wiring: beforeSend is the sanitizer, mounted in the public layout only; personal-link pages track nothing", () => {
  const site = readFileSync("src/components/analytics/SiteAnalytics.tsx", "utf8");
  assert.ok(site.includes("<Analytics beforeSend={sanitizeAnalyticsEvent} />"));
  assert.deepEqual(sources.filter((s) => s.text.includes("<SiteAnalytics")).map((s) => s.file).filter((f) => f.startsWith("src/")), ["src/app/(public)/layout.tsx"]);
  const personal = /^src\/(components\/(rsvp\/RsvpPanel|household\/ConfirmForm)\.tsx|app\/\(public\)\/(portal|confirm|rsvp|unsubscribe|no-household|access-denied)\/)/;
  assert.deepEqual(sources.filter((s) => personal.test(s.file) && /trackEvent|\btrack\(/.test(s.text)).map((s) => s.file), []);
});
