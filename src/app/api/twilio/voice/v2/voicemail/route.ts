import { twilioWebhook } from "@/lib/twilio/webhook";
import { voicemailStep } from "@/lib/phone/v2/steps";

export const dynamic = "force-dynamic";

/** New menu: the voicemail greeting and the beep, within the caller's daily limit. */
export const POST = twilioWebhook(({ params, query, config, twiml }) => voicemailStep({ params, query, authToken: config.authToken, callerId: config.phoneNumber, twiml }));
