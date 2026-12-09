/**
 * Analytics privacy rules. Run: npm run check:analytics   (pure, no DB, no browser, nothing is sent)
 *  - only the listed public pages are reported, as origin + path; personal links, /portal, /admin and /api never are
 *  - every page under src/app/(public) is classified here, so a new page must be decided on
 *  - custom events: only the listed names, property keys and values, from a listed page, and only while BOTH the
 *    "analytics_events" toggle and NEXT_PUBLIC_ANALYTICS_CUSTOM_EVENTS are on; an event page's events only from that page
 *  - every event has its cases here and is emitted from exactly one file
 *  - only lib/analytics.ts and SiteAnalytics.tsx import Vercel's package; the server track() is banned
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, sep } from "node:path";
import { test } from "node:test";
import {
  ANALYTICS_EVENTS, ANALYTICS_PAGES, MAX_EVENT_PROPERTIES, allowedEvent, customEventsOn, isAnalyticsPage, isOwnPhoneLink,
  planEvent, sanitizeAnalyticsEvent, sanitizeAnalyticsUrl, setAnalyticsEventsToggle, trackEvent, type AnalyticsEvent,
} from "../src/lib/analytics";
import { SITE_PHONE } from "../src/lib/site";

const ORIGIN = "https://hemoelpaso.org";
const TOKEN = "Zm9vYmFyMTIzNDU2Nzg5MGFiY2RlZg";

/** Public-layout pages that must NEVER be reported. */
const NEVER = [
  "/[...slug]", "/access-denied", "/sign-in", "/confirm/[token]", "/no-household", "/portal", "/portal/confirm-email/[token]",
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

type Data = Record<string, unknown>;
/** For each event: where it can happen, one good example, and values that must be refused. */
const CASES: Record<keyof typeof ANALYTICS_EVENTS, { page: string; ok: Data; bad: Data[] }> = {
  registration_started: { page: "/register-info", ok: { lang: "es" }, bad: [{ lang: "fr" }, { lang: "es", mode: "phone" }, { lang: "es", event: "winter-2026" }] },
  registration_submitted: { page: "/register-info", ok: { lang: "en" }, bad: [{ lang: "Maria" }, { lang: "en", diagnosis: "hemophilia_a" }, { diagnosis: "hemophilia_a" }] },
  rsvp_opened: { page: "/events/winter-2026", ok: { event: "winter-2026" }, bad: [{ event: "Winter 2026" }, { event: "a@b.org" }, { event: "" }, { event: "a".repeat(81) }, { event: 12 }, { event: "winter-2026", name: "Maria" }] },
  rsvp_submitted: { page: "/events/winter-2026", ok: { event: "winter-2026", type: "link_sent" }, bad: [{ event: "winter-2026", type: "virtual" }, { event: "winter-2026", type: "in_person" }, { event: "winter-2026" }, { type: "rsvp" }, { event: "Winter", type: "rsvp" }] },
  contact_submitted: { page: "/contact", ok: { lang: "es" }, bad: [{ lang: "es", reason: "family" }, { reason: "family" }, { message: "hello" }] },
  language_switched: { page: "/about", ok: { from: "en", to: "es" }, bad: [{ from: "en", to: "fr" }, { to: "es" }, { from: "en", to: "es", page: "/about" }] },
  announcement_clicked: { page: "/about", ok: { key: "conference:hfa-symposium-2027" }, bad: [{ key: "conference:c1:2027-03-01" }, { key: "page:/contact" }, { key: "event:" }, { key: "event:A B" }, { key: "winter-2026" }, { key: "https://example.org" }, { key: "3f2a9c1e-77aa" }] },
  conference_register_clicked: { page: "/resources", ok: { conference: "hfa-symposium-2027" }, bad: [{ conference: "" }, { conference: "https://example.org/register" }, { conference: "HFA Symposium" }] },
  flyer_downloaded: { page: "/events/winter-2026", ok: { event: "winter-2026", lang: "es" }, bad: [{ event: "winter-2026", lang: "pdf" }, { event: "winter-2026" }, { event: "https://media.example/f.jpg", lang: "es" }] },
  phone_tapped: { page: "/contact", ok: {}, bad: [{ phone: SITE_PHONE.e164 }, { number: "9155550100" }, { place: "footer" }] },
};
const names = Object.keys(CASES) as (keyof typeof CASES)[];

test("exactly the planned events exist, each with at most two properties; there is no donation event", () => {
  assert.deepEqual(Object.keys(ANALYTICS_EVENTS).sort(), [
    "announcement_clicked", "conference_register_clicked", "contact_submitted", "flyer_downloaded", "language_switched",
    "phone_tapped", "registration_started", "registration_submitted", "rsvp_opened", "rsvp_submitted",
  ]);
  assert.deepEqual(names.slice().sort(), Object.keys(ANALYTICS_EVENTS).sort(), "every event needs its cases");
  for (const [name, rules] of Object.entries(ANALYTICS_EVENTS)) {
    assert.ok(name.length <= 255 && Object.keys(rules).length <= MAX_EVENT_PROPERTIES, `${name}: more properties than the plan accepts`);
  }
});

test("event allow-list: names, keys and values", () => {
  for (const name of names) {
    const { ok, bad } = CASES[name];
    assert.deepEqual(allowedEvent(name, ok), { name, data: ok }, name);
    for (const data of bad) assert.equal(allowedEvent(name, data), null, `${name} ${JSON.stringify(data)}`);
    if (Object.keys(ok).length) assert.equal(allowedEvent(name, {}), null, `${name} without its properties`);
    assert.equal(allowedEvent(name, { ...ok, extra: "x" }), null, `${name} with an extra property`);
  }
  assert.ok(allowedEvent("phone_tapped", undefined));
  assert.ok(allowedEvent("rsvp_submitted", { event: "winter-2026", type: "rsvp" }) && allowedEvent("rsvp_submitted", { event: "winter-2026", type: "request" }));
  assert.ok(allowedEvent("announcement_clicked", { key: "event:winter-2026" }));
  for (const [name, data] of [
    ["page_hack", {}], ["donate_clicked", {}], ["register_info_submitted", {}], ["toString", {}], ["__proto__", {}], [undefined, {}], [42, {}],
    ["language_switched", ["en", "es"]], ["language_switched", "es"], ["language_switched", { from: "en", to: { v: "es" } }],
  ] as [unknown, unknown][]) assert.equal(allowedEvent(name, data), null, JSON.stringify([name, data]));
});

const withSwitches = (setting: string | undefined, toggle: boolean, run: () => void) => {
  const before = process.env.NEXT_PUBLIC_ANALYTICS_CUSTOM_EVENTS;
  try {
    if (setting === undefined) delete process.env.NEXT_PUBLIC_ANALYTICS_CUSTOM_EVENTS;
    else process.env.NEXT_PUBLIC_ANALYTICS_CUSTOM_EVENTS = setting;
    setAnalyticsEventsToggle(toggle);
    run();
  } finally {
    setAnalyticsEventsToggle(false);
    if (before === undefined) delete process.env.NEXT_PUBLIC_ANALYTICS_CUSTOM_EVENTS;
    else process.env.NEXT_PUBLIC_ANALYTICS_CUSTOM_EVENTS = before;
  }
};
const OFF: [string | undefined, boolean][] = [[undefined, false], [undefined, true], ["false", true], ["TRUE", true], ["1", true], ["true", false]];

test("two switches: events are on only with the setting AND the toggle", () => {
  withSwitches("true", true, () => assert.equal(customEventsOn(), true));
  for (const [setting, toggle] of OFF) withSwitches(setting, toggle, () => assert.equal(customEventsOn(), false, `${setting} ${toggle}`));
  assert.equal(customEventsOn(), false, "off until the page says otherwise");
});

test("beforeSend: page views from listed pages only; events need both switches, a listed page and the allow-list", () => {
  const view = (path: string) => sanitizeAnalyticsEvent({ type: "pageview" as const, url: ORIGIN + path });
  assert.deepEqual(view("/events?lang=es"), { type: "pageview", url: `${ORIGIN}/events` }, "page views don't depend on the switches");
  assert.equal(view(`/confirm/${TOKEN}`), null);
  const event = (path: string, payload?: unknown) => sanitizeAnalyticsEvent({ type: "event" as const, url: ORIGIN + path, payload } as { type: "event"; url: string });
  withSwitches("true", true, () => {
    for (const name of names) {
      const { page, ok, bad } = CASES[name];
      assert.deepEqual(event(`${page}?x=1`, { name, data: ok }), { type: "event", url: ORIGIN + page, payload: { name, data: ok } }, name);
      assert.equal(event(page, { name, data: bad[0] }), null, `${name} bad data`);
      for (const away of ["/portal", `/rsvp/${TOKEN}`, `/confirm/${TOKEN}`, "/unsubscribe", "/admin/dashboard"]) assert.equal(event(away, { name, data: ok }), null, `${name} on ${away}`);
    }
    assert.equal(event("/about", { name: "custom", data: {} }), null);
    assert.equal(event("/about", null), null);
    assert.equal(event("/events/other-event", { name: "rsvp_opened", data: { event: "winter-2026" } }), null);
  });
  for (const [setting, toggle] of OFF) {
    withSwitches(setting, toggle, () => {
      for (const name of names) assert.equal(event(CASES[name].page, { name, data: CASES[name].ok }), null, `${name} ${setting} ${toggle}`);
      assert.equal(event("/about"), null);
      assert.ok(view("/about"));
    });
  }
});

test("an event page's events are sent only from that event's page or recap", () => {
  const e: AnalyticsEvent = { name: "flyer_downloaded", event: "winter-2026", lang: "en" };
  for (const path of ["/events/winter-2026", "/events/winter-2026/recap", "/events/winter-2026?from=portal"]) assert.ok(planEvent(e, ORIGIN + path, true), path);
  for (const path of ["/", "/events", "/events/winter-2027", "/events/winter-2026-b", "/resources"]) assert.equal(planEvent(e, ORIGIN + path, true), null, path);
});

test("trackEvent sends each event only when both switches are on and the page allows it", () => {
  const calls: unknown[] = [];
  const g = globalThis as unknown as { window?: unknown };
  const at = (path: string) => { g.window = { location: { href: ORIGIN + path }, va: (...a: unknown[]) => calls.push(a) }; };
  const send = (name: keyof typeof CASES) => trackEvent({ name, ...CASES[name].ok } as AnalyticsEvent);
  try {
    withSwitches("true", true, () => {
      for (const name of names) {
        calls.length = 0;
        at(CASES[name].page); send(name);
        const data = Object.keys(CASES[name].ok).length ? { name, data: CASES[name].ok } : { name };
        assert.deepEqual(JSON.parse(JSON.stringify(calls)), [["event", data]], name);
        calls.length = 0;
        for (const away of [`/rsvp/${TOKEN}`, `/confirm/${TOKEN}`, "/portal", "/admin/dashboard", "/unsubscribe", "/nowhere"]) { at(away); send(name); }
        assert.equal(calls.length, 0, `${name} away from listed pages`);
      }
    });
    for (const [setting, toggle] of OFF) {
      withSwitches(setting, toggle, () => { for (const name of names) { at(CASES[name].page); send(name); } });
    }
    assert.equal(calls.length, 0, "nothing was sent with a switch off");
  } finally {
    delete g.window;
  }
});

test("phone taps: only HOEP's own numbers", () => {
  const own = [SITE_PHONE.e164, "+19155550100"];
  for (const href of [SITE_PHONE.tel, "tel:9155397353", "tel:915-539-7353", "TEL:+1 (915) 539-7353", "tel:+19155397353;ext=2", "tel:+19155550100"]) assert.ok(isOwnPhoneLink(href, own), href);
  for (const href of ["tel:+19155217602", "tel:(915) 215-4000", "tel:911", "tel:7353", "tel:", "tel:+529155397353", "sms:+19155397353", "https://example.org/9155397353", "mailto:a@b.org", "", null, undefined]) {
    assert.equal(isOwnPhoneLink(href, own), false, String(href));
  }
  assert.equal(isOwnPhoneLink("tel:", [""]), false);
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

/** The one file each event is emitted from. */
const EMITTERS: Record<keyof typeof ANALYTICS_EVENTS, string> = {
  registration_started: "src/components/register-info/RegisterInfoForm.tsx",
  registration_submitted: "src/components/register-info/RegisterInfoForm.tsx",
  rsvp_opened: "src/components/rsvp/RsvpModal.tsx",
  rsvp_submitted: "src/components/rsvp/RsvpModal.tsx",
  contact_submitted: "src/components/contact/ContactForm.tsx",
  language_switched: "src/components/LanguageSwitcher.tsx",
  announcement_clicked: "src/components/announcements/AnnouncementCard.tsx",
  conference_register_clicked: "src/components/sanity/ConferenceListBlock.tsx",
  flyer_downloaded: "src/components/events/FlyerPreview.tsx",
  phone_tapped: "src/components/analytics/SiteAnalytics.tsx",
};
const file = (f: string) => readFileSync(f, "utf8");

test("every event is emitted, from its own file only, and nothing else calls trackEvent", () => {
  const app = sources.filter((s) => s.file.startsWith("src/") && s.file !== "src/lib/analytics.ts");
  for (const name of names) assert.deepEqual(app.filter((s) => s.text.includes(`name: "${name}"`)).map((s) => s.file), [EMITTERS[name]], name);
  assert.deepEqual(app.filter((s) => /\btrackEvent\(/.test(s.text)).map((s) => s.file).sort(), Array.from(new Set(Object.values(EMITTERS))).sort());
  for (const f of Array.from(new Set(Object.values(EMITTERS)))) {
    for (const m of Array.from(file(f).matchAll(/trackEvent\(\{([^}]*)\}\)/g))) {
      assert.ok(!/reason|diagnos|email|firstName|lastName|message|eventId|token|mode|attendanceType/i.test(m[1]), `${f}: ${m[1]}`);
    }
  }
});

test("where each event fires", () => {
  const form = file(EMITTERS.registration_started);
  assert.match(form, /onChange=\{\(\) => \{[\s\S]{0,300}if \(started\.current\) return;\s*started\.current = true;\s*trackEvent\(\{ name: "registration_started"/);
  assert.match(form, /if \(res\.ok\) \{\s*trackEvent\(\{ name: "registration_submitted", lang: locale \}\)/);
  assert.match(file(EMITTERS.contact_submitted), /if \(res\.ok\) \{\s*trackEvent\(\{ name: "contact_submitted"/);
  const modal = file(EMITTERS.rsvp_opened);
  assert.match(modal, /setOpen\(true\); trackEvent\(\{ name: "rsvp_opened", event: eventSlug \}\)/);
  assert.match(modal, /type: data\.outcome === "rsvp" \? "rsvp" : "request"/);
  assert.match(modal, /if \(res\.ok\) \{ trackEvent\(\{ name: "rsvp_submitted", event: eventSlug, type: "link_sent" \}\)/);
  const flyer = file(EMITTERS.flyer_downloaded);
  const download = flyer.indexOf("const download = async"), call = flyer.indexOf('name: "flyer_downloaded"');
  assert.ok(call > download && call < flyer.indexOf("window.open(target", download), "inside download(), which only the download buttons call");
  assert.equal(flyer.match(/\bdownload\(/g)?.length, 2);
  const fullSize = flyer.slice(flyer.lastIndexOf("<a", flyer.indexOf("{t.fullSize}")), flyer.indexOf("{t.fullSize}"));
  assert.ok(!/onClick|download/.test(fullSize), "Full size is not a download");
  const events = file("src/components/events/event-page/EventPageContent.tsx");
  assert.equal(events.match(/eventSlug=\{event\.slug\}/g)?.length, 2, "the published event's own web address");
  assert.match(file(EMITTERS.conference_register_clicked), /\{register && \([\s\S]{0,200}name: "conference_register_clicked", conference: c\.slug/);
});

test("wiring: both switches reach the page; beforeSend is the sanitizer; personal-link pages track nothing", () => {
  const site = file("src/components/analytics/SiteAnalytics.tsx");
  assert.ok(site.includes("<Analytics beforeSend={sanitizeAnalyticsEvent} />"));
  assert.ok(site.includes("setAnalyticsEventsToggle(customEvents)"));
  const layout = file("src/app/(public)/layout.tsx");
  assert.match(layout, /customEvents=\{await isFeatureEnabled\("analytics_events"\)\}/);
  assert.match(layout, /ownPhones=\{\[SITE_PHONE\.e164, settings\.phone\.e164\]\}/);
  assert.deepEqual(sources.filter((s) => s.text.includes("<SiteAnalytics")).map((s) => s.file).filter((f) => f.startsWith("src/")), ["src/app/(public)/layout.tsx"]);
  const personal = /^src\/(components\/(rsvp\/RsvpPanel|household\/ConfirmForm)\.tsx|app\/\(public\)\/(portal|confirm|rsvp|unsubscribe|no-household|access-denied|sign-in)\/)/;
  assert.deepEqual(sources.filter((s) => personal.test(s.file) && /trackEvent|\btrack\(/.test(s.text)).map((s) => s.file), []);
});
