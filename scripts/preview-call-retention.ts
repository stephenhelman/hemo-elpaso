/**
 * READ ONLY. How many call records are older than the 1-year retention period, so would be deleted by the daily job:
 *   npm run retention:preview-calls
 * Against production, give its DATABASE_URL for this one command (a value in the shell wins over .env.local):
 *   DATABASE_URL='postgresql://…' npm run retention:preview-calls
 * Counts and dates only: no names, ids or numbers. It writes nothing.
 */
import "./_load-env";
import { prisma } from "../src/lib/db";
import { CALL_RECORD_DAYS } from "../src/lib/phone/definitions";
import endpoints from "./db-endpoints.json";

const day = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : "none");

async function main() {
  const host = (() => { try { return new URL(process.env.DATABASE_URL ?? "").host; } catch { return "(unset)"; } })();
  console.log(`Database: ${host} ${host.includes(endpoints.production) ? "[PRODUCTION]" : "[not production]"}. Read only.`);
  const now = new Date(), cutoff = new Date(now.getTime() - CALL_RECORD_DAYS * 86_400_000);
  console.log(`Today ${day(now)}; records from before ${cutoff.toISOString()} are past ${CALL_RECORD_DAYS} days.\n`);

  for (const source of ["manual", "dialer"]) {
    const [total, due, oldest] = await Promise.all([
      prisma.invitationCallLog.count({ where: { source } }),
      prisma.invitationCallLog.count({ where: { source, calledAt: { lt: cutoff } } }),
      prisma.invitationCallLog.aggregate({ where: { source }, _min: { calledAt: true } }),
    ]);
    const first = oldest._min.calledAt;
    const firstDue = first ? new Date(first.getTime() + CALL_RECORD_DAYS * 86_400_000) : null;
    console.log(`invitation_call_logs, ${source === "manual" ? "logged by hand" : "written by the dialer"}: ${due} of ${total} would be deleted today. Oldest ${day(first)}${firstDue && due === 0 ? `, due after ${day(firstDue)}` : ""}.`);
  }
  // the dialer's own table exists only once its migration is deployed
  try {
    const [total, due] = await Promise.all([prisma.phoneCall.count(), prisma.phoneCall.count({ where: { createdAt: { lt: cutoff } } })]);
    console.log(`phone_calls (dialer): ${due} of ${total} would be deleted today.`);
  } catch (e) {
    if ((e as { code?: string }).code !== "P2021") throw e;
    console.log("phone_calls (dialer): the table is not in this database yet.");
  }
}
main()
  .catch((e) => { console.error("preview failed", { error: e instanceof Error ? e.name : "unknown", code: (e as { code?: string }).code }); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
