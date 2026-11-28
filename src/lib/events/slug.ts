/**
 * An event's web-address name (/events/<slug>). Public: it is in links, the sitemap and, once analytics events carry
 * it, in web analytics. So it is lowercase letters, numbers and hyphens only, and must never name a person or a
 * condition (nothing can check that: the form says it). PURE and client-safe.
 */
export const EVENT_SLUG_MAX = 80;
export const EVENT_SLUG = /^[a-z0-9-]{1,80}$/;

export const isValidEventSlug = (v: unknown): v is string => typeof v === "string" && EVENT_SLUG.test(v);

export const EVENT_SLUG_ERROR = `The web address can use only lowercase letters, numbers and hyphens, up to ${EVENT_SLUG_MAX} characters.`;
export const EVENT_SLUG_HINT = "No names or conditions in the web address. Lowercase letters, numbers and hyphens only.";

/** The suggested web address for a title. May be empty (a title with no Latin letters or numbers). */
export const slugFromTitle = (title: string): string =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, EVENT_SLUG_MAX)
    .replace(/-+$/, "");
