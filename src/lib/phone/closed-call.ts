/**
 * What a call hears while the closed switch is on. PURE apart from the TwiML outbox: unit-tested in
 * scripts/check-phone-closed.ts. Works whether or not the new menu is on, and never touches ./ivr.ts.
 *
 *   /voice                          opening in English, then Spanish; the closed notice in both; then on to voicemail
 *   /voice/closed/voicemail         the voicemail notices in both languages and the beep (within the daily limits)
 *   /voice/closed/voicemail/done    thanks, after the caller finishes
 *   /voice/closed/voicemail/recording  the provider reports the recording (lib/phone/voicemail.ts)
 *
 * The recording is reached only by a redirect, so a caller who has hung up never uses up their daily allowance. Messages
 * are filed under the reserved mailbox "closed", language en+es (lib/phone/closed-rules.ts).
 */
import type { VoiceTwiml } from "@/lib/twilio/twiml";
import { CLOSED_MAILBOX, spokenDay } from "./closed-rules";
import { VOICEMAIL_MAX_SECONDS, VOICEMAIL_MIN_SECONDS } from "./definitions";
import { closed } from "./ivr";
import { closedNoticeText, prompt, prompts } from "./prompts";
import type { VoicemailTag } from "./voicemail";

export const CLOSED_PATHS = {
  voicemail: "/api/twilio/voice/closed/voicemail",
  done: "/api/twilio/voice/closed/voicemail/done",
  recording: "/api/twilio/voice/closed/voicemail/recording",
} as const;

export const CLOSED_TAG: VoicemailTag = { mailbox: CLOSED_MAILBOX, language: "en+es", menuVersionId: null };
const BOTH = ["en", "es"] as const;

/** Greeting and 911 in English, then in Spanish; then the closed notice in each; then voicemail. */
export function closedOpening(tw: VoiceTwiml, endDate: string): VoiceTwiml {
  for (const lang of BOTH) tw.say(prompt("welcome", lang), prompt("emergency", lang));
  for (const lang of BOTH) tw.say([lang, closedNoticeText(spokenDay(endDate, lang), lang)]);
  return tw.redirect(CLOSED_PATHS.voicemail);
}

/** `record` is lib/phone/voicemail.ts's answer: false when the caller is over a limit or voicemail can't work. */
export function closedVoicemail(tw: VoiceTwiml, record: boolean): VoiceTwiml {
  if (!record) return closed(tw);
  return tw
    .say(...prompts("voicemail_notices", BOTH))
    .record({ actionPath: CLOSED_PATHS.done, statusPath: CLOSED_PATHS.recording, maxSeconds: VOICEMAIL_MAX_SECONDS })
    .say(...prompts("voicemail_none", BOTH)) // reached only if nothing was recorded
    .hangup();
}

export function closedVoicemailDone(tw: VoiceTwiml, seconds: string | undefined): VoiceTwiml {
  const nothing = !!seconds && Number(seconds) >= 0 && Number(seconds) < VOICEMAIL_MIN_SECONDS;
  return tw.say(...prompts(nothing ? "voicemail_none" : "voicemail_thanks", BOTH)).hangup();
}
