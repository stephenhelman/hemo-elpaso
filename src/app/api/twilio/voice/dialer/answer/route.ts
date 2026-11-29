import { twilioWebhook } from "@/lib/twilio/webhook";
import { ownPhoneAnswered } from "@/lib/dialer/webhooks";

export const dynamic = "force-dynamic";

/** "Ring my phone": the board member picked up. Asks for 1 before anyone is dialed. */
export const POST = twilioWebhook(async ({ params, query, twiml }) => ownPhoneAnswered(twiml(), params, query.get("c")));
