import { twilioWebhook } from "@/lib/twilio/webhook";
import { optionStep } from "@/lib/phone/v2/steps";

export const dynamic = "force-dynamic";

/** New menu: a choice in the caller's language. */
export const POST = twilioWebhook(({ params, query, config, twiml }) => optionStep({ params, query, authToken: config.authToken, callerId: config.phoneNumber, twiml }));
