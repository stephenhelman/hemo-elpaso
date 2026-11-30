import { twilioWebhook } from "@/lib/twilio/webhook";
import { screenAnswer } from "@/lib/phone/ivr";
import { answererLanguages } from "@/lib/phone/answerer";
import { isOptionKey } from "@/lib/phone/definitions";

export const dynamic = "force-dynamic";

/** The key pressed during screening. */
export const POST = twilioWebhook(async ({ params, query, twiml }) => {
  if (!isOptionKey(query.get("o"))) return twiml().hangup();
  // only "1" says anything back, so only then is the language looked up
  return screenAnswer(twiml(), params.Digits, params.Digits === "1" ? await answererLanguages(params.To) : undefined);
});
