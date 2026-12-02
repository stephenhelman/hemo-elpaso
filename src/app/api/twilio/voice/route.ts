import { twilioWebhook } from "@/lib/twilio/webhook";
import { fallbackNumber } from "@/lib/twilio/config";
import { attemptFrom, greeting, switchedOff } from "@/lib/phone/ivr";
import { closedNow } from "@/lib/phone/closed";
import { closedOpening } from "@/lib/phone/closed-call";
import { phoneSystemOn } from "@/lib/phone/system";

export const dynamic = "force-dynamic";

/**
 * Twilio, "A call comes in": the bilingual greeting and menu, or the fallback forward while the system is off. While the
 * closed switch is on (and the system is not off), every call goes to voicemail instead (lib/phone/closed-call.ts).
 */
export const POST = twilioWebhook(async ({ query, config, twiml }) => {
  const [on, closed] = await Promise.all([phoneSystemOn(), closedNow()]);
  if (!on) return switchedOff(twiml(), { to: fallbackNumber(), callerId: config.phoneNumber });
  if (closed.state === "closed") return closedOpening(twiml(), closed.endDate);
  return greeting(twiml(), attemptFrom(query.get("try")));
});
