import Link from "next/link";
import type { ReactNode } from "react";
import { PRIVACY_EMAIL, SITE_PHONE, SITE_URL, siteHost } from "@/lib/site";
import { PLACEHOLDERS, PLACEHOLDER_KEYS, type PlaceholderKey } from "@/content/legal/meta";
import { STATUS_TOKEN, statusLabel, tokenStatus, type StatusMap } from "@/content/legal/status";

// Every placeholder of content/legal/meta.ts is listed from there, so a new one can't reach the page unfilled.
const TOKEN = new RegExp(`(\\*\\*[^*]+\\*\\*|\\[[^\\]]+\\]\\([^)]+\\)|\\{(?:EMAIL|PHONE|HOST|${PLACEHOLDER_KEYS.join("|")})\\}|${STATUS_TOKEN})`, "g");
const isPlaceholder = (part: string) => (PLACEHOLDER_KEYS as string[]).includes(part.slice(1, -1)) && part.startsWith("{") && part.endsWith("}");
const linkClass = "text-primary-700 underline underline-offset-2 hover:text-primary-800";

/**
 * Renders the tiny inline markup used by legal text and consent text (server- and client-safe, no hooks):
 *   **bold**, [label](/internal or https://external), {EMAIL}, {PHONE}, {HOST}, the {PLACEHOLDERS} of content/legal/meta.ts, and {STATUS:key} (a feature's live label).
 * External links get class "print-url" so the printed page shows their address (see LegalDocument).
 */
export default function RichText({ text, locale, newTab = false, privacyEmail = PRIVACY_EMAIL, statuses }: { text: string; locale: "en" | "es"; newTab?: boolean; /** Live feature labels (legal pages). Without it every {STATUS:} reads "Not yet available". */ statuses?: StatusMap; /** The live privacy contact (getPrivacyEmail()); defaults to the code default. */ privacyEmail?: string }) {
  const out: ReactNode[] = [];
  text.split(TOKEN).forEach((part, i) => {
    if (!part) return;
    if (part === "{EMAIL}") {
      out.push(<a key={i} href={`mailto:${privacyEmail}`} className={linkClass}>{privacyEmail}</a>);
    } else if (part === "{PHONE}") {
      out.push(<a key={i} href={SITE_PHONE.tel} className={linkClass}>{SITE_PHONE.display}</a>);
    } else if (part === "{HOST}") {
      out.push(<span key={i}>{siteHost() || new URL(SITE_URL).host}</span>);
    } else if (part.startsWith("{STATUS:")) {
      const status = tokenStatus(part, statuses);
      out.push(
        <span key={i} className={`legal-status inline-block rounded-full px-2 py-0.5 text-xs font-semibold align-middle ${status.enabled ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
          {statusLabel(status, locale)}
        </span>,
      );
    } else if (part === "{ADDRESS}") {
      // Optional: left out of the sentence while unset.
      const v = PLACEHOLDERS.ADDRESS.value;
      if (v) out.push(<span key={i}>{v[locale]} · </span>);
    } else if (isPlaceholder(part)) {
      const v = PLACEHOLDERS[part.slice(1, -1) as PlaceholderKey].value;
      out.push(<span key={i}>{v ? v[locale] : locale === "es" ? "por definir" : "to be set"}</span>);
    } else if (part.startsWith("**")) {
      out.push(<strong key={i}>{part.slice(2, -2)}</strong>);
    } else if (part.startsWith("[")) {
      const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part)!;
      const [, label, href] = m;
      out.push(
        href.startsWith("/") ? (
          <Link key={i} href={href} className={linkClass} {...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{label}</Link>
        ) : (
          <a key={i} href={href} target="_blank" rel="noopener noreferrer" className={`${linkClass} print-url`}>{label}</a>
        ),
      );
    } else {
      out.push(part);
    }
  });
  return <>{out}</>;
}
