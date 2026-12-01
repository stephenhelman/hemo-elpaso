/** One line's setting inside "phone.menu_duty" or "phone.menu_hours" (shapes and inheritance: ./lines.ts). PURE. */
import { MENU_LANGS, type MenuLang } from "./definition";

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);

/** { optionId, language, <field> }. The field must be present: nothing is ever defaulted. */
export function lineInput(body: unknown, field: "duty" | "hours"): { optionId: string; language: MenuLang; value: unknown } | null {
  if (!isObj(body) || !Object.prototype.hasOwnProperty.call(body, field)) return null;
  const { optionId, language } = body;
  const value = body[field];
  if (typeof optionId !== "string" || !optionId || optionId.length > 24 || !(MENU_LANGS as readonly unknown[]).includes(language) || value === undefined) return null;
  return { optionId, language: language as MenuLang, value };
}

export type EntryChange = { clear: true } | { clear: false; value: unknown };

/**
 * Set or clear one entry. Clearing makes the line inherit again. A stored row or option that can't be read is refused:
 * writing over part of it would let the rest fall back to an inherited value (./lines.ts forbids that).
 */
export function changeEntry(stored: unknown, optionId: string, language: MenuLang, change: EntryChange): { ok: true; next: Obj } | { ok: false; error: "damaged" | "no_change" } {
  const row = stored === undefined ? {} : stored;
  if (!isObj(row)) return { ok: false, error: "damaged" };
  const existing = Object.prototype.hasOwnProperty.call(row, optionId) ? row[optionId] : undefined;
  if (existing !== undefined && !isObj(existing)) return { ok: false, error: "damaged" };
  const option: Obj = { ...(existing as Obj | undefined) };
  const had = Object.prototype.hasOwnProperty.call(option, language);
  if (change.clear) {
    if (!had) return { ok: false, error: "no_change" };
    delete option[language];
  } else {
    if (had && JSON.stringify(option[language]) === JSON.stringify(change.value)) return { ok: false, error: "no_change" };
    option[language] = change.value;
  }
  const next: Obj = { ...row };
  if (Object.keys(option).length) next[optionId] = option;
  else delete next[optionId];
  return { ok: true, next };
}
