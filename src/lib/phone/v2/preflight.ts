/**
 * "Would this ring right now?" for every ring option and language of the current approved menu, with the reason when not.
 * It asks ./ring.ts resolveTarget, the function a call uses, at this moment. WARNINGS only: nothing here blocks turning the
 * New phone menu switch on (only "no valid approved version" does).
 *
 *   structural   nothing would ring at ANY hour: no number, not verified, owner left the board, no pledge, no language
 *                tag, unreadable hours. These need fixing before the switch goes on. A line is structural only when the
 *                person on duty is AND no backup could ring at any hour either.
 *   timing       would ring in other hours: the line's hours, or the owner's own hours or "available" switch. Normal.
 *
 * Each line also lists its backups with "would ring now" or the reason (names, never numbers).
 */
import type { MenuDefinition, MenuLang } from "../menu/definition";
import { inspectLine, ringDeps, type RingDeps, type RingWhy } from "./ring";

export const TIMING: readonly RingWhy[] = ["closed", "outside_hours", "switched_off"];
export const isStructural = (why: RingWhy | null): boolean => why !== null && !TIMING.includes(why);

export interface PreflightBackup { name: string; would: boolean; why: RingWhy | null; structural: boolean }
export interface PreflightLine {
  optionId: string; label: { en: string; es: string }; language: MenuLang; would: boolean; why: RingWhy | null; structural: boolean;
  /** The listed backups, in stored order. */
  backups: PreflightBackup[];
  /** The stored backup list can't be read: this line has none. */
  backupsDamaged: boolean;
}
export interface Preflight { lines: PreflightLine[]; total: number; wouldRing: number; structural: number }

export async function preflight(menu: MenuDefinition, now = new Date(), deps: RingDeps = ringDeps()): Promise<Preflight> {
  const lines: PreflightLine[] = [];
  for (const option of menu.options) {
    if (option.type !== "ring") continue;
    for (const language of ["en", "es"] as const) {
      const r = await inspectLine(option.id, language, now, deps);
      const backups = r.backups.map((b) => ({ name: b.name, would: b.would, why: b.why, structural: !b.would && isStructural(b.why) }));
      const would = !r.blocked && (r.duty.would || backups.some((b) => b.would));
      const why = would ? null : r.blocked ?? r.duty.why;
      // the line needs fixing only if its duty person never could ring and no backup ever could either
      const structural = !would && isStructural(why) && backups.every((b) => b.structural);
      lines.push({ optionId: option.id, label: { en: option.en.label, es: option.es.label }, language, would, why, structural, backups, backupsDamaged: r.damaged });
    }
  }
  return { lines, total: lines.length, wouldRing: lines.filter((l) => l.would).length, structural: lines.filter((l) => l.structural).length };
}
