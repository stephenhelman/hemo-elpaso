/**
 * May the phone line ring this board member? PURE (no DB, no Next): unit-tested in scripts/check-phone-members.ts.
 *
 *   set up    holds an active board role, has signed the current pledge, has a verified number, speaks a listed language.
 *             What a menu needs of its people when it is submitted or approved.
 *   ringable  set up, AND their own "available for calls" switch is on, AND it is within their hours.
 *             What is asked at the moment of a call, of the person on duty and of backups alike.
 *
 * The phone menu in use today (./ivr.ts) does not ask any of this yet: it rings whoever Settings → Phone assigns.
 */
import { isOrgEmail, normalizeEmail } from "@/lib/identity/rules";
import { isOpenAt, type DutyNumber, type Hours, type Routing } from "./definitions";

export type CallLanguage = "en" | "es";

export interface MemberSettings {
  speaksEn: boolean;
  speaksEs: boolean;
  available: boolean;
  /** null = any time, El Paso time. */
  hours: Hours;
  /** The number they chose to be rung on. null = their newest verified one. */
  ringNumberId: string | null;
}
/** What a person has who never saved anything: nothing rings them. */
export const NO_SETTINGS: MemberSettings = { speaksEn: false, speaksEs: false, available: false, hours: null, ringNumberId: null };

export interface MemberFacts extends Omit<MemberSettings, "ringNumberId"> {
  onBoard: boolean;
  /** Signed the current pledge, and it has not been voided. */
  pledged: boolean;
  hasNumber: boolean;
}

export const GAPS = ["not_board", "no_pledge", "no_number", "no_language", "switched_off", "outside_hours"] as const;
export type Gap = (typeof GAPS)[number];

export function setupGaps(f: MemberFacts): Gap[] {
  const gaps: Gap[] = [];
  if (!f.onBoard) gaps.push("not_board");
  if (!f.pledged) gaps.push("no_pledge");
  if (!f.hasNumber) gaps.push("no_number");
  if (!f.speaksEn && !f.speaksEs) gaps.push("no_language");
  return gaps;
}

export function ringGaps(f: MemberFacts, now: Date): Gap[] {
  const gaps = setupGaps(f);
  if (!f.available) gaps.push("switched_off");
  else if (!isOpenAt(f.hours, now)) gaps.push("outside_hours");
  return gaps;
}

/** Ring them for a caller who chose this language? */
export const canRing = (f: MemberFacts, language: CallLanguage, now: Date): boolean =>
  ringGaps(f, now).length === 0 && (language === "es" ? f.speaksEs : f.speaksEn);

/**
 * The number this person is rung on: the one they chose while it is theirs and verified, otherwise their newest verified
 * one. Never HOEP's own number.
 */
export function ringNumber(routing: Routing, ownerId: string, chosenId: string | null, hoep: string | null): DutyNumber | null {
  const mine = routing.numbers
    .filter((n) => n.ownerId === ownerId && n.verifiedAt && n.number !== hoep)
    .sort((a, b) => b.verifiedAt!.localeCompare(a.verifiedAt!));
  return mine.find((n) => n.id === chosenId) ?? mine[0] ?? null;
}

/**
 * Did a record's organization email change? Only a record that HAD one counts: giving a record its first org address
 * changes nothing about who it belongs to. When this is true, the record's phone eligibility is cleared (./members.ts),
 * so a pledge or a phone number can never pass to whoever uses the record next.
 */
export const orgEmailChanged = (before: string | null | undefined, after: string | null | undefined, domain: string): boolean =>
  isOrgEmail(before, domain) && normalizeEmail(after) !== normalizeEmail(before);
