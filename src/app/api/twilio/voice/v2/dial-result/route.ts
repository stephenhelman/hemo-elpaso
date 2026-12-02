import { twilioWebhook } from "@/lib/twilio/webhook";
import { dialResultStep } from "@/lib/phone/v2/steps";

export const dynamic = "force-dynamic";

/** New menu: after the forward, done if connected, otherwise voicemail. */
export const POST = twilioWebhook(({ params, query, config, twiml }) => dialResultStep({ params, query, authToken: config.authToken, callerId: config.phoneNumber, twiml }));
