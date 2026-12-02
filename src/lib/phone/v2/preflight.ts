/**
 * "Would this ring right now?" for every ring option and language of the current approved menu, with the reason when not.
 * It asks ./ring.ts resolveTarget, the function a call uses, at this moment. WARNINGS only: nothing here blocks turning the
 * New phone menu switch on (only "no valid approved version" does).
 *
 *   structural   nothing would ring at ANY hour: no number, not verified, owner left the board, no pledge, no language
 *                tag, unreadable hours. These need fixing before the switch goes on.
 *   timing       would ring in other hours: the line's hours, or the owner's own hours or "available" switch. Normal.
 */
import type { MenuDefinition, MenuLang } from "../menu/definition";
import { resolveTarget, ringDeps, type RingDeps, type RingWhy } from "./ring";

export const TIMING: readonly RingWhy[] = ["closed", "outside_hours", "switched_off"];
export const isStructural = (why: RingWhy | null): boolean => why !== null && !TIMING.includes(why);

export interface PreflightLine { optionId: string; label: { en: string; es: string }; language: MenuLang; would: boolean; why: RingWhy | null; structural: boolean }
export interface Preflight { lines: PreflightLine[]; total: number; wouldRing: number; structural: number }

export async function preflight(menu: MenuDefinition, now = new Date(), deps: RingDeps = ringDeps()): Promise<Preflight> {
  const lines: PreflightLine[] = [];
  for (const option of menu.options) {
    if (option.type !== "ring") continue;
    for (const language of ["en", "es"] as const) {
      const r = await resolveTarget(option.id, language, now, deps);
      lines.push({ optionId: option.id, label: { en: option.en.label, es: option.es.label }, language, would: r.why === null, why: r.why, structural: isStructural(r.why) });
    }
  }
  return { lines, total: lines.length, wouldRing: lines.filter((l) => l.would).length, structural: lines.filter((l) => l.structural).length };
}
