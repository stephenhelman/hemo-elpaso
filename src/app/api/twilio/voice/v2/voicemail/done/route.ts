import { twilioWebhook } from "@/lib/twilio/webhook";
import { VOICEMAIL_MIN_SECONDS } from "@/lib/phone/definitions";
import { doneStep } from "@/lib/phone/v2/steps";

export const dynamic = "force-dynamic";

/** New menu: the caller finished their message. */
export const POST = twilioWebhook(({ params, query, config, twiml }) => doneStep({ params, query, authToken: config.authToken, callerId: config.phoneNumber, twiml }, VOICEMAIL_MIN_SECONDS));
