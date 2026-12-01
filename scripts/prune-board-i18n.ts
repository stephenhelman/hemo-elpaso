/**
 * Take translated text off the list of what is still English. Run: npm run board-i18n:prune
 * It only ever removes. The one time the list is created from nothing is when the file doesn't exist.
 */
import { existsSync, writeFileSync } from "node:fs";
import { boardFiles, englishOnly } from "./board-i18n-scan";
import { BASELINE_PATH, counted, readBaseline, type Baseline } from "./board-i18n-baseline";

const now = counted(boardFiles().flatMap((f) => englishOnly(f)));
const old = readBaseline();
const next: Baseline = {};
if (!existsSync(BASELINE_PATH)) Object.assign(next, now);
else for (const [file, texts] of Object.entries(old)) for (const [text, n] of Object.entries(texts)) {
  const keep = Math.min(n, now[file]?.[text] ?? 0);
  if (keep > 0) (next[file] ??= {})[text] = keep;
}
const sorted = Object.fromEntries(Object.keys(next).sort().map((f) => [f, Object.fromEntries(Object.keys(next[f]).sort().map((t) => [t, next[f][t]]))]));
writeFileSync(BASELINE_PATH, JSON.stringify(sorted, null, 1) + "\n");
const total = (b: Baseline) => Object.values(b).reduce((a, t) => a + Object.values(t).reduce((x, y) => x + y, 0), 0);
console.log(`${total(sorted)} English-only texts in ${Object.keys(sorted).length} files${existsSync(BASELINE_PATH) && total(old) ? ` (was ${total(old)})` : ""}.`);
