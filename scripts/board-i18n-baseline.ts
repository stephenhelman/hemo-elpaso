/** The list of board text that is still English (board-i18n-baseline.json): file → text → how many times. */
import { existsSync, readFileSync } from "node:fs";
import type { Found } from "./board-i18n-scan";

export const BASELINE_PATH = "scripts/board-i18n-baseline.json";
export type Baseline = Record<string, Record<string, number>>;

/** Text that is right in every language: language names in their own language, product names, a literal to type. */
export const SAME_IN_BOTH = new Set(["English", "Español", "Google Meet", "Google Meet:", "YouTube", "YouTube:"]);

export const readBaseline = (): Baseline => (existsSync(BASELINE_PATH) ? JSON.parse(readFileSync(BASELINE_PATH, "utf8")) : {});

export function counted(found: Found[]): Baseline {
  const out: Baseline = {};
  for (const f of found) if (!SAME_IN_BOTH.has(f.text)) { out[f.file] ??= {}; out[f.file][f.text] = (out[f.file][f.text] ?? 0) + 1; }
  return out;
}

/** added: English that isn't listed (or more often than listed). stale: listed, but no longer there that often. */
export function baselineDiff(found: Found[], baseline: Baseline): { added: string[]; stale: string[] } {
  const now = counted(found);
  const added: string[] = [], stale: string[] = [];
  for (const [file, texts] of Object.entries(now)) for (const [text, n] of Object.entries(texts)) {
    if (n > (baseline[file]?.[text] ?? 0)) added.push(`${file}:${found.filter((f) => f.file === file && f.text === text).map((f) => f.line).join(",")}  ${text}`);
  }
  for (const [file, texts] of Object.entries(baseline)) for (const [text, n] of Object.entries(texts)) if ((now[file]?.[text] ?? 0) < n) stale.push(`${file}  ${text}`);
  return { added: added.sort(), stale: stale.sort() };
}
