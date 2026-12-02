/**
 * The closed switch's rules. PURE (no DB, no Next): unit-tested in scripts/check-phone-closed.ts.
 *
 * "Send everything to voicemail" until an end date. One app_settings row, key "phone.closed":
 *   { endDate: "YYYY-MM-DD", until: ISO instant, setById: patient id | null, setAt: ISO instant }
 * The end date is the last day (El Paso calendar) calls go to voicemail; `until` is the start of the day after it. The
 * switch is "on" while now < until, decided WHEN THE CALL ARRIVES: nothing runs at the end date, and a row that has
 * expired is just a row that no longer counts. A row that can't be read is NOT closed (the line keeps answering) and is
 * reported so somebody fixes it.
 */
import { addDaysToKey, siteDateKey, siteDayRangeUtc } from "@/lib/datetime";

export const CLOSED_KEY = "phone.closed";
/** The voicemail mailbox of calls taken while the switch is on. Reserved: no menu option may use it (menu/definition.ts). */
export const CLOSED_MAILBOX = "closed";
/** The latest end date: this many days after today. The earliest is tomorrow. */
export const CLOSED_MAX_DAYS = 14;

export interface ClosedRow { endDate: string; until: string; setById: string | null; setAt: string }

export type ClosedState =
  | { state: "open" }
  | { state: "closed"; endDate: string; until: Date; setAt: Date }
  /** A row whose end date has passed. It no longer counts. */
  | { state: "expired"; endDate: string }
  | { state: "damaged" };

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;
const isDayKey = (v: unknown): v is string => typeof v === "string" && DAY_KEY.test(v) && addDaysToKey(v, 0) === v;
const isInstant = (v: unknown): v is string => typeof v === "string" && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString() === v;

/** The instant the switch stops counting: the start of the day after the end date, El Paso time. DST-safe. */
export const untilOf = (endDate: string): Date => siteDayRangeUtc(addDaysToKey(endDate, 1)).start;

export type EndDateError = "bad_date" | "too_early" | "too_late";

/** The end date a person may pick: tomorrow to today + 14 days (El Paso calendar). */
export function checkEndDate(input: unknown, now: Date): { ok: true; endDate: string } | { ok: false; error: EndDateError } {
  if (!isDayKey(input)) return { ok: false, error: "bad_date" };
  const today = siteDateKey(now);
  if (input < addDaysToKey(today, 1)) return { ok: false, error: "too_early" };
  if (input > addDaysToKey(today, CLOSED_MAX_DAYS)) return { ok: false, error: "too_late" };
  return { ok: true, endDate: input };
}

export const closedRow = (endDate: string, setById: string | null, now: Date): ClosedRow => ({ endDate, until: untilOf(endDate).toISOString(), setById, setAt: now.toISOString() });

/**
 * What a stored value means right now. No row = open. A row must be exactly what closedRow() writes, and must respect the
 * limits it was set under; a hand-edited row (a far end date, an `until` that doesn't match) is damaged, never "closed".
 */
export function readClosed(raw: unknown, now: Date): ClosedState {
  if (raw === undefined || raw === null) return { state: "open" };
  if (typeof raw !== "object" || Array.isArray(raw)) return { state: "damaged" };
  const r = raw as Record<string, unknown>;
  const { endDate, until, setById, setAt } = r;
  if (!isDayKey(endDate) || !isInstant(until) || !isInstant(setAt) || !(setById === null || typeof setById === "string")) return { state: "damaged" };
  if (until !== untilOf(endDate).toISOString()) return { state: "damaged" };
  const setDay = siteDateKey(setAt);
  if (endDate <= setDay || endDate > addDaysToKey(setDay, CLOSED_MAX_DAYS)) return { state: "damaged" };
  return now.getTime() < Date.parse(until) ? { state: "closed", endDate, until: new Date(until), setAt: new Date(setAt) } : { state: "expired", endDate };
}

/** "Friday, December 18" or "viernes, 18 de diciembre": the end date as a voice (or a page) reads it. No time zone shift. */
export function spokenDay(endDate: string, lang: "en" | "es"): string {
  const [y, m, d] = endDate.split("-").map(Number);
  return new Intl.DateTimeFormat(lang === "es" ? "es-US" : "en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" }).format(new Date(Date.UTC(y, m - 1, d, 12)));
}
