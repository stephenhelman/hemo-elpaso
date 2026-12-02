import { twilioWebhook } from "@/lib/twilio/webhook";
import { acceptStep } from "@/lib/phone/v2/steps";

export const dynamic = "force-dynamic";

/** New menu: the key pressed during screening. */
export const POST = twilioWebhook(({ params, query, config, twiml }) => acceptStep({ params, query, authToken: config.authToken, callerId: config.phoneNumber, twiml }));
