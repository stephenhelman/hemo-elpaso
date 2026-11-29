/**
 * One-time conversion for the settings-only admin rule: any Patient with role "admin" who ALSO holds an active board
 * role becomes role "board" (they keep their board roles and data permissions through their own account). Pure
 * "admin" accounts with no board role are left alone. Dry-run unless --apply. Run after db:migrate, before the
 * new code serves traffic.
 *   npx tsx scripts/db-guard.ts && npx tsx scripts/convert-admin-to-officer.ts [--apply]
 */
import "./_load-env";
import { PrismaClient } from "@prisma/client";
import { emailDomain } from "../src/lib/site";
import { isRoleAddress } from "../src/lib/identity/role-addresses";

async function main() {
  const apply = process.argv.includes("--apply");
  const prisma = new PrismaClient();
  try {
    const found = await prisma.patient.findMany({
      where: { role: "admin", boardRoles: { some: { active: true } } },
      select: { id: true, email: true, boardRoles: { where: { active: true }, select: { role: true } } },
    });
    // a board record can't be on a role address (admin@ included): those are left alone, to be settled by hand
    const rows = found.filter((r) => !isRoleAddress(r.email, emailDomain()));
    for (const r of found) if (!rows.includes(r)) console.log(`Skipping ${r.id}: its email is a role address.`);
    for (const r of rows) console.log(`${apply ? "Converting" : "Would convert"} ${r.id} (admin -> board), roles: ${r.boardRoles.map((b) => b.role).join(", ")}`);
    if (apply && rows.length) {
      const { count } = await prisma.patient.updateMany({ where: { id: { in: rows.map((r) => r.id) } }, data: { role: "board" } });
      console.log(`${count} account(s) converted.`);
    }
    if (!rows.length) console.log("Nothing to convert.");
  } finally {
    await prisma.$disconnect();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
