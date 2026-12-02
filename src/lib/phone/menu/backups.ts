/**
 * Who backs up a ring line of the new menu. PURE. Like duty and hours, a LINE is an option id and a language, and the list is
 * outside menu versions: admin@ changes it at once, audited with ids only, and the four officers are emailed.
 *
 * One row of app_settings, "phone.menu_backups": { [optionId]: { en?: string[], es?: string[] } }, each entry the ids of
 * board members (patients), in the order they are listed. No entry means no backups. A stored value that can't be read
 * is never replaced by anything else: that line has no backups (fewer people are rung, never different ones).
 *
 * The call flow rings at most BACKUP.rung of them, one at a time, starting from a rotating position (../v2/rotation.ts).
 */
import { RING_SECONDS } from "../definitions";
import { MENU_LANGS, type MenuLang } from "./definition";

export const MENU_BACKUPS_KEY = "phone.menu_backups";

/** Every number the backfill uses, in one place. */
export const BACKUP = {
  /** People who may be listed for one line and language. */
  listed: 6,
  /** Backups rung in one call (tier 2). */
  rung: 3,
  /** Tier 1: the person on duty. */
  tier1Seconds: RING_SECONDS,
  /** Tier 2: each backup. */
  tier2Seconds: 15,
  /** From the first ring (screening included). Screening is never cut. */
  budgetSeconds: 65,
  /** A leg starts only if its own ring time, min(15, time left less the hold line when it is said), is at least this. */
  minLegSeconds: 8,
  /** Taken off the ring time of the first backup leg, the one the "please hold" line is said before. */
  holdSeconds: 3,
} as const;

export type BackupsValue = Record<string, { en?: string[]; es?: string[] }>;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const own = (o: Obj, key: string) => Object.prototype.hasOwnProperty.call(o, key);
const idOk = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 64;

export interface LineBackups {
  ids: string[];
  /** Stored, but can't be read: the line has no backups until someone saves it again. */
  damaged: boolean;
}

export function readBackups(stored: unknown, optionId: string, lang: MenuLang): LineBackups {
  if (stored === undefined) return { ids: [], damaged: false };
  if (!isObj(stored)) return { ids: [], damaged: true };
  if (!own(stored, optionId)) return { ids: [], damaged: false };
  const option = stored[optionId];
  if (!isObj(option)) return { ids: [], damaged: true };
  if (!own(option, lang)) return { ids: [], damaged: false };
  const list = option[lang];
  if (!Array.isArray(list) || !list.every(idOk) || new Set(list).size !== list.length || list.length > BACKUP.listed) return { ids: [], damaged: true };
  return { ids: list as string[], damaged: false };
}

/** { optionId, language, backups }. The field must be present: nothing is ever defaulted. */
export function backupsInput(body: unknown): { optionId: string; language: MenuLang; ids: string[] } | "bad_request" | "too_many" | "duplicate" {
  if (!isObj(body) || !own(body, "backups")) return "bad_request";
  const { optionId, language, backups } = body;
  if (typeof optionId !== "string" || !optionId || optionId.length > 24 || !(MENU_LANGS as readonly unknown[]).includes(language)) return "bad_request";
  if (!Array.isArray(backups) || !backups.every(idOk)) return "bad_request";
  if (backups.length > BACKUP.listed) return "too_many";
  if (new Set(backups).size !== backups.length) return "duplicate";
  return { optionId, language: language as MenuLang, ids: backups as string[] };
}

/** The order a call tries them: the stored list read from `start` round to the end and back. Same people, same list. */
export function rotated<T>(list: readonly T[], start: number): T[] {
  if (!list.length) return [];
  const from = ((start % list.length) + list.length) % list.length;
  return list.map((_, k) => list[(from + k) % list.length]);
}
