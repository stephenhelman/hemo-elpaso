import { twilioWebhook } from "@/lib/twilio/webhook";
import { familyLeg } from "@/lib/dialer/webhooks";

export const dynamic = "force-dynamic";

/** The family's leg was answered or ended. */
export const POST = twilioWebhook(async ({ params, twiml }) => {
  await familyLeg(params);
  return twiml();
});
