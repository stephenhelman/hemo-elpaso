/**
 * HOEP's postal mailing address in email footers (ATTORNEY_QUESTIONS.md 4). PURE apart from one read.
 *
 * ONE setting: Sanity Studio > Site settings > "Mailing address (emails)". It stays empty until the board approves an
 * address, and while it is empty every email goes out exactly as it did before. How to set it: docs/legal/RUNBOOK.md.
 *
 * deliverEmail (./send) applies it, so every email the site sends carries it, whichever template or sender built it.
 * Not covered, because the site does not send them: Auth0's sign-in codes, and mail the board writes by hand.
 */
import { ORG_NAME } from "@/lib/brand";
import { apiVersion, dataset, projectId } from "@/sanity/env";

const CACHE_MS = 60_000;
const READ_TIMEOUT_MS = 3_000;

type Source = () => Promise<unknown>;

/** Not the site's Sanity client: that one is "server-only", and this module is also loaded by scripts. */
const fromSanity: Source = async () => {
  const token = process.env.SANITY_API_READ_TOKEN;
  // checks never ask Sanity: they set their own source
  if (!token || process.env.HOEP_CHECK_RUN) return "";
  const { createClient } = await import("next-sanity");
  const client = createClient({ projectId, dataset, apiVersion, useCdn: false, token, perspective: "published" });
  return client.fetch(`*[_id == "siteSettings"][0].mailingAddress`, {}, { signal: AbortSignal.timeout(READ_TIMEOUT_MS), cache: "no-store" });
};

let source: Source = fromSanity;
let cached: { at: number; value: string } | null = null;

/** Tests only; null restores the Sanity setting. */
export function setMailingAddressSource(next: Source | null) {
  source = next ?? fromSanity;
  cached = null;
}

/** One line; "" when unset. */
export const cleanAddress = (raw: unknown) =>
  typeof raw === "string" ? raw.split(/[\r\n]+/).map((l) => l.trim()).filter(Boolean).join(", ").replace(/[ \t]+/g, " ") : "";

/** Never throws: an unreadable setting keeps the last value read, or none, and the email is still sent. */
export async function mailingAddress(now = Date.now()): Promise<string> {
  if (cached && now - cached.at < CACHE_MS) return cached.value;
  try {
    cached = { at: now, value: cleanAddress(await source()) };
    return cached.value;
  } catch (e) {
    console.error("[email] mailing address unavailable", { error: (e as Error)?.name });
    // remembered like an answer, so a bulk send doesn't wait out the timeout once per email
    cached = { at: now, value: cached?.value ?? "" };
    return cached.value;
  }
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * In an EmailLayout email the address goes in the footer, right under the organization's name. In an email built as plain
 * HTML (officer notices and the like) it goes at the end. The address is the same in every language, so it has no label.
 */
export function withMailingAddress(html: string, address: string): string {
  if (!address) return html;
  const line = `<p style="margin:0 0 4px;font-size:13px;line-height:20px;color:#2A2426;text-align:center">${escapeHtml(address)}</p>`;
  const insert = (at: number) => html.slice(0, at) + line + html.slice(at);
  const name = `<strong>${ORG_NAME}</strong></p>`;
  const inFooter = html.lastIndexOf(name);
  if (inFooter >= 0) return insert(inFooter + name.length);
  const end = html.lastIndexOf("</body>");
  return insert(end >= 0 ? end : html.length);
}
