import { twilioWebhook } from "@/lib/twilio/webhook";
import { recordingStep } from "@/lib/phone/v2/steps";

export const dynamic = "force-dynamic";

/** New menu: recording status callback. Safe to receive twice. */
export const POST = twilioWebhook(({ params, query, config, twiml }) => recordingStep({ params, query, authToken: config.authToken, callerId: config.phoneNumber, twiml }));
