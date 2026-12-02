import { twilioWebhook } from "@/lib/twilio/webhook";
import { fallbackNumber } from "@/lib/twilio/config";
import { attemptFrom, greeting, switchedOff } from "@/lib/phone/ivr";
import { closedOpening } from "@/lib/phone/closed-call";
import { readEntry } from "@/lib/phone/entry";
import { v2Opening } from "@/lib/phone/v2/steps";

export const dynamic = "force-dynamic";

/**
 * Twilio, "A call comes in". In this order: the phone_system switch is off -> the fallback forward; the closed switch is on
 * -> voicemail for everyone (lib/phone/closed-call.ts); the New phone menu switch is on with a valid approved version ->
 * the new menu (lib/phone/v2/steps.ts); otherwise today's fixed menu. The three are read together (lib/phone/entry.ts).
 */
export const POST = twilioWebhook(async ({ query, config, twiml }) => {
  const now = new Date();
  const entry = await readEntry(now);
  if (!entry.on) return switchedOff(twiml(), { to: fallbackNumber(), callerId: config.phoneNumber });
  if (entry.closed.state === "closed") return closedOpening(twiml(), entry.closed.endDate);
  if (entry.v2) return v2Opening(twiml(), entry.v2.versionId, config.authToken, now);
  return greeting(twiml(), attemptFrom(query.get("try")));
});
