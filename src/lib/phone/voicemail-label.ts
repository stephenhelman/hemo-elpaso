/**
 * The name a voicemail is listed under. PURE: unit-tested in scripts/check-phone-voicemail.ts.
 *
 *   closed switch        a constant ("closed" is reserved: no menu option may use it)
 *   a menu version used  that version's own label for the option, in each language
 *   today's menu         today's labels (rows from before the new menu have no version)
 *   anything unreadable  the raw id, never a guess
 */
import { CLOSED_MAILBOX } from "./closed-rules";
import { OPTIONS, isOptionKey } from "./definitions";
import type { MenuDefinition } from "./menu/definition";

export type Label = { en: string; es: string };

export const CLOSED_LABEL: Label = { en: "Closed (all calls)", es: "Cerrado (todas las llamadas)" };

/** `version`: the definition of the row's version, null when it can't be read or the row has none. */
export function voicemailLabel(row: { mailbox: string; menuVersionId: string | null }, version: MenuDefinition | null | undefined): Label {
  if (row.mailbox === CLOSED_MAILBOX) return CLOSED_LABEL;
  if (row.menuVersionId) {
    const option = version?.options.find((o) => o.id === row.mailbox);
    return option ? { en: option.en.label, es: option.es.label } : { en: row.mailbox, es: row.mailbox };
  }
  return isOptionKey(row.mailbox) ? OPTIONS[row.mailbox].label : { en: row.mailbox, es: row.mailbox };
}
