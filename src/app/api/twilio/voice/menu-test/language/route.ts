import { twilioWebhook } from "@/lib/twilio/webhook";
import { languageTest } from "@/lib/phone/menu/test-webhooks";

export const dynamic = "force-dynamic";

/** Test call: the language chosen. */
export const POST = twilioWebhook(({ params, query, config }) => languageTest({ params, query, authToken: config.authToken }));
