"use client";

import { Analytics } from "@vercel/analytics/next";
import { sanitizeAnalyticsEvent } from "@/lib/analytics";

/**
 * Vercel Web Analytics, mounted in the (public) layout only (the admin layout does not include it). That layout also
 * serves the family page and the personal links, so `beforeSend` is what keeps them out: it drops every page that is
 * not in ANALYTICS_PAGES (lib/analytics.ts). `beforeSend` must live in a client component because functions cannot be
 * passed from a server one.
 */
export default function SiteAnalytics() {
  return <Analytics beforeSend={sanitizeAnalyticsEvent} />;
}
