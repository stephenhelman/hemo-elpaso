import { twilioWebhook } from "@/lib/twilio/webhook";
import { ownPhoneAccepted } from "@/lib/dialer/webhooks";

export const dynamic = "force-dynamic";

/** "Ring my phone": a key was pressed. 1 dials the family. */
export const POST = twilioWebhook(async ({ params, query, config, twiml }) => ownPhoneAccepted(twiml(), params, query.get("c"), { callerId: config.phoneNumber }));
