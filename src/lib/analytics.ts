import { track } from "@vercel/analytics";

/**
 * Privacy rules for Vercel Web Analytics. This file is the ONLY place that may import `@vercel/analytics`
 * (SiteAnalytics.tsx mounts `@vercel/analytics/next`), and `@vercel/analytics/server` is never imported: the server
 * `track()` forwards the visitor's cookie and IP headers and skips these rules. `npm run check:analytics` enforces it.
 *
 * Two things leave the browser, and both are allow-lists (anything not listed is dropped):
 *  - page views and events: only from the pages in ANALYTICS_PAGES, as origin + path. No query string, no #hash.
 *  - custom events: only the names, property keys and values in ANALYTICS_EVENTS.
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

const SLUG = "[a-z0-9-]{1,80}";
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

/**
 * The only custom events the site may send: name -> property -> allowed values. No free text, no ids, nothing about a
 * person or a diagnosis. Every listed property is required and no other is accepted.
 */
export const ANALYTICS_EVENTS = {
  register_info_submitted: {},
  rsvp_submitted: { source: ["invite", "public"] },
  language_switched: { to: ["en", "es"] },
} as const;

type Rules = typeof ANALYTICS_EVENTS;
export type AnalyticsEvent = {
  [N in keyof Rules]: { name: N } & { -readonly [K in keyof Rules[N]]: Rules[N][K] extends readonly (infer V)[] ? V : never };
}[keyof Rules];

type AllowedEvent = { name: string; data: Record<string, string> };
const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

/** The runtime allow-list (types alone don't stop a value that arrives at run time). Returns null to drop the event. */
export function allowedEvent(name: unknown, data: unknown): AllowedEvent | null {
  if (typeof name !== "string" || !own(ANALYTICS_EVENTS, name)) return null;
  const rules: Record<string, readonly string[]> = ANALYTICS_EVENTS[name as keyof Rules];
  const props = data ?? {};
  if (typeof props !== "object" || Array.isArray(props)) return null;
  const entries = Object.entries(props as Record<string, unknown>);
  if (entries.length > MAX_EVENT_PROPERTIES || entries.length !== Object.keys(rules).length) return null;
  const out: Record<string, string> = {};
  for (const [key, value] of entries) {
    if (!own(rules, key) || typeof value !== "string" || !rules[key].includes(value)) return null;
    out[key] = value;
  }
  return { name, data: out };
}

type Evt = { type: "pageview" | "event"; url: string };

/**
 * `beforeSend`: runs in the browser on every page view and custom event before it leaves. The address is checked
 * against the page list; an event that shows its name and data (Vercel's script passes them as `payload`, which is not
 * in its documented type) is checked again here. `trackEvent` is the first check.
 */
export function sanitizeAnalyticsEvent<T extends Evt>(event: T): T | null {
  const url = sanitizeAnalyticsUrl(event.url);
  if (!url) return null;
  const { payload } = event as T & { payload?: { name?: unknown; data?: unknown } };
  if (event.type === "event" && payload !== undefined && !allowedEvent(payload?.name, payload?.data)) return null;
  return { ...event, url };
}

/** What `trackEvent` would send from `href`, or null. Separate so it can be tested without a browser. */
export function planEvent(e: AnalyticsEvent, href: string, enabled: boolean): AllowedEvent | null {
  if (!enabled || !sanitizeAnalyticsUrl(href)) return null;
  const { name, ...data } = e;
  return allowedEvent(name, data);
}

/**
 * Custom events need a Vercel Pro or Enterprise plan and are OFF unless NEXT_PUBLIC_ANALYTICS_CUSTOM_EVENTS=true is
 * set (at build time).
 */
export function trackEvent(e: AnalyticsEvent): void {
  try {
    if (typeof window === "undefined") return;
    const ok = planEvent(e, window.location.href, process.env.NEXT_PUBLIC_ANALYTICS_CUSTOM_EVENTS === "true");
    if (!ok) return;
    track(ok.name, Object.keys(ok.data).length ? ok.data : undefined);
  } catch {
    // analytics must never break the page
  }
}
