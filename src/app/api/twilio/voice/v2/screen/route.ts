import { twilioWebhook } from "@/lib/twilio/webhook";
import { screenStep } from "@/lib/phone/v2/steps";

export const dynamic = "force-dynamic";

/** New menu: runs on the answering phone, before the callers are connected: press 1 to accept. */
export const POST = twilioWebhook(({ params, query, config, twiml }) => screenStep({ params, query, authToken: config.authToken, callerId: config.phoneNumber, twiml }));
