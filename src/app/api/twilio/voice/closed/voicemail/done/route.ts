import { twilioWebhook } from "@/lib/twilio/webhook";
import { closedVoicemailDone } from "@/lib/phone/closed-call";

export const dynamic = "force-dynamic";

/** The caller finished their message. */
export const POST = twilioWebhook(({ params, twiml }) => closedVoicemailDone(twiml(), params.RecordingDuration));
