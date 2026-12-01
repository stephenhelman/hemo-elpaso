/**
 * What a menu definition makes the phone line say. PURE. The one place a definition becomes spoken words, so what is
 * read on the page (and later heard on a test call, shown for approval and played to callers) is the same.
 */
import { menuChoiceText, menuScreenText, promptText, type PromptId } from "../prompts";
import { MENU_LANGS, type MenuDefinition, type MenuLang, type MenuOption } from "./definition";

/** `prompt`: one of our fixed prompts (a recording may replace it on a call); absent: the menu's own words. */
export interface Spoken { lang: MenuLang; text: string; prompt?: PromptId }

const say = (id: PromptId, lang: MenuLang): Spoken => ({ lang, text: promptText(id, lang), prompt: id });

/** Before any choice: locked, the same for every version. Greeting and 911 in English, then in Spanish, then the language step. */
export const openingScript = (): Spoken[] => [
  ...MENU_LANGS.flatMap((lang) => (["welcome", "emergency"] as const).map((id) => say(id, lang))),
  ...MENU_LANGS.map((lang) => say("menu_language", lang)),
];

export type Outcome =
  /** The person on duty is rung. Whoever picks up hears this in THEIR language and presses 1; otherwise voicemail. */
  | { type: "ring"; answererHears: Record<MenuLang, Spoken[]>; unanswered: Spoken[] }
  /** Read to the caller, then the menu again. */
  | { type: "message"; says: Spoken[] }
  | { type: "voicemail"; says: Spoken[] };

export interface OptionScript { id: string; key: number; label: string; choice: Spoken; outcome: Outcome }

function outcomeOf(option: MenuOption, lang: MenuLang): Outcome {
  if (option.type === "message") return { type: "message", says: [{ lang, text: option[lang].text }] };
  if (option.type === "voicemail") return { type: "voicemail", says: [say("voicemail_greeting", lang)] };
  const heard = (answerer: MenuLang): Spoken[] => [{ lang: answerer, text: menuScreenText(option[lang].screen[answerer], answerer) }, say("accept", answerer)];
  return { type: "ring", answererHears: { en: heard("en"), es: heard("es") }, unanswered: [say("voicemail_greeting", lang)] };
}

/** One language's side of the menu, in key order. */
export const menuScript = (menu: MenuDefinition, lang: MenuLang): OptionScript[] =>
  menu.options.map((option, i) => ({
    id: option.id, key: i + 1, label: option[lang].label,
    choice: { lang, text: menuChoiceText(option[lang].menuText, i + 1, lang) },
    outcome: outcomeOf(option, lang),
  }));
