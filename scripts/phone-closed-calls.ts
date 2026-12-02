/**
 * Manual walkthrough of the closed switch in capture mode (nothing rings, nothing is recorded, no real email).
 * Run: npx tsx scripts/phone-closed-calls.ts            prints what a call arriving NOW hears, and the switch's state
 *      npx tsx scripts/phone-closed-calls.ts --voicemail   also takes a closed voicemail (writes ONE row to the DEV database)
 * Set, change and clear the switch on Settings → Phone (npm run dev); each change writes an .email-outbox/ file per officer.
 * Reads the DEV database (db-guard refuses production). Fake provider credentials: it never contacts the provider.
 */
import "./_load-env";
import { createHmac, randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { prisma } from "../src/lib/db";
import { closedView } from "../src/lib/phone/closed";
import { POST as voice } from "../src/app/api/twilio/voice/route";
import { POST as closedVoicemail } from "../src/app/api/twilio/voice/closed/voicemail/route";

const SID = `AC${"9".repeat(32)}`, TOKEN = "walkthrough-token", BASE = "https://hemoelpaso.org";
Object.assign(process.env, { TWILIO_ACCOUNT_SID: SID, TWILIO_AUTH_TOKEN: TOKEN, TWILIO_PHONE_NUMBER: "+19155550100", NEXT_PUBLIC_SITE_URL: BASE });

async function call(handler: (r: NextRequest) => Promise<Response>, path: string) {
  const all = { AccountSid: SID, CallSid: `CA${randomUUID().replace(/-/g, "")}`, From: "+19155550177" };
  const sig = createHmac("sha1", TOKEN).update(`${BASE}${path}` + Object.keys(all).sort().map((k) => k + all[k as keyof typeof all]).join("")).digest("base64");
  const res = await handler(new NextRequest(`${BASE}${path}`, { method: "POST", body: new URLSearchParams(all).toString(), headers: { "content-type": "application/x-www-form-urlencoded", "x-twilio-signature": sig } }));
  return { status: res.status, xml: await res.text() };
}
const says = (xml: string) => Array.from(xml.matchAll(/<(Say|Gather|Redirect|Record|Hangup|Dial)\b[^>]*?(?:>([^<]*)<\/\1>|\/?>)/g)).map((m) => `${m[1]}${m[2] ? `: ${m[2]}` : ""}`);

(async () => {
  console.log("switch:", JSON.stringify(await closedView()));
  const entry = await call(voice, "/api/twilio/voice");
  console.log(`\nGET the call (/api/twilio/voice) -> ${entry.status}`);
  for (const l of says(entry.xml)) console.log("  ", l);
  if (process.argv.includes("--voicemail")) {
    process.env.TWILIO_MODE = "allowlist"; // so the TwiML shows <Record>; the allowlist is empty, nothing can ring
    const vm = await call(closedVoicemail, "/api/twilio/voice/closed/voicemail");
    console.log(`\n(/api/twilio/voice/closed/voicemail) -> ${vm.status}`);
    for (const l of says(vm.xml)) console.log("  ", l);
  }
  await prisma.$disconnect();
})();
