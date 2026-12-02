/**
 * Callbacks: the President or Vice President hands a voicemail's return call to a board member, who calls through the
 * dialer without ever seeing the number or hearing the message. PURE (no DB, no Next): safe in the browser and unit-tested
 * in scripts/check-phone-callbacks.ts.
 *
 * Who may be asked: an active board member, with the CURRENT confidentiality pledge (as for ringing), who speaks the
 * voicemail's language. Deliberately NOT asked, unlike ringGaps (./eligibility.ts): a verified number, "available for
 * calls", personal hours. A callback is dialed on the board member's own time, from a browser or by "Ring my phone".
 */

/** Dialed attempts per assignment. Reassigning starts the count again. A skipped result still counts as an attempt. */
export const MAX_CALLBACK_ATTEMPTS = 3;

/** What the assignee records after an attempt. The same codes as a call list result (without "call back later"). */
export const CALLBACK_OUTCOMES = ["REACHED", "VOICEMAIL", "NO_ANSWER", "WRONG_NUMBER"] as const;
export type CallbackOutcome = (typeof CALLBACK_OUTCOMES)[number];
/** These end the callback: the person was reached, or the number is not theirs. */
export const CALLBACK_DONE_OUTCOMES: readonly CallbackOutcome[] = ["REACHED", "WRONG_NUMBER"];
export const isCallbackOutcome = (v: unknown): v is CallbackOutcome => (CALLBACK_OUTCOMES as readonly unknown[]).includes(v);

export type CallbackGap = "not_board" | "no_pledge" | "no_language";
export interface CallbackFacts { onBoard: boolean; pledged: boolean; speaksEn: boolean; speaksEs: boolean }

/** `language` is the voicemail's: en, es or en+es (either speaker will do). Anything else matches nobody. */
export function callbackGaps(f: CallbackFacts, language: string): CallbackGap[] {
  const gaps: CallbackGap[] = [];
  if (!f.onBoard) gaps.push("not_board");
  if (!f.pledged) gaps.push("no_pledge");
  const speaks = language === "en" ? f.speaksEn : language === "es" ? f.speaksEs : language === "en+es" ? f.speaksEn || f.speaksEs : false;
  if (!speaks) gaps.push("no_language");
  return gaps;
}

/** assigned: waiting for a call. done: reached or wrong number. limit: all tries used. ineligible: the assignee can't do it now. */
export type CallbackState = "assigned" | "done" | "limit" | "ineligible";

export function callbackState(i: { doneAt: Date | string | null; attempts: number; gaps: readonly CallbackGap[] }): CallbackState {
  if (i.doneAt) return "done";
  if (i.gaps.length > 0) return "ineligible";
  return i.attempts >= MAX_CALLBACK_ATTEMPTS ? "limit" : "assigned";
}

export const triesLeft = (attempts: number): number => Math.max(0, MAX_CALLBACK_ATTEMPTS - attempts);
