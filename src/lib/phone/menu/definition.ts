/**
 * The phone menu definition and its validator. PURE (no DB, no Next, no SDK) and safe in the browser: shared by the
 * pages, the server and, later, the call flow. Unit-tested in scripts/check-phone-menu.ts.
 *
 * A definition holds only WORDS and option ids. The greeting and the language step are locked (../prompts.ts). Who
 * answers an option and during which hours are not part of it: see ./lines.ts.
 */
export const MENU_SCHEMA = 1;
export const MAX_OPTIONS = 5;
export const MENU_LANGS = ["en", "es"] as const;
export type MenuLang = (typeof MENU_LANGS)[number];
export const LIMITS = { label: 40, menuText: 120, screen: 60, message: 600, noAnswer: 300 } as const;
/**
 * Ids a new option may not take: "spanish" marks the voicemail of today's menu's Spanish line, and "closed" marks the
 * voicemail taken while the closed switch is on (../closed-rules.ts).
 */
export const RESERVED_IDS: readonly string[] = ["spanish", "closed"];

export interface Pair { en: string; es: string }
/** label: for screens and the voicemail list. menuText: read aloud, then ", press N." is added. */
export interface Side { label: string; menuText: string }
/** screen: what the person ANSWERING hears about a call from this side, in their own language. */
export interface RingSide extends Side { screen: Pair; noAnswer?: string }
/**
 * noAnswer (ring and voicemail options, optional): the caller's own greeting when the call goes to voicemail. Missing or
 * blank: the shared voicemail greeting. A fixed "leave your message after the tone" always follows it. Both languages
 * or neither.
 */
export interface VoicemailSide extends Side { noAnswer?: string }
export interface MessageSide extends Side { text: string }

/** id: the duty line (./lines.ts) and the voicemail mailbox. Never reused for another meaning. */
export type RingOption = {
  id: string; type: "ring"; en: RingSide; es: RingSide;
  /** Reserved: backups rung in turn. */
  backfill?: never;
  /** Reserved: a submenu, or a named person, instead of the duty line. Nothing reads it (./tree.ts is where it would go). */
  target?: never;
  /** Reserved: whether a missed call may be assigned for a call back. */
  callback?: never;
};
export type MessageOption = { id: string; type: "message"; en: MessageSide; es: MessageSide };
export type VoicemailOption = {
  id: string; type: "voicemail"; en: VoicemailSide; es: VoicemailSide;
  /** Reserved: whether a message may be assigned for a call back. */
  callback?: never;
};
export type MenuOption = RingOption | MessageOption | VoicemailOption;
export type OptionType = MenuOption["type"];
/** Array order is the key pressed: options[0] is 1. Both languages share the slot, the type and the id. */
export interface MenuDefinition { schema: typeof MENU_SCHEMA; options: MenuOption[] }

/** What a voicemail left on this option, from this language's side, is tagged with. */
export const voicemailTag = (option: MenuOption, language: MenuLang) => ({ mailbox: option.id, language });

export type IssueCode =
  | "shape" | "unknown_field" | "option_count" | "bad_id" | "duplicate_id" | "required" | "too_long" | "bad_chars"
  | "has_address" | "abbreviation" | "key_words" | "one_side";
export interface Issue { path: string; code: IssueCode }
export type Checked = { ok: true; menu: MenuDefinition } | { ok: false; issues: Issue[] };

const ID = /^[a-z][a-z0-9_]{0,23}$/;
/** Control and invisible characters, emoji and markup symbols: a voice reads them oddly or not at all. */
const BAD_CHARS = new RegExp("[\\p{Cc}\\p{Cf}\\p{Extended_Pictographic}<>{}\\[\\]\\\\|^~*_#=`]", "u"); // built here: the compiler target predates the /u literal
const ADDRESS = /https?:|www\.|@/i;
/** A voice spells it out letter by letter: the organization is always said in full. */
const ABBREVIATION = /\bH\.?\s?O\.?\s?E\.?\s?P\b/i;
/** The line adds "press N" itself. */
const KEY_WORDS = /\b(press|oprima|marque|presione)\b/i;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);

/**
 * "draft": shape and limits, blanks allowed. "complete": everything filled in (to test, submit, approve or use).
 * Returns a CLEAN copy: spaces collapsed, and no closing punctuation where the line adds its own. Unknown and reserved
 * fields are refused, so nothing is ever approved that the line does not play.
 */
export function checkMenu(input: unknown, mode: "draft" | "complete"): Checked {
  const issues: Issue[] = [];
  const bad = (path: string, code: IssueCode) => { issues.push({ path, code }); };
  const only = (o: Obj, keys: readonly string[], path: string) =>
    Object.keys(o).filter((k) => !keys.includes(k)).forEach((k) => bad(path ? `${path}.${k}` : k, "unknown_field"));

  /** `joined`: the words go inside a longer sentence, so closing punctuation is dropped. */
  const text = (v: unknown, max: number, path: string, joined = false): string => {
    if (typeof v !== "string") { bad(path, "shape"); return ""; }
    let s = v.normalize("NFC").replace(/\s+/g, " ").trim();
    if (joined) s = s.replace(/[\s.,;:]+$/, "");
    if (!s) { if (mode === "complete") bad(path, "required"); return s; }
    if (s.length > max) bad(path, "too_long");
    if (BAD_CHARS.test(s)) bad(path, "bad_chars");
    if (ADDRESS.test(s)) bad(path, "has_address");
    if (ABBREVIATION.test(s)) bad(path, "abbreviation");
    return s;
  };

  if (!isObj(input) || input.schema !== MENU_SCHEMA || !Array.isArray(input.options)) return { ok: false, issues: [{ path: "", code: "shape" }] };
  only(input, ["schema", "options"], "");
  if (input.options.length > MAX_OPTIONS || (mode === "complete" && input.options.length < 1)) bad("options", "option_count");

  const seen = new Set<string>();
  const options: MenuOption[] = [];
  input.options.slice(0, MAX_OPTIONS).forEach((raw: unknown, i: number) => {
    const at = `options.${i}`;
    if (!isObj(raw) || (raw.type !== "ring" && raw.type !== "message" && raw.type !== "voicemail")) return bad(at, "shape");
    const type = raw.type;
    only(raw, ["id", "type", "en", "es"], at);
    const id = typeof raw.id === "string" && ID.test(raw.id) && !RESERVED_IDS.includes(raw.id) ? raw.id : "";
    if (!id) bad(`${at}.id`, "bad_id");
    else if (seen.has(id)) bad(`${at}.id`, "duplicate_id");
    seen.add(id);

    const side = (lang: MenuLang) => {
      const p = `${at}.${lang}`;
      const value = raw[lang];
      if (!isObj(value)) bad(p, "shape");
      const s: Obj = isObj(value) ? value : {};
      only(s, ["label", "menuText", ...(type === "ring" ? ["screen", "noAnswer"] : type === "message" ? ["text"] : ["noAnswer"])], p);
      const base = { label: text(s.label, LIMITS.label, `${p}.label`), menuText: text(s.menuText, LIMITS.menuText, `${p}.menuText`, true) };
      if (KEY_WORDS.test(base.menuText)) bad(`${p}.menuText`, "key_words");
      if (type === "message") return { ...base, text: text(s.text, LIMITS.message, `${p}.text`) };
      // blank is the same as missing: the cleaned copy never holds an empty noAnswer
      const blank = s.noAnswer === undefined || (typeof s.noAnswer === "string" && !s.noAnswer.trim());
      const noAnswer = blank ? "" : text(s.noAnswer, LIMITS.noAnswer, `${p}.noAnswer`);
      const extra = noAnswer ? { noAnswer } : {};
      if (type === "voicemail") return { ...base, ...extra };
      const screen: Obj = isObj(s.screen) ? s.screen : {};
      only(screen, MENU_LANGS, `${p}.screen`);
      return { ...base, screen: { en: text(screen.en, LIMITS.screen, `${p}.screen.en`, true), es: text(screen.es, LIMITS.screen, `${p}.screen.es`, true) }, ...extra };
    };
    const en = side("en"), es = side("es");
    if (mode === "complete" && type !== "message") {
      const [hasEn, hasEs] = [en, es].map((x) => "noAnswer" in x);
      if (hasEn !== hasEs) bad(`${at}.${hasEn ? "es" : "en"}.noAnswer`, "one_side");
    }
    options.push({ id, type, en, es } as MenuOption);
  });

  return issues.length ? { ok: false, issues } : { ok: true, menu: { schema: MENU_SCHEMA, options } };
}
