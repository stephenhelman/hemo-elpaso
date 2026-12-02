/**
 * The fixed phone menu is the fallback until phase 8: its TwiML must stay BYTE-IDENTICAL to what main produced before the
 * new menu was built. Run: npm run check:phone-fixed (no database).
 * The golden files are scripts/fixtures/phone-fixed/*.xml, made by scripts/gen-phone-fixed-fixtures.ts on main before
 * phase 4. Change one only on purpose, in a commit that says so.
 * The fixed menu's ROUTE files are held to the same rule: scripts/fixtures/phone-fixed-routes.json records a hash of each, and of
 * the files under src/app/api/twilio/voice only the entry route (route.ts), closed/, v2/, menu-test/ and dialer/ may differ from
 * main's. Regenerate the manifest only in the commit that deliberately changes one (cut/phone-fixed-menu).
 */
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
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

test("among the fixed menu's route files only the entry route changed: each matches the recorded hash", () => {
  const manifest = JSON.parse(readFileSync("scripts/fixtures/phone-fixed-routes.json", "utf8")) as Record<string, string>;
  for (const [file, hash] of Object.entries(manifest)) {
    assert.equal(createHmac("sha256", "route").update(readFileSync(file)).digest("hex"), hash, `${file} changed: the fixed menu must stay byte-identical`);
  }
  const have = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? have(`${dir}/${e.name}`) : e.name === "route.ts" ? [`${dir}/route.ts`] : []));
  const all = have("src/app/api/twilio/voice");
  const owned = (f: string) => /\/voice\/(v2|closed|menu-test|dialer)\//.test(f) || f.endsWith("/voice/route.ts");
  assert.deepEqual(all.filter((f) => !owned(f)).sort(), Object.keys(manifest).sort(), "every other route file is in the manifest (a new route outside v2/ and closed/ must be added on purpose)");
});
