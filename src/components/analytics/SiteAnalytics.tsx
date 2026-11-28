"use client";

import { useEffect } from "react";
import { Analytics } from "@vercel/analytics/next";
import { isOwnPhoneLink, sanitizeAnalyticsEvent, setAnalyticsEventsToggle, trackEvent } from "@/lib/analytics";

/**
 * Vercel Web Analytics, mounted in the (public) layout only (the admin layout does not include it). That layout also
 * serves the family page and the personal links, so `beforeSend` is what keeps them out: it drops every page that is
 * not in ANALYTICS_PAGES (lib/analytics.ts). `beforeSend` must live in a client component because functions cannot be
 * passed from a server one.
 *
 * Also the one place that counts taps on HOEP's own phone number: a single listener covers every `tel:` link.
 */
export default function SiteAnalytics({ customEvents, ownPhones }: {
  /** The "analytics_events" feature toggle, read on the server. */
  customEvents: boolean;
  /** HOEP's own numbers (code and Site settings). */
  ownPhones: string[];
}) {
  useEffect(() => {
    setAnalyticsEventsToggle(customEvents);
    return () => setAnalyticsEventsToggle(false);
  }, [customEvents]);

  const numbers = ownPhones.join(",");
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.("a[href]");
      if (link && isOwnPhoneLink(link.getAttribute("href"), numbers.split(","))) trackEvent({ name: "phone_tapped" });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [numbers]);

  return <Analytics beforeSend={sanitizeAnalyticsEvent} />;
}
