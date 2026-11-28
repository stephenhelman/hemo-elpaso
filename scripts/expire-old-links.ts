/**
 * List, and optionally expire, the confirm and confirm-email links issued before a given moment that still work.
 * One-off for the fix that stopped those addresses reaching web analytics: --before is when that fix went live.
 * DRY RUN unless --expire. Prints ids, dates and counts only: no names, emails, tokens or hashes.
 *
 *   npm run links:expire-old -- --before 2026-12-01T18:00:00-07:00
 *   npm run links:expire-old -- --before 2026-12-01T18:00:00-07:00 --expire
 *
 * Uses DATABASE_URL from the environment (.env.local = dev). For production put the production DATABASE_URL in your
 * shell for that one command; --expire then asks you to type the endpoint name. See lib/old-links.ts for what
 * "expire" changes. After expiring a confirm link, send a new one from /admin/patients/<household id>.
 */
import "./_load-env";
import { createInterface } from "node:readline/promises";
import { PrismaClient } from "@prisma/client";
import { describeLink, expireOldLinks, listOldLinks, parseBefore } from "../src/lib/old-links";
import endpoints from "./db-endpoints.json";

const arg = (n: string) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : undefined; };
const die = (m: string): never => { console.error(m); process.exit(1); };

const before = parseBefore(arg("--before")) ??
  die("Usage: --before <date and time with zone, not in the future, e.g. 2026-12-01T18:00:00-07:00> [--expire]");
const expire = process.argv.includes("--expire");

const host = (() => { try { return new URL(process.env.DATABASE_URL ?? "").host; } catch { return ""; } })();
if (!host) die("DATABASE_URL is not set.");
const isProd = host.includes(endpoints.production);

async function main() {
  console.log(`Database: ${host} ${isProd ? "[PRODUCTION]" : "[not production]"}`);
  console.log(`${expire ? "EXPIRE" : "DRY RUN (list only)"}: working links issued before ${before.toISOString()}\n`);
  const prisma = new PrismaClient();
  try {
    const links = await listOldLinks(prisma, before);
    links.forEach((l) => console.log(describeLink(l)));
    const confirm = links.filter((l) => l.kind === "confirm").length;
    console.log(`\nconfirm links: ${confirm}   confirm-email links: ${links.length - confirm}`);
    if (!expire || links.length === 0) return;
    if (isProd) {
      if (!process.stdin.isTTY) die("Expiring in production needs an interactive terminal (a typed confirmation).");
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      const typed = (await rl.question(`\nType the production endpoint (${endpoints.production}) to expire these links, anything else cancels: `)).trim();
      rl.close();
      if (typed !== endpoints.production) die("Cancelled. Nothing was changed.");
    }
    const done = await expireOldLinks(prisma, links, before);
    console.log(`\nExpired: ${done.confirm} confirm, ${done.confirmEmail} confirm-email.`);
    if (done.confirm) console.log("Send a new confirmation from each household's admin page: /admin/patients/<household id>.");
  } finally {
    await prisma.$disconnect();
  }
}
main().catch((e) => die(`Failed: ${(e as Error)?.name ?? "error"}: ${(e as Error)?.message?.split("\n").pop() ?? ""}`));
