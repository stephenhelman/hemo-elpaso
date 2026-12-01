/** Changing a draft in the builder. PURE and safe in the browser: each function returns a new value. */
import type { MenuDefinition, MenuOption, OptionType } from "./definition";

/** The ids the builder gives new options. Any other new id is refused on save (./drafts.ts). */
export const NEW_OPTION_ID = /^o_[a-z0-9]{8}$/;
const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";
export const newOptionId = (random: () => number = Math.random): string =>
  `o_${Array.from({ length: 8 }, () => ALPHABET[Math.floor(random() * ALPHABET.length)]).join("")}`;

type AnySide = { label?: string; menuText?: string; text?: string; screen?: { en: string; es: string }; noAnswer?: string };

function side(type: OptionType, from: AnySide = {}) {
  const base = { label: from.label ?? "", menuText: from.menuText ?? "" };
  if (type === "message") return { ...base, text: from.text ?? "" };
  // the greeting for voicemail belongs to ring and voicemail options, and is kept when switching between them
  const extra = from.noAnswer ? { noAnswer: from.noAnswer } : {};
  if (type === "voicemail") return { ...base, ...extra };
  return { ...base, screen: { en: from.screen?.en ?? "", es: from.screen?.es ?? "" }, ...extra };
}

export const newOption = (type: OptionType, id: string): MenuOption => ({ id, type, en: side(type), es: side(type) }) as MenuOption;

/** The same option as another kind: names and menu lines stay; what the new kind doesn't have is dropped. */
export const withType = (option: MenuOption, type: OptionType): MenuOption =>
  ({ id: option.id, type, en: side(type, option.en), es: side(type, option.es) }) as MenuOption;

/** Move an option one key up (-1) or down (+1). Past either end, nothing changes. */
export function moveOption(menu: MenuDefinition, index: number, by: -1 | 1): MenuDefinition {
  const to = index + by;
  if (index < 0 || index >= menu.options.length || to < 0 || to >= menu.options.length) return menu;
  const options = [...menu.options];
  [options[index], options[to]] = [options[to], options[index]];
  return { ...menu, options };
}
