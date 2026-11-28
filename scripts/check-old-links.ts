/**
 * Listing and expiring old personal links (lib/old-links.ts). Run: npm run check:old-links
 * (db-guard refuses production; uses the DEV database). Creates two throw-away households and deletes them. It only ever
 * expires the rows it created, whatever else the database holds.
 */
import "./_load-env";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test, after } from "node:test";
import { prisma } from "../src/lib/db";
import { describeLink, expireOldLinks, listOldLinks, parseBefore } from "../src/lib/old-links";
import { reissueMemberToken, resolveConfirmToken } from "../src/lib/households/confirm";
import { CONFIRM_TOKEN_DAYS } from "../src/lib/households/constants";
import { generateToken, hashToken } from "../src/lib/tokens";

const DAY = 24 * 60 * 60 * 1000;
const tag = `ol${Date.now()}`;
const made: string[] = [];
after(async () => {
  await prisma.patient.deleteMany({ where: { id: { in: made } } }); // members and email requests cascade
  await prisma.$disconnect();
});

test("--before needs a full time with a zone, not in the future", () => {
  const now = new Date("2026-12-02T00:00:00Z");
  assert.equal(parseBefore("2026-12-01T18:00:00-07:00", new Date("2026-12-02T02:00:00Z"))?.toISOString(), "2026-12-02T01:00:00.000Z");
  assert.equal(parseBefore("2026-12-01T18:00Z", now)?.toISOString(), "2026-12-01T18:00:00.000Z");
  for (const bad of [undefined, "", "2026-12-01", "2026-12-01T18:00:00", "yesterday", "--expire", "2026-13-40T99:00:00Z", "2027-01-01T00:00:00Z"]) {
    assert.equal(parseBefore(bad, now), null, String(bad));
  }
});

test("lists only working links issued before the cutoff; expiring them deletes no household data", async () => {
  const now = new Date();
  const cutoff = new Date(now.getTime() - DAY);
  const patient = await prisma.patient.create({
    data: { email: `${tag}.home@example.org`, role: "patient", source: "web", reviewStatus: "approved", familySize: 5 },
  });
  made.push(patient.id);
  const tokens: Record<string, string> = {};
  const member = async (name: string, issuedDaysAgo: number | null, status = "pending") => {
    const raw = generateToken();
    tokens[name] = raw;
    const expires = issuedDaysAgo === null ? null : new Date(now.getTime() + (CONFIRM_TOKEN_DAYS - issuedDaysAgo) * DAY);
    return (await prisma.householdMember.create({
      data: {
        patientId: patient.id, firstName: `${name}${tag}`, lastName: "Link", relationship: "sibling", ageGroup: "18_plus", status,
        email: `${tag}.${name}@example.org`, confirmTokenHash: expires ? hashToken(raw) : null, confirmTokenExpiresAt: expires,
      },
    })).id;
  };
  const old = await member("old", 5);
  const fresh = await member("fresh", 0);
  const dead = await member("dead", CONFIRM_TOKEN_DAYS + 1);
  const confirmed = await member("confirmed", 5, "confirmed");
  const noLink = await member("nolink", null);
  const request = async (name: string, createdDaysAgo: number, expiresInDays: number, used = false) =>
    (await prisma.emailChangeRequest.create({
      data: {
        patientId: patient.id, newEmail: `${tag}.${name}@example.net`, tokenHash: hashToken(generateToken()),
        createdAt: new Date(now.getTime() - createdDaysAgo * DAY), expiresAt: new Date(now.getTime() + expiresInDays * DAY), usedAt: used ? now : null,
      },
    })).id;
  const oldMail = await request("oldmail", 2, 1);
  const freshMail = await request("freshmail", 0, 2);
  const usedMail = await request("usedmail", 2, 1, true);
  const deadMail = await request("deadmail", 4, -1);

  const mine = async () => (await listOldLinks(prisma, cutoff, now)).filter((l) => l.patientId === patient.id);
  const links = await mine();
  assert.deepEqual(links.map((l) => [l.kind, l.id]), [["confirm", old], ["confirm-email", oldMail]]);
  assert.ok(![fresh, dead, confirmed, noLink, freshMail, usedMail, deadMail].some((id) => links.some((l) => l.id === id)));
  const printed = links.map(describeLink).join("\n");
  assert.ok(printed.includes(old) && printed.includes(patient.id));
  assert.ok(!printed.includes("@") && !printed.includes(`old${tag}`) && !printed.includes(hashToken(tokens.old)), "ids and dates only");

  assert.ok(await resolveConfirmToken(tokens.old), "works before");
  const original = await prisma.householdMember.findUniqueOrThrow({ where: { id: old } });
  assert.deepEqual(await expireOldLinks(prisma, links, cutoff, now), { confirm: 1, confirmEmail: 1 });

  assert.equal(await resolveConfirmToken(tokens.old), null, "the old link is dead");
  assert.ok(await resolveConfirmToken(tokens.fresh), "a newer link still works");
  const kept = await prisma.householdMember.findUniqueOrThrow({ where: { id: old } });
  assert.equal(kept.confirmTokenHash, null);
  assert.deepEqual(
    [kept.status, kept.firstName, kept.email, kept.confirmTokenExpiresAt?.getTime()],
    ["pending", original.firstName, original.email, original.confirmTokenExpiresAt?.getTime()],
    "details and the 30-day deletion date are untouched",
  );
  assert.ok((await prisma.emailChangeRequest.findUniqueOrThrow({ where: { id: oldMail } })).expiresAt.getTime() <= now.getTime());
  assert.ok((await prisma.emailChangeRequest.findUniqueOrThrow({ where: { id: freshMail } })).expiresAt.getTime() > now.getTime());
  assert.deepEqual(await mine(), [], "a second run finds nothing");
  assert.ok(await reissueMemberToken(old), "the board can send a new link");
  assert.deepEqual(await mine(), [], "the new link is newer than the cutoff");
});

test("a link re-sent between listing and expiring is left alone", async () => {
  const now = new Date();
  const cutoff = new Date(now.getTime() - DAY);
  const patient = await prisma.patient.create({ data: { email: `${tag}.race@example.org`, role: "patient", source: "web", reviewStatus: "approved", familySize: 2 } });
  made.push(patient.id);
  const m = await prisma.householdMember.create({
    data: {
      patientId: patient.id, firstName: "Race", relationship: "sibling", ageGroup: "18_plus", status: "pending", email: `${tag}.r@example.org`,
      confirmTokenHash: hashToken(generateToken()), confirmTokenExpiresAt: new Date(now.getTime() + (CONFIRM_TOKEN_DAYS - 3) * DAY),
    },
  });
  const links = (await listOldLinks(prisma, cutoff, now)).filter((l) => l.patientId === patient.id);
  assert.equal(links.length, 1);
  const again = await reissueMemberToken(m.id);
  assert.deepEqual(await expireOldLinks(prisma, links, cutoff, now), { confirm: 0, confirmEmail: 0 });
  assert.ok(await resolveConfirmToken(again!.raw));
});

test("command line: refuses a bad --before, and without --expire only lists", () => {
  const run = (...args: string[]) => spawnSync("npx", ["tsx", "scripts/expire-old-links.ts", ...args], { encoding: "utf8" });
  const bad = run("--before", "2026-12-01");
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /Usage/);
  const dry = run("--before", new Date(Date.now() - DAY).toISOString());
  assert.equal(dry.status, 0, dry.stderr);
  assert.match(dry.stdout, /DRY RUN \(list only\)/);
  assert.match(dry.stdout, /confirm links: \d+ {3}confirm-email links: \d+/);
  const report = dry.stdout.slice(dry.stdout.indexOf("Database:")); // skip dotenv's own banner
  assert.ok(!report.includes("@") && !/Expired:/.test(report));
});
