/**
 * What a test call of a draft menu says. PURE apart from TwiML: ./test-webhooks.ts checks each request first.
 *
 *   /menu-test            the test notice, then the greeting and language step as a caller would hear them
 *   /menu-test/language   the language chosen: that side's menu
 *   /menu-test/option     the choice: a ring group says what it WOULD do, a message is read, voicemail plays its
 *                         greeting; then the menu again. 0 returns to the language step (in a test only)
 *
 * A test rings nobody and records nothing. This module has no way to do either, and every response is built with the
 * provider switched to capture besides (lib/twilio/twiml.ts), which writes neither.
 */
import { VoiceTwiml, type Line } from "@/lib/twilio/twiml";
import { prompt, prompts } from "../prompts";
import type { MenuDefinition, MenuLang } from "./definition";
import { menuScript, openingScript, type Spoken } from "./script";

export const TEST_PATHS = {
  answer: "/api/twilio/voice/menu-test",
  language: "/api/twilio/voice/menu-test/language",
  option: "/api/twilio/voice/menu-test/option",
} as const;
/** Times a step is read when nothing (or something wrong) is pressed. */
export const TEST_TRIES = 2;
/** Choices one call may try. */
export const TEST_MAX_ROUNDS = 20;
const BOTH = ["en", "es"] as const;

const quiet = () => new VoiceTwiml({ mode: "capture", allowlist: [] });
const line = (s: Spoken): Line => (s.prompt ? prompt(s.prompt, s.lang) : [s.lang, s.text]);
const to = (path: string, values: Record<string, string | number>) => `${path}?${new URLSearchParams(Object.entries(values).map(([k, v]) => [k, String(v)]))}`;

export const languageOf = (digit: string | undefined): MenuLang | null => (digit === "1" ? "en" : digit === "2" ? "es" : null);

export const testStale = (): VoiceTwiml => quiet().say(...prompts("test_stale", BOTH)).hangup();
const finish = (tw: VoiceTwiml) => tw.say(...prompts("test_end", BOTH)).hangup();

export interface Position { token: string; round: number }

function languageGather(tw: VoiceTwiml, at: Position, tries: number, lines: Line[]) {
  const action = to(TEST_PATHS.language, { t: at.token, n: tries, r: at.round });
  return tw.gather({ action, digits: 1, timeoutSeconds: 6 }, lines).redirect(action); // the redirect: nothing was pressed
}

/** The call was answered. */
export const testAnswer = (token: string): VoiceTwiml =>
  languageGather(quiet(), { token, round: 1 }, 1, [...prompts("test_intro", BOTH), ...openingScript().map(line)]);

/** Nothing usable was pressed at the language step. */
export function testLanguageAgain(at: Position, digit: string | undefined, tries: number): VoiceTwiml {
  const tw = quiet();
  if (digit) tw.say(...prompts("invalid", BOTH));
  return tries >= TEST_TRIES ? finish(tw) : languageGather(tw, at, tries + 1, openingScript().map(line));
}

/** One language's menu. `silent` counts the times it has been read with nothing pressed. */
export function testMenu(menu: MenuDefinition, language: MenuLang, at: Position, silent = 1, tw: VoiceTwiml = quiet()): VoiceTwiml {
  const action = to(TEST_PATHS.option, { t: at.token, l: language, r: at.round, m: silent });
  const choices = [...menuScript(menu, language).map((o) => line(o.choice)), prompt("test_back_language", language)];
  return tw.gather({ action, digits: 1, timeoutSeconds: 6 }, choices).redirect(action);
}

/** What a ring group would do right now. */
export type Ringing = "open" | "closed" | "nobody";

export async function testOption(
  menu: MenuDefinition, language: MenuLang, at: Position, digit: string | undefined, silent: number,
  ringing: (optionId: string) => Promise<Ringing>,
): Promise<VoiceTwiml> {
  if (!digit) return silent >= TEST_TRIES ? finish(quiet()) : testMenu(menu, language, at, silent + 1);
  if (digit === "0") return languageGather(quiet(), at, 1, openingScript().filter((s) => s.prompt === "menu_language").map(line));
  if (at.round > TEST_MAX_ROUNDS) return finish(quiet());

  const option = /^[1-9]$/.test(digit) ? menuScript(menu, language)[Number(digit) - 1] : undefined;
  const tw = quiet();
  if (!option) tw.say(prompt("invalid", language));
  else if (option.outcome.type === "ring") {
    const now = await ringing(option.id);
    tw.say(prompt(`test_ring_${now}`, language));
    // the option's own greeting for when nobody answers is read when the call would go to voicemail, never recorded
    if (now !== "open" && option.outcome.custom) tw.say(...option.outcome.unanswered.map(line), prompt("test_records_nothing", language));
  } else if (option.outcome.type === "message") tw.say(...option.outcome.says.map(line));
  else if (option.outcome.custom) tw.say(...option.outcome.says.map(line), prompt("test_records_nothing", language));
  else tw.say(...option.outcome.says.map(line), prompt("test_voicemail", language));
  return at.round >= TEST_MAX_ROUNDS ? finish(tw) : testMenu(menu, language, { ...at, round: at.round + 1 }, 1, tw);
}
