/**
 * The fixed phone menu is the fallback until phase 8: its TwiML must stay BYTE-IDENTICAL to what main produced before the
 * new menu was built. Run: npm run check:phone-fixed (no database).
 * The golden files are scripts/fixtures/phone-fixed/*.xml, made by scripts/gen-phone-fixed-fixtures.ts on main before
 * phase 4. Change one only on purpose, in a commit that says so.
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fixedCases } from "./_phone-fixed-cases";

const DIR = join("scripts", "fixtures", "phone-fixed");

test("every fixed-menu response matches its golden file, byte for byte", async () => {
  const cases = await fixedCases();
  const files = readdirSync(DIR).filter((f) => f.endsWith(".xml")).map((f) => f.slice(0, -4)).sort();
  assert.deepEqual(files, Object.keys(cases).sort(), "the cases and the golden files are the same set");
  for (const [name, xml] of Object.entries(cases)) {
    assert.equal(xml, readFileSync(join(DIR, `${name}.xml`), "utf8"), name);
  }
});

test("the golden files cover the fixed flow", () => {
  const files = readdirSync(DIR);
  for (const must of ["greeting-1.xml", "greeting-2.xml", "menu-digit-1-ring-try1.xml", "menu-invalid-try1.xml", "menu-noinput-try2.xml", "screen-officer-both.xml", "screen-answer-1-es.xml", "dial-result-spanish-not-bridged.xml", "voicemail-prompt-events.xml", "voicemail-done-officer-message.xml", "switched-off-forward.xml", "closed.xml"]) {
    assert.ok(files.includes(must), must);
  }
});
