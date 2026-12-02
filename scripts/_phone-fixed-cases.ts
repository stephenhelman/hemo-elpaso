/**
 * The fixed phone menu's TwiML, case by case (ivr.ts). PURE: no database, no network. Used by
 * scripts/gen-phone-fixed-fixtures.ts (writes scripts/fixtures/phone-fixed/*.xml) and scripts/check-phone-fixed.ts
 * (compares byte for byte). The fixed menu is the fallback until phase 8: nothing in the new menu may change a byte of it.
 */
import { VoiceTwiml } from "../src/lib/twilio/twiml";
import { reachFrom } from "../src/lib/twilio/mode";
import { OPTION_KEYS } from "../src/lib/phone/definitions";
import { closed, dialResult, greeting, menuChoice, screen, screenAnswer, switchedOff, unanswered, voicemailDone, voicemailPrompt } from "../src/lib/phone/ivr";

const HOEP = "+19155550100", ONE = "+19155550141", FALLBACK = "+19155550149";
/** Rings are allowed to one listed number, so the dial itself is part of the fixture. */
const live = () => new VoiceTwiml(reachFrom({ TWILIO_MODE: "allowlist", TWILIO_DEV_ALLOWLIST: `${ONE},${FALLBACK}` }));
const never = async () => { throw new Error("not asked"); };

export async function fixedCases(): Promise<Record<string, string>> {
  process.env.NEXT_PUBLIC_EMAIL_DOMAIN = "hemoelpaso.org"; // spoken in the notices
  const out: Record<string, string> = {};
  const put = (name: string, tw: VoiceTwiml) => { out[name] = tw.toString(); };

  put("greeting-1", greeting(live(), 1));
  put("greeting-2", greeting(live(), 2));
  for (const digit of ["1", "2", "3"]) {
    put(`menu-digit-${digit}-ring-try1`, await menuChoice(live(), digit, 1, { numberFor: async () => ONE, callerId: HOEP }));
    put(`menu-digit-${digit}-nobody-try1`, await menuChoice(live(), digit, 1, { numberFor: async () => null, callerId: HOEP }));
  }
  put("menu-invalid-try1", await menuChoice(live(), "9", 1, { numberFor: never, callerId: HOEP }));
  put("menu-invalid-try2", await menuChoice(live(), "9", 2, { numberFor: never, callerId: HOEP }));
  put("menu-noinput-try1", await menuChoice(live(), undefined, 1, { numberFor: never, callerId: HOEP }));
  put("menu-noinput-try2", await menuChoice(live(), undefined, 2, { numberFor: never, callerId: HOEP }));

  for (const o of OPTION_KEYS) {
    put(`screen-${o}-both`, screen(live(), o));
    put(`screen-${o}-en`, screen(live(), o, ["en"]));
    put(`screen-${o}-es`, screen(live(), o, ["es"]));
    put(`dial-result-${o}-bridged`, dialResult(live(), { DialBridged: "true" }, o));
    put(`dial-result-${o}-not-bridged`, dialResult(live(), { DialBridged: "false", DialCallStatus: "completed" }, o));
    put(`voicemail-prompt-${o}`, voicemailPrompt(live(), o, true));
    put(`voicemail-prompt-${o}-over-limit`, voicemailPrompt(live(), o, false));
    put(`voicemail-done-${o}-message`, voicemailDone(live(), o, "12"));
    put(`voicemail-done-${o}-nothing`, voicemailDone(live(), o, "1"));
    put(`unanswered-${o}`, unanswered(live(), o));
  }
  put("screen-answer-1-both", screenAnswer(live(), "1"));
  put("screen-answer-1-en", screenAnswer(live(), "1", ["en"]));
  put("screen-answer-1-es", screenAnswer(live(), "1", ["es"]));
  put("screen-answer-other", screenAnswer(live(), "2"));
  put("screen-answer-none", screenAnswer(live(), undefined));

  put("switched-off-forward", switchedOff(live(), { to: FALLBACK, callerId: HOEP }));
  put("switched-off-no-fallback", switchedOff(live(), { to: null, callerId: HOEP }));
  put("closed", closed(live()));
  return out;
}
