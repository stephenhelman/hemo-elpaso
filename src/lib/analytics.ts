import { track } from "@vercel/analytics";
import { EVENT_SLUG } from "@/lib/events/slug";

/**
 * Privacy rules for Vercel Web Analytics. This file is the ONLY place that may import `@vercel/analytics`
 * (SiteAnalytics.tsx mounts `@vercel/analytics/next`), and `@vercel/analytics/server` is never imported: the server
 * `track()` forwards the visitor's cookie and IP headers and skips these rules. `npm run check:analytics` enforces it.
 *
 * Two things leave the browser, and both are allow-lists (anything not listed is dropped):
 *  - page views and events: only from the pages in ANALYTICS_PAGES, as origin + path. No query string, no #hash.
 *  - custom events: only the names, property keys and values in ANALYTICS_EVENTS, and only while BOTH switches are on:
 *    the "analytics_events" feature toggle and NEXT_PUBLIC_ANALYTICS_CUSTOM_EVENTS=true.
 */

/**
 * The pages that may be reported. Everything else is never reported: /admin, /api, /portal, every personal link
 * (/rsvp, /confirm, /unsubscribe, /portal/confirm-email), the sign-in result pages and unknown URLs. A new page is
 * excluded until it is added here. `[slug]` matches a web-address name of lowercase letters, numbers and hyphens.
 */
export const ANALYTICS_PAGES = [
  "/",
  "/about",
  "/events",
  "/events/[slug]",
  "/events/[slug]/recap",
  "/gallery",
  "/resources",
  "/scholarships",
  "/get-involved",
  "/contact",
  "/register-info",
  "/legal",
  "/privacy",
  "/terms",
  "/children",
] as const;

const SLUG = EVENT_SLUG.source.replace(/^\^|\$$/g, ""); // the same rule events are saved with
const PAGE_PATTERNS = ANALYTICS_PAGES.map((p) => new RegExp(`^${p.replace("[slug]", SLUG)}$`));

export const isAnalyticsPage = (pathname: string): boolean => PAGE_PATTERNS.some((r) => r.test(pathname));

/** The address as it may be reported (origin + path), or null when nothing may be sent from it. */
export function sanitizeAnalyticsUrl(raw: string): string | null {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  return isAnalyticsPage(u.pathname) ? `${u.origin}${u.pathname}` : null;
}

/** Vercel's Pro plan accepts two properties per event. */
export const MAX_EVENT_PROPERTIES = 2;

const LANG = ["en", "es"] as const;
/** A web-address name from published content: an event's, or a conference's. Never anything a visitor typed. */
const isSlug = (v: string): boolean => EVENT_SLUG.test(v);
/** What an announcement points at: "event:<name>" or "conference:<name>". */
const isAnnouncementKey = (v: string): boolean => {
  const m = /^(?:event|conference):(.*)$/.exec(v);
  return !!m && isSlug(m[1]);
};

/**
 * The only custom events the site may send: name -> property -> allowed values (a fixed list, or a check). No free text,
 * no ids, nothing about a person or a diagnosis. Every listed property is required and no other is accepted.
 */
export const ANALYTICS_EVENTS = {
  registration_started: { lang: LANG },
  registration_submitted: { lang: LANG },
  rsvp_opened: { event: isSlug },
  rsvp_submitted: { event: isSlug, type: ["rsvp", "request", "link_sent"] },
  contact_submitted: { lang: LANG },
  language_switched: { from: LANG, to: LANG },
  announcement_clicked: { key: isAnnouncementKey },
  conference_register_clicked: { conference: isSlug },
  flyer_downloaded: { event: isSlug, lang: LANG },
  phone_tapped: {},
} as const;

type Rules = typeof ANALYTICS_EVENTS;
type Value<R> = R extends readonly (infer V)[] ? V : string;
export type AnalyticsEvent = {
  [N in keyof Rules]: { name: N } & { -readonly [K in keyof Rules[N]]: Value<Rules[N][K]> };
}[keyof Rules];

type Rule = readonly string[] | ((v: string) => boolean);
type AllowedEvent = { name: string; data: Record<string, string> };
const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);
const passes = (rule: Rule, v: string) => (typeof rule === "function" ? rule(v) : rule.includes(v));

/** The runtime allow-list (types alone don't stop a value that arrives at run time). Returns null to drop the event. */
export function allowedEvent(name: unknown, data: unknown): AllowedEvent | null {
  if (typeof name !== "string" || !own(ANALYTICS_EVENTS, name)) return null;
  const rules: Record<string, Rule> = ANALYTICS_EVENTS[name as keyof Rules];
  const props = data ?? {};
  if (typeof props !== "object" || Array.isArray(props)) return null;
  const entries = Object.entries(props as Record<string, unknown>);
  if (entries.length > MAX_EVENT_PROPERTIES || entries.length !== Object.keys(rules).length) return null;
  const out: Record<string, string> = {};
  for (const [key, value] of entries) {
    if (!own(rules, key) || typeof value !== "string" || value.length > 255 || !passes(rules[key], value)) return null;
    out[key] = value;
  }
  return { name, data: out };
}

/** An event that names an event page (`event`) may only be sent from that page or its recap. */
const fitsPage = (e: AllowedEvent, pageUrl: string): boolean => {
  if (!own(e.data, "event")) return true;
  const path = new URL(pageUrl).pathname;
  return path === `/events/${e.data.event}` || path === `/events/${e.data.event}/recap`;
};

/** True for a `tel:` link to one of HOEP's own numbers. Other organizations' numbers are never counted. */
export function isOwnPhoneLink(href: string | null | undefined, ownNumbers: readonly string[]): boolean {
  if (!href || !/^tel:/i.test(href)) return false;
  const digits = (v: string) => {
    const d = v.replace(/\D/g, "");
    return d.length === 10 ? `1${d}` : d;
  };
  const dialled = digits(href.slice(4).split(/[;,?]/)[0]);
  return dialled.length === 11 && ownNumbers.some((n) => digits(n) === dialled);
}

let toggleOn = false;
/** Set by SiteAnalytics.tsx from the "analytics_events" feature toggle. Off until it says otherwise. */
export const setAnalyticsEventsToggle = (on: boolean): void => {
  toggleOn = on === true;
};
/** Both switches: the feature toggle and the build setting (custom events need a Vercel Pro or Enterprise plan). */
export const customEventsOn = (): boolean => toggleOn && process.env.NEXT_PUBLIC_ANALYTICS_CUSTOM_EVENTS === "true";

type Evt = { type: "pageview" | "event"; url: string };

/**
 * `beforeSend`: runs in the browser on every page view and custom event before it leaves. The address is checked
 * against the page list. Events are dropped unless both switches are on, and one that shows its name and data (Vercel's
 * script passes them as `payload`, which is not in its documented type) is checked again. `trackEvent` is the first check.
 */
export function sanitizeAnalyticsEvent<T extends Evt>(event: T): T | null {
  const url = sanitizeAnalyticsUrl(event.url);
  if (!url) return null;
  if (event.type === "event") {
    if (!customEventsOn()) return null;
    const { payload } = event as T & { payload?: { name?: unknown; data?: unknown } };
    if (payload !== undefined) {
      const ok = allowedEvent(payload?.name, payload?.data);
      if (!ok || !fitsPage(ok, url)) return null;
    }
  }
  return { ...event, url };
}

/** What `trackEvent` would send from `href`, or null. Separate so it can be tested without a browser. */
export function planEvent(e: AnalyticsEvent, href: string, enabled: boolean): AllowedEvent | null {
  const url = sanitizeAnalyticsUrl(href);
  if (!enabled || !url) return null;
  const { name, ...data } = e;
  const ok = allowedEvent(name, data);
  return ok && fitsPage(ok, url) ? ok : null;
}

/** Sends one allowed event, from a listed page, while both switches are on. */
export function trackEvent(e: AnalyticsEvent): void {
  try {
    if (typeof window === "undefined") return;
    const ok = planEvent(e, window.location.href, customEventsOn());
    if (!ok) return;
    track(ok.name, Object.keys(ok.data).length ? ok.data : undefined);
  } catch {
    // analytics must never break the page
  }
}
