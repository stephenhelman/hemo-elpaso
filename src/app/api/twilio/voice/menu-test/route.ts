import { twilioWebhook } from "@/lib/twilio/webhook";
import { answerTest } from "@/lib/phone/menu/test-webhooks";

export const dynamic = "force-dynamic";

/** A test call of the draft menu was answered. */
export const POST = twilioWebhook(({ params, query, config }) => answerTest({ params, query, authToken: config.authToken }));
