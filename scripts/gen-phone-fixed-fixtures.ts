/**
 * Writes scripts/fixtures/phone-fixed/*.xml from the CURRENT fixed phone menu. Run it ONLY on code whose fixed menu is
 * the reference (the golden files were made on main before phase 4). Normally you run check:phone-fixed instead.
 * Run: npx tsx scripts/gen-phone-fixed-fixtures.ts
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fixedCases } from "./_phone-fixed-cases";

const DIR = join("scripts", "fixtures", "phone-fixed");
(async () => {
  mkdirSync(DIR, { recursive: true });
  const cases = await fixedCases();
  for (const [name, xml] of Object.entries(cases)) writeFileSync(join(DIR, `${name}.xml`), xml);
  console.log(`wrote ${Object.keys(cases).length} fixtures to ${DIR}`);
})();
