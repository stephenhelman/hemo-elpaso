import { twilioWebhook } from "@/lib/twilio/webhook";
import { dialerConfig } from "@/lib/twilio/config";
import { browserCall } from "@/lib/dialer/webhooks";

export const dynamic = "force-dynamic";

/** The dialer TwiML App's voice URL: a board member's browser connected. */
export const POST = twilioWebhook(async ({ params, config, twiml }) => browserCall(twiml(), params, { appSid: dialerConfig().twimlAppSid, callerId: config.phoneNumber }));
