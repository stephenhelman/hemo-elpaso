/**
 * Who answers each line of the new menu, and when. PURE. A LINE is an option id and a language. Neither answer is part
 * of a menu version, so both change at once, with no approval.
 *
 * Two rows of app_settings, each { [optionId]: { en?, es? } }:
 *   phone.menu_duty    a duty number id, or null for "nobody"
 *   phone.menu_hours   weekly hours, or null for "any time" (America/Denver, the shape of ../definitions.ts Hours)
 *
 * For each line and each of the two, read on its own:
 *   - a stored entry wins;
 *   - no entry: the lines of version 1 follow today's menu (phone.routing): events/en from "events", events/es from
 *     "spanish", officer in both from "officer". Any other line has nobody on duty, and no hours (any time);
 *   - a stored value that can't be read is never replaced by an inherited one: nobody is rung. Unreadable hours, here or
 *     inherited, never mean "any time".
 *
 * The live phone line reads it on every call, when the New phone menu switch is on (./v2).
 */
import { checkHours, isOpenAt, parseRouting, type Hours, type OptionKey, type Routing } from "../definitions";
import type { MenuLang } from "./definition";

export const MENU_DUTY_KEY = "phone.menu_duty";
export const MENU_HOURS_KEY = "phone.menu_hours";
/** Reserved: the admin account's own number for test calls. Never a destination. Nothing reads or writes it yet. */
export const TEST_NUMBER_KEY = "phone.test_number";

export type MenuDutyValue = Record<string, { en?: string | null; es?: string | null }>;
export type MenuHoursValue = Record<string, { en?: Hours; es?: Hours }>;

/** The option of today's menu that a line follows while it has no setting of its own. */
export function inheritedFrom(optionId: string, lang: MenuLang): OptionKey | null {
  if (optionId === "events") return lang === "en" ? "events" : "spanish";
  return optionId === "officer" ? "officer" : null;
}

/** The rows as stored; undefined = no row. `backups` (./backups.ts) is read by the call flow and the editor, not by lineSettings. */
export interface LineSources { routing: unknown; duty: unknown; hours: unknown; backups: unknown }

/** menu: set for the new menu. inherited: today's menu. none: never set. damaged: stored but unreadable. */
export type LineSource = "menu" | "inherited" | "none" | "damaged";
export interface LineSettings {
  numberId: string | null;
  dutySource: LineSource;
  /** null = any time, but only while hoursReadable. */
  hours: Hours;
  hoursSource: LineSource;
  /** False: the line counts as closed. */
  hoursReadable: boolean;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const own = (o: Obj, key: string) => Object.prototype.hasOwnProperty.call(o, key);

type Entry = { state: "absent" } | { state: "damaged" } | { state: "set"; value: unknown };
function entryOf(stored: unknown, optionId: string, lang: MenuLang): Entry {
  if (stored === undefined) return { state: "absent" };
  if (!isObj(stored)) return { state: "damaged" };
  if (!own(stored, optionId)) return { state: "absent" };
  const option = stored[optionId];
  if (!isObj(option)) return { state: "damaged" };
  return own(option, lang) ? { state: "set", value: option[lang] } : { state: "absent" };
}

export function lineSettings(sources: LineSources, optionId: string, lang: MenuLang): LineSettings {
  const from = inheritedFrom(optionId, lang);
  const today = from ? parseRouting(sources.routing).options[from] : null;

  const d = entryOf(sources.duty, optionId, lang);
  let duty: Pick<LineSettings, "numberId" | "dutySource">;
  if (d.state === "damaged") duty = { numberId: null, dutySource: "damaged" };
  else if (d.state === "set") {
    const ok = d.value === null || (typeof d.value === "string" && d.value.length > 0);
    duty = ok ? { numberId: d.value as string | null, dutySource: "menu" } : { numberId: null, dutySource: "damaged" };
  } else duty = today ? { numberId: today.numberId, dutySource: "inherited" } : { numberId: null, dutySource: "none" };

  const h = entryOf(sources.hours, optionId, lang);
  let time: Pick<LineSettings, "hours" | "hoursSource" | "hoursReadable">;
  if (h.state === "damaged") time = { hours: null, hoursSource: "damaged", hoursReadable: false };
  else if (h.state === "set") {
    const checked = checkHours(h.value);
    time = checked.ok ? { hours: checked.hours, hoursSource: "menu", hoursReadable: true } : { hours: null, hoursSource: "damaged", hoursReadable: false };
  } else if (from) {
    // read from the raw row: parseRouting shows unreadable hours as null, which must not become "any time" here
    const raw = (sources.routing as { options?: Record<string, { hours?: unknown } | undefined> } | null | undefined)?.options?.[from]?.hours;
    const readable = checkHours(raw ?? null).ok;
    time = { hours: today!.hours, hoursSource: "inherited", hoursReadable: readable };
  } else time = { hours: null, hoursSource: "none", hoursReadable: true };

  return { ...duty, ...time };
}

/** Why a line's number can't be rung at any hour. */
export type LineProblem = "unassigned" | "unverified" | "not_board" | "hours_unreadable";
export type LineDestination = { ring: true; number: string; ownerId: string } | { ring: false; reason: LineProblem | "closed" };

/** The same rules as today's menu (../definitions.ts destinationFor), applied to a line. */
export function lineDestination(line: LineSettings, routing: Routing, boardIds: ReadonlySet<string>, now: Date, hoep: string | null): LineDestination {
  const n = routing.numbers.find((x) => x.id === line.numberId);
  if (!n || n.number === hoep) return { ring: false, reason: "unassigned" };
  if (!n.verifiedAt) return { ring: false, reason: "unverified" };
  if (!boardIds.has(n.ownerId)) return { ring: false, reason: "not_board" };
  if (!line.hoursReadable) return { ring: false, reason: "hours_unreadable" };
  if (!isOpenAt(line.hours, now)) return { ring: false, reason: "closed" };
  return { ring: true, number: n.number, ownerId: n.ownerId };
}
