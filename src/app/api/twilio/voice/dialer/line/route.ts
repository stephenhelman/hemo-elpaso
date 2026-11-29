import { twilioWebhook } from "@/lib/twilio/webhook";
import { ownLegEnded } from "@/lib/dialer/webhooks";

export const dynamic = "force-dynamic";

/** "Ring my phone": the board member's own leg is over. */
export const POST = twilioWebhook(async ({ params, query, twiml }) => {
  await ownLegEnded(params, query.get("c"));
  return twiml();
});
