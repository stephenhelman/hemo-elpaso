/** Feature status labels shown on the policy pages (screen and print). PURE. */
import type { FeatureKey } from "@/lib/features/registry";

export type FeatureStatus = { enabled: boolean; /** calendar date YYYY-MM-DD in the site time zone */ since: string | null };
export type StatusMap = Record<FeatureKey, FeatureStatus>;

/**
 * A status token is {STATUS:key}, or {STATUS:key|key} for something that happens while ANY of those switches is on
 * (we keep call records whether the calls come in on the phone line or go out from the website).
 */
export const STATUS_TOKEN = "\\{STATUS:[a-z_|]+\\}";
export const statusTokens = (text: string): string[] => text.match(new RegExp(STATUS_TOKEN, "g")) ?? [];
export const statusKeys = (token: string): FeatureKey[] => token.slice("{STATUS:".length, -1).split("|") as FeatureKey[];

/** Available if any of the token's features is on, since the earliest of the dates they were turned on. */
export function tokenStatus(token: string, statuses: Partial<StatusMap> | undefined): FeatureStatus {
  const on = statusKeys(token).map((k) => statuses?.[k]).filter((s): s is FeatureStatus => !!s?.enabled);
  const dates = on.map((s) => s.since).filter((d): d is string => !!d).sort();
  return { enabled: on.length > 0, since: dates[0] ?? null };
}

export const formatCalendarDate = (iso: string, locale: "en" | "es") =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString(locale === "es" ? "es-US" : "en-US", { timeZone: "UTC", year: "numeric", month: "long", day: "numeric" });

export function statusLabel(s: FeatureStatus | undefined, locale: "en" | "es"): string {
  if (s?.enabled && s.since) return locale === "es" ? `Disponible desde ${formatCalendarDate(s.since, locale)}` : `Available since ${formatCalendarDate(s.since, locale)}`;
  if (s?.enabled) return locale === "es" ? "Disponible" : "Available";
  return locale === "es" ? "Aún no disponible" : "Not yet available";
}

/** YYYY-MM-DD of an instant in the given IANA zone. */
export const calendarDateIn = (d: Date, timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(d);
