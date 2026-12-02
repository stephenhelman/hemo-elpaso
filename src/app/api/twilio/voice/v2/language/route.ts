import { twilioWebhook } from "@/lib/twilio/webhook";
import { languageStep } from "@/lib/phone/v2/steps";

export const dynamic = "force-dynamic";

/** New menu: the language step (1 English, 2 Spanish). */
export const POST = twilioWebhook(({ params, query, config, twiml }) => languageStep({ params, query, authToken: config.authToken, callerId: config.phoneNumber, twiml }));
