import { NextRequest, NextResponse } from "next/server";
import { clearEndedEventTokens, purgeBoardCallRecords, purgeEmailChangeRequests, purgeMergedTombstones, purgeOldLogs, purgeOldPledges, purgeSigninRecords } from "@/lib/retention";
import { purgeUnmatchedIdentities } from "@/lib/identity/admin";
import { runVoicemailRetention } from "@/lib/phone/voicemail";
import { purgeCallRecords } from "@/lib/phone/call-records";
import { checkSigninGateHealth } from "@/lib/signin/health";
import { runRingLimitRetention } from "@/lib/phone/ring-limits";

// Reads request headers and the database: never prerender at build time.
export const dynamic = "force-dynamic";

/**
 * Daily retention job (vercel.json). Same protection as the other crons: Bearer CRON_SECRET.
 * Deletes only what the Privacy Policy says: expired event links/QR codes, old email logs, old audit logs, unmatched sign-in records after 30 days, merge tombstones after 12 months.
 * Voicemail: deleted at the phone provider after 30 days, then marked here. Call records: deleted at the provider after
 * 1 year, and so are our own call records (the board dialer's and the call lists'). Ring limits (new menu): the caller hash goes after
 * a day, the row after a year. Signed confidentiality pledges: 7 years after the member left the board. Failures are retried the next day and make the run answer 500 so it shows up in the logs.
 * It NEVER deletes households: those are listed on /admin/inactive-households for the President/VP.
 * Logs counts only.
 */
export async function GET(request: NextRequest) {
  if (request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  // each part runs even if another fails
  const records = await runRecordRetention();
  const voicemail = await runVoicemailRetention().catch((e) => {
    console.error("retention: voicemail failed", { error: e instanceof Error ? e.name : "unknown" });
    return null;
  });
  if (voicemail) console.info("voicemail retention run", voicemail);
  const calls = await purgeCallRecords().catch((e) => {
    console.error("retention: call records failed", { error: e instanceof Error ? e.name : "unknown" });
    return null;
  });
  if (calls) console.info("call record retention run", calls);
  const ring = await runRingLimitRetention().catch((e) => {
    console.error("retention: ring limits failed", { error: e instanceof Error ? e.name : "unknown" });
    return null;
  });
  if (ring) console.info("ring limit retention run", ring);
  const ok = !!records && voicemail?.failed === 0 && calls?.failed === 0 && !!ring;
  return NextResponse.json({ ok, ...records, voicemail, calls, ring }, { status: ok ? 200 : 500 });
}

async function runRecordRetention() {
  try {
    const tokens = await clearEndedEventTokens();
    const logs = await purgeOldLogs();
    const signIns = await purgeUnmatchedIdentities(); // sign-ins that never matched a household: 30 days
    const merged = await purgeMergedTombstones(); // merge tombstones: 12 months
    const emailChanges = await purgeEmailChangeRequests(); // used / expired email-change links
    const boardCalls = await purgeBoardCallRecords(); // dialer records and call list entries: 1 year
    const pledges = await purgeOldPledges(); // signed pledges: 7 years after leaving the board
    const signinRecords = await purgeSigninRecords(); // sign-in code log 30 days, expired passes
    const gateAlert = await checkSigninGateHealth(); // one line to president@ and vicepresident@ if no codes went out for a day while some were refused
    console.info("retention run", { ...tokens, ...logs, ...signIns, ...merged, ...emailChanges, ...boardCalls, ...pledges, ...signinRecords, gateAlert });
    return { tokens, logs, signIns, merged, emailChanges, boardCalls, pledges, signinRecords, gateAlert };
  } catch {
    console.error("retention: failed");
    return null;
  }
}
