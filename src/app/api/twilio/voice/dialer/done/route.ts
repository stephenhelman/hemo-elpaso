import { twilioWebhook } from "@/lib/twilio/webhook";
import { dialEnded } from "@/lib/dialer/webhooks";

export const dynamic = "force-dynamic";

/** The dial to the family is over: end the board member's leg. */
export const POST = twilioWebhook(async ({ params, query, twiml }) => dialEnded(twiml(), params, query.get("c")));
