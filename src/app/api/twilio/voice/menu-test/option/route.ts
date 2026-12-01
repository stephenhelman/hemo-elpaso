import { twilioWebhook } from "@/lib/twilio/webhook";
import { optionTest } from "@/lib/phone/menu/test-webhooks";

export const dynamic = "force-dynamic";

/** Test call: a menu choice. */
export const POST = twilioWebhook(({ params, query, config }) => optionTest({ params, query, authToken: config.authToken }));
