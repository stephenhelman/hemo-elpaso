/**
 * Search rules. Run: npm run check:seo   (pure, no DB)
 * The pages themselves (canonicals, share images, structured data, robots.txt, the sitemap and cover thumbnails) are
 * checked against a production build by check:admin-pages.
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import robots from "../src/app/robots";
import { ORG_NAME } from "../src/lib/brand";
import { SITE_PHONE, contactEmail } from "../src/lib/site";
import { HOME_TITLE, homeDescription, homeTitle } from "../src/lib/seo/home";
import { organizationJsonLd, serializeJsonLd } from "../src/lib/seo/json-ld";
import { eventMetadata, excerpt, pageMetadata, recapMetadata, type EventMeta } from "../src/lib/seo/metadata";
import { config } from "../src/middleware";

const read = (f: string) => readFileSync(f, "utf8");
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(n) ? [p] : []; });

test("robots.txt: public pages and what they need to render are crawlable; the rest of the API, admin and portal are not", () => {
  const rule = [robots().rules].flat()[0];
  const list = (v: string | string[] | undefined) => [v ?? []].flat();
  // Google's rule: the longest matching pattern wins, and Allow wins a tie.
  const longest = (patterns: string[], path: string) =>
    Math.max(-1, ...patterns.filter((p) => new RegExp(`^${p.split("*").map((s) => s.replace(/[.?+^$()|[\]{}\\]/g, "\\$&")).join(".*")}`).test(path)).map((p) => p.length));
  const allowed = (path: string) => longest(list(rule.allow), path) >= longest(list(rule.disallow), path);
  for (const p of ["/", "/about", "/events/winter-2026", "/api/events", "/api/sanity-image/person/abc?w=400", "/api/sanity-image/sponsor/abc"]) assert.ok(allowed(p), p);
  for (const p of ["/api/rsvp/respond", "/api/contact", "/api/admin/patients", "/api/portal/edit", "/api/checkin-qr/x", "/api/sanity-imagex", "/admin/dashboard", "/portal/confirm-email/x"]) {
    assert.ok(!allowed(p), p);
  }
});

test("structured data cannot end its script tag, and reads back unchanged", () => {
  const nasty = { name: `</script><script>alert(1)</script> <!-- & ${String.fromCharCode(0x2028, 0x2029)}`, list: ["a<b", "c>d"] };
  const out = serializeJsonLd(nasty);
  assert.ok(!/[<>&]/.test(out) && !out.includes(String.fromCharCode(0x2028)) && !out.includes(String.fromCharCode(0x2029)), out);
  assert.deepEqual(JSON.parse(out), nasty);
  const writers = walk("src").filter((f) => read(f).includes("application/ld+json"));
  assert.deepEqual(writers.map((f) => f.replace(/\\/g, "/")), ["src/components/seo/JsonLd.tsx"], "write structured data through <JsonLd>");
});

test("organization: a schema.org NGO with its nonprofit status, EIN, phone and email", () => {
  const o = organizationJsonLd();
  assert.equal(o["@type"], "NGO");
  assert.equal(o.nonprofitStatus, "https://schema.org/Nonprofit501c3");
  assert.match(o.taxID, /^\d{2}-\d{7}$/);
  assert.deepEqual([o.telephone, o.email, o.name], [SITE_PHONE.schema, contactEmail(), ORG_NAME]);
});

const event: EventMeta = {
  slug: "winter-2026", titleEn: "Winter Event", titleEs: "Evento de invierno", descriptionEn: "A gathering.\n\nFor families.", descriptionEs: null,
  eventDate: new Date("2026-12-12T18:00:00Z"), location: "Caesars Ballroom, El Paso",
  flyerEnUrl: "https://media.example/en.jpg", flyerEsUrl: "https://media.example/es.png", flyerEnAlt: "Winter flyer", flyerEsAlt: null,
  recapTitleEn: null, recapTitleEs: null, recapBodyEn: null, recapBodyEs: null, recapPublishedAt: null,
};
const FALLBACK = "https://cdn.example/share.png";
const images = (m: ReturnType<typeof eventMetadata>) => (m.openGraph?.images as { url: string; alt?: string; width?: number }[])[0];

test("a page names itself as canonical and og:url", () => {
  const m = pageMetadata({ lang: "es", path: "/gallery", title: "Fotos", description: "d", image: { url: FALLBACK } });
  assert.equal(m.alternates?.canonical, "/gallery");
  assert.equal(m.openGraph?.url, "/gallery");
  assert.equal(m.openGraph?.locale, "es_MX");
  assert.ok(!m.alternates?.languages, "both languages share one address: no hreflang until they have their own");
});

test("event pages: own title, description, canonical and flyer, in the visitor's language", () => {
  const en = eventMetadata(event, "en", FALLBACK);
  assert.equal(en.title, "Winter Event");
  assert.equal(en.alternates?.canonical, "/events/winter-2026");
  assert.equal(en.openGraph?.url, "/events/winter-2026");
  assert.equal(en.description, "Saturday, December 12, 2026 · Caesars Ballroom, El Paso. A gathering. For families.");
  assert.deepEqual(images(en), { url: event.flyerEnUrl, alt: "Winter flyer" });
  const es = eventMetadata(event, "es", FALLBACK);
  assert.equal(es.title, "Evento de invierno");
  assert.match(es.description!, /diciembre.*A gathering/);
  assert.deepEqual(images(es), { url: event.flyerEsUrl, alt: "Evento de invierno" });
});

test("share image: the other language's flyer when it is the only one; the default for a PDF or no flyer", () => {
  assert.equal(images(eventMetadata({ ...event, flyerEsUrl: null }, "es", FALLBACK)).url, event.flyerEnUrl);
  for (const e of [{ ...event, flyerEnUrl: "https://media.example/en.pdf" }, { ...event, flyerEnUrl: null, flyerEsUrl: null }]) {
    assert.deepEqual(images(eventMetadata(e, "en", FALLBACK)), { url: FALLBACK, alt: "Winter Event", width: 1200, height: 630 });
  }
});

test("recap pages: their own title and canonical, with or without published text", () => {
  const photos = recapMetadata(event, "en", FALLBACK);
  assert.equal(photos.title, "Photos: Winter Event");
  assert.equal(photos.alternates?.canonical, "/events/winter-2026/recap");
  assert.match(photos.description!, /^Photos from Winter Event, Saturday, December 12, 2026/);
  const done = { ...event, recapPublishedAt: new Date(), recapTitleEn: "A warm night", recapBodyEn: "We met.\nWe learned." };
  const recap = recapMetadata(done, "es", FALLBACK);
  assert.equal(recap.title, "Resumen: A warm night");
  assert.equal(recap.description, "We met. We learned.");
  // unpublished recap text is never shown
  assert.ok(!JSON.stringify(recapMetadata({ ...done, recapPublishedAt: null }, "en", FALLBACK)).includes("We met"));
});

test("excerpt: one line, at most the limit, cut between words", () => {
  assert.equal(excerpt("  a\n\n b  "), "a b");
  assert.equal(excerpt(null), "");
  const long = excerpt("word ".repeat(100));
  assert.ok(long.length <= 160 && long.endsWith("word…"), long);
  assert.equal(excerpt("x".repeat(300)).length, 160);
});

test("home title: says what and where; a title written in the Studio wins, the bare organization name does not", () => {
  assert.equal(HOME_TITLE.en, "Hemophilia & Bleeding Disorder Support in El Paso | HOEP");
  for (const lang of ["en", "es"] as const) {
    assert.equal(homeTitle(undefined, lang), HOME_TITLE[lang]);
    assert.equal(homeTitle(ORG_NAME, lang), HOME_TITLE[lang]);
    assert.equal(homeTitle("Our own title", lang), "Our own title");
    assert.ok(homeDescription(undefined, lang).length > 50);
  }
});

test("home H1 holds the eyebrow (organization name) and the headline", () => {
  const hero = read("src/components/sanity/HeroFull.tsx");
  assert.equal(hero.match(/<(motion\.)?h1\b/g)?.length, 1);
  const h1 = hero.slice(hero.indexOf("<h1>"), hero.indexOf("</h1>"));
  assert.ok(h1.includes("{eyebrow}") && h1.includes("<WordSpans"));
});

test("nothing is inherited: the public layout sets no canonical, /events has no layout, unsubscribe is not indexed", () => {
  const layout = read("src/app/(public)/layout.tsx");
  assert.ok(!/canonical|alternates|url: `\$\{site\}`/.test(layout));
  assert.ok(!walk("src/app/(public)/events").some((f) => /layout\.tsx$/.test(f)), "metadata in an /events layout is inherited by every event");
  assert.ok(!walk("src/app/(public)").some((f) => /languages:\s*\{/.test(read(f))));
  assert.match(read("src/app/(public)/unsubscribe/page.tsx"), /robots: \{ index: false, follow: false \}/);
});

test("?lang= works on the public pages", () => {
  for (const p of ["/", "/about", "/resources", "/scholarships", "/get-involved", "/gallery", "/contact", "/register-info", "/events/:path*", "/privacy", "/terms", "/children", "/legal"]) {
    assert.ok(config.matcher.includes(p), p);
  }
});

test("nothing offers a donation while there is no way to donate", () => {
  const page = read("src/app/(public)/get-involved/layout.tsx");
  assert.ok(!/\bdonate\b|\bdone para\b|\bdonar\b/i.test(page));
});
