/**
 * Event web-address names. Run: npm run check:event-slug   (pure, no DB)
 * The request itself (400 and nothing saved) is covered against a production build by check:admin-pages.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { EVENT_SLUG_HINT, EVENT_SLUG_MAX, isValidEventSlug, slugFromTitle } from "../src/lib/events/slug";

test("lowercase letters, numbers and hyphens, 1 to 80 characters", () => {
  for (const ok of ["winter-2026", "presentation-of-alhemo", "a", "2026", "a--b", "-a-", "a".repeat(EVENT_SLUG_MAX)]) assert.ok(isValidEventSlug(ok), ok);
  for (const bad of [
    "", "a".repeat(EVENT_SLUG_MAX + 1), "Winter-2026", "winter 2026", "winter_2026", "winter.2026", "winter/2026", "a?b", "a#b", "a@b.org",
    "niño", "a\n", " a", "../a", "%20", undefined, null, 12, ["a"], { toString: () => "a" },
  ]) assert.equal(isValidEventSlug(bad), false, String(bad));
});

test("the suggested address is always valid, or empty when the title has nothing to use", () => {
  assert.equal(slugFromTitle("Annual Winter Educational Event - 2026"), "annual-winter-educational-event-2026");
  assert.equal(slugFromTitle("  ¡Fiesta! (2026) "), "fiesta-2026");
  assert.equal(slugFromTitle("!!!"), "");
  const long = slugFromTitle(`${"word ".repeat(40)}end`);
  assert.ok(isValidEventSlug(long) && long.length <= EVENT_SLUG_MAX && !long.endsWith("-"), long);
  assert.ok(isValidEventSlug(slugFromTitle("a".repeat(500))));
});

test("create validates before saving; editing never writes the address", () => {
  const create = readFileSync("src/app/api/admin/events/route.ts", "utf8");
  const refuse = create.indexOf("if (!isValidEventSlug(body.slug))"), save = create.indexOf("prisma.event.create(");
  assert.ok(refuse > create.indexOf("export async function POST") && save > refuse);
  const edit = readFileSync("src/app/api/admin/events/[id]/route.ts", "utf8");
  assert.ok(!/\bslug\b/.test(edit), "the edit route writes the slug: validate it there too");
});

test("the form and the Studio say what must not be in a web address", () => {
  assert.match(EVENT_SLUG_HINT, /^No names or conditions in the web address\./);
  const form = readFileSync("src/app/admin/events/new/NewEventForm.tsx", "utf8");
  assert.ok(form.includes("{EVENT_SLUG_HINT}") && form.includes("slugFromTitle(v.en)") && form.includes("maxLength={EVENT_SLUG_MAX}"));
  // the input's own pattern must agree with the server's rule
  const pattern = new RegExp(`^(?:${/pattern="([^"]+)"/.exec(form)![1]})$`, "v");
  for (const v of ["winter-2026", "a-b", "A", "a b", "a_b", ""]) assert.equal(pattern.test(v), isValidEventSlug(v), v);
  assert.ok(readFileSync("src/sanity/schemas/documents/conference.ts", "utf8").includes("No names or conditions in the web address."));
});
