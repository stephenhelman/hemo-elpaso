/**
 * What is wrong with who answers a line, and who may be assigned to one. PURE: unit-tested in
 * scripts/check-phone-menu.ts.
 *
 * Assigning is refused only for a language the owner is not tagged with (Admin → My phone), or a number that isn't
 * listed. Everything else is shown as a warning here and becomes a requirement when a menu is submitted.
 */
import type { Routing } from "../definitions";
import type { MenuLang } from "./definition";
import type { LineSettings } from "./lines";

export interface OwnerFacts { onBoard: boolean; pledged: boolean; speaksEn: boolean; speaksEs: boolean }
export const speaks = (owner: OwnerFacts, language: MenuLang): boolean => (language === "es" ? owner.speaksEs : owner.speaksEn);

export const TARGET_GAPS = ["unassigned", "unverified", "not_board", "no_pledge", "language", "hours_unreadable"] as const;
export type TargetGap = (typeof TARGET_GAPS)[number];

export function lineGaps(line: LineSettings, routing: Routing, ownerOf: (ownerId: string) => OwnerFacts, language: MenuLang, hoep: string | null): TargetGap[] {
  const gaps: TargetGap[] = [];
  const n = routing.numbers.find((x) => x.id === line.numberId);
  if (!n || n.number === hoep) gaps.push("unassigned");
  else {
    const owner = ownerOf(n.ownerId);
    if (!n.verifiedAt) gaps.push("unverified");
    if (!owner.onBoard) gaps.push("not_board");
    if (!owner.pledged) gaps.push("no_pledge");
    if (!speaks(owner, language)) gaps.push("language");
  }
  if (!line.hoursReadable) gaps.push("hours_unreadable");
  return gaps;
}

/** May this duty number be put on a line of this language? Only duty numbers are listed: never the test number. */
export function checkAssignment(numberId: string, routing: Routing, ownerOf: (ownerId: string) => OwnerFacts, language: MenuLang, hoep: string | null): "ok" | "unknown_number" | "language" {
  const n = routing.numbers.find((x) => x.id === numberId);
  if (!n || n.number === hoep) return "unknown_number";
  return speaks(ownerOf(n.ownerId), language) ? "ok" : "language";
}
