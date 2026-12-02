import { twilioWebhook } from "@/lib/twilio/webhook";
import { CLOSED_TAG, closedVoicemail } from "@/lib/phone/closed-call";
import { closed } from "@/lib/phone/ivr";
import { offerVoicemail } from "@/lib/phone/voicemail";
import { phoneSystemOn } from "@/lib/phone/system";

export const dynamic = "force-dynamic";

/** The beep, within the caller's daily limit, for a call taken while the closed switch is on. Never while the phone system is off. */
export const POST = twilioWebhook(async ({ params, twiml }) => {
  if (!(await phoneSystemOn())) return closed(twiml());
  return closedVoicemail(twiml(), await offerVoicemail({ callSid: params.CallSid, from: params.From, tag: CLOSED_TAG }));
});
