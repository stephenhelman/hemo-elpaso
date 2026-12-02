/**
 * The call flow of the NEW menu, as TwiML (/api/twilio/voice/v2/*). The fixed menu (../ivr.ts) is not touched.
 *
 *   entry (/voice)          v2Opening: the opening in English then Spanish, the language step
 *   /v2/language            1 or 2. Two tries (repeating only the language step), then goodbye
 *   /v2/option              the choice, in the caller's language: ring, message (then the menu again, 6 rounds at most) or
 *                           voicemail. Two tries, then goodbye
 *   /v2/screen, /accept     on the answering phone only: "press 1 to accept", in that person's language
 *   /v2/dial-result         after the dial: nothing more if connected; else the next backup (until three have been tried or
 *                           the wait is used up: BACKUP in ../menu/backups.ts), else voicemail
 *   /v2/voicemail, /done, /recording
 *
 * PINNED per call: the menu version's WORDS and STRUCTURE (the signed call token m, ./token.ts). READ LIVE on every call:
 * who is on duty, their hours and eligibility (./ring.ts), and the phone_system switch. The "New phone menu" switch is read
 * only when a call arrives, so switching it off never cuts a call off.
 *
 * Failures:
 *   token missing, wrong or expired          the "closed" notice, then hang up (stale)
 *   database failure before a choice          the fallback number is rung with screening, or the "closed" notice if none
 *                                             (a stored version that fails the validator counts as a database failure)
 *   database failure deciding who to ring     the same
 *   database failure at the voicemail step    the shared greeting, still recorded, tagged with the option id
 * Query strings carry the token, the language, a key path (k), an option id (o), and counters (n tries, r rounds). Nothing
 * about the caller: no number, no digits, nothing is logged but a code.
 */
import { prisma } from "@/lib/db";
import { fallbackNumber } from "@/lib/twilio/config";
import type { Line, VoiceLang, VoiceTwiml } from "@/lib/twilio/twiml";
import { answererLanguages } from "../answerer";
import { MAX_CALL_SECONDS, RING_SECONDS, VOICEMAIL_MAX_SECONDS } from "../definitions";
import { BACKUP } from "../menu/backups";
import { admitRing, takeLeg, type RingAdmit } from "../ring-limits";
import { closed, dialConnected, PHONE_PATHS, screen, screenAnswer, switchedOff } from "../ivr";
import { checkMenu, RESERVED_IDS, type MenuDefinition, type MenuLang } from "../menu/definition";
import { menuScript, openingScript, type Spoken } from "../menu/script";
import { findOption, formatPath, optionAt, optionsAt, parsePath, type Path } from "../menu/tree";
import { prompt, prompts } from "../prompts";
import { phoneSystemOn } from "../system";
import { MAILBOX_ID, offerVoicemail, recordingReported, type VoicemailTag } from "../voicemail";
import { nextLeg, openRing, type Leg, type LegAt, type RingWhy } from "./ring";
import { readRingState, signRingState, type RingState } from "./ring-state";
import { newCallToken, readCallToken } from "./token";

export const V2_PATHS = {
  language: "/api/twilio/voice/v2/language",
  option: "/api/twilio/voice/v2/option",
  screen: "/api/twilio/voice/v2/screen",
  accept: "/api/twilio/voice/v2/screen/accept",
  dialResult: "/api/twilio/voice/v2/dial-result",
  voicemail: "/api/twilio/voice/v2/voicemail",
  done: "/api/twilio/voice/v2/voicemail/done",
  recording: "/api/twilio/voice/v2/voicemail/recording",
} as const;

/** Times a step is read when nothing (or something wrong) is pressed. */
export const V2_TRIES = 2;
/** Times the menu is read in one call, counting each return from a recorded message. */
export const V2_MAX_ROUNDS = 6;
const BOTH: readonly VoiceLang[] = ["en", "es"];

export interface V2Request {
  /** The signed POST fields. */
  params: Record<string, string>;
  query: URLSearchParams;
  /** The provider's auth token: the call token's key is derived from it. */
  authToken: string;
  /** HOEP's own number, shown to whoever answers. */
  callerId: string;
  twiml: () => VoiceTwiml;
  now?: Date;
}

export interface V2Deps {
  /** The approved version's menu. Null: not found or fails the validator. THROWS on a database failure. */
  loadMenu: (versionId: string) => Promise<MenuDefinition | null>;
  phoneOn: () => Promise<boolean>;
  /** The first leg of a call (the person on duty, or the first backup when the duty person can't be rung), or why none. */
  open: (optionId: string, language: MenuLang, now: Date) => Promise<{ leg: Leg | null; why: RingWhy | null }>;
  /** The leg after one that was not taken, or null. */
  next: (optionId: string, language: MenuLang, now: Date, at: LegAt) => Promise<Leg | null>;
  /** Ring limits (../ring-limits.ts). Never throw. */
  admit: (i: { callSid: string | undefined; from: string | undefined }, now: Date) => Promise<RingAdmit>;
  takeLeg: (callSid: string | undefined, now: Date) => Promise<boolean>;
  fallback: () => string | null;
  offer: typeof offerVoicemail;
  report: typeof recordingReported;
  answerer: (to: string | undefined) => Promise<readonly VoiceLang[]>;
}

async function loadApproved(versionId: string): Promise<MenuDefinition | null> {
  const row = await prisma.phoneMenuVersion.findFirst({ where: { id: versionId, status: "approved" }, select: { definition: true } });
  const checked = row ? checkMenu(row.definition, "complete") : null;
  return checked?.ok ? checked.menu : null;
}
export const v2Deps = (): V2Deps => ({
  loadMenu: loadApproved, phoneOn: () => phoneSystemOn(), open: (o, l, now) => openRing(o, l, now), next: (o, l, now, at) => nextLeg(o, l, now, at),
  admit: (i, now) => admitRing(i, now), takeLeg: (sid, now) => takeLeg(sid, now), fallback: fallbackNumber,
  offer: offerVoicemail, report: recordingReported, answerer: (to) => answererLanguages(to),
});

// ── small helpers ─────────────────────────────────────────────────────────────────────────────────────────────
const line = (s: Spoken): Line => (s.prompt ? prompt(s.prompt, s.lang) : [s.lang, s.text]);
const to = (path: string, values: Record<string, string | number>) => `${path}?${new URLSearchParams(Object.entries(values).map(([k, v]) => [k, String(v)]))}`;
const count = (v: string | null, max: number) => Math.min(max, Math.max(1, /^\d{1,3}$/.test(v ?? "") ? Number(v) : 1));
const languageOf = (v: string | null | undefined): MenuLang | null => (v === "en" || v === "es" ? v : null);
const digitLanguage = (digit: string | undefined): MenuLang | null => (digit === "1" ? "en" : digit === "2" ? "es" : null);
const errorName = (e: unknown) => (e instanceof Error ? e.name : "unknown");

/** Token, language and the rest, checked the same way by every step. */
function claimsOf(req: V2Request) {
  const token = req.query.get("m");
  const claims = readCallToken(token, req.authToken, req.now ?? new Date());
  return claims && token ? { token, versionId: claims.versionId } : null;
}

/** Not a call this line can continue: say so and hang up. */
const stale = (tw: VoiceTwiml): VoiceTwiml => closed(tw);

/** The menu of the pinned version, or null (database failure or a version that doesn't validate). Never throws. */
async function menuOrNull(deps: V2Deps, versionId: string): Promise<MenuDefinition | null> {
  try {
    const menu = await deps.loadMenu(versionId);
    if (!menu) console.error("[phone] the pinned menu version can't be played: using the fallback number");
    return menu;
  } catch (e) {
    console.error("[phone] the pinned menu version could not be read: using the fallback number", { error: errorName(e) });
    return null;
  }
}

/** Rung with the same screening as ever (the fixed menu's routes): the one number in the environment, or the notice. */
function fallbackRing(tw: VoiceTwiml, req: V2Request, deps: V2Deps): VoiceTwiml {
  const number = deps.fallback();
  if (!number) return closed(tw);
  return tw.screenedDial({
    to: number, callerId: req.callerId, ringSeconds: RING_SECONDS, maxSeconds: MAX_CALL_SECONDS,
    screenPath: `${PHONE_PATHS.screen}?o=officer`, actionPath: `${PHONE_PATHS.dialResult}?o=officer`,
  });
}

// ── language ──────────────────────────────────────────────────────────────────────────────────────────────────
const languageLines = () => openingScript().filter((s) => s.prompt === "menu_language").map(line);

function languageGather(tw: VoiceTwiml, token: string, tries: number, lines: Line[]): VoiceTwiml {
  const action = to(V2_PATHS.language, { m: token, n: tries });
  return tw.gather({ action, digits: 1, timeoutSeconds: 6 }, lines).redirect(action); // the redirect: nothing was pressed
}

/** Entry route: a new call on the current menu. The greeting and 911 in English then Spanish, then the language step. */
export const v2Opening = (tw: VoiceTwiml, versionId: string, authToken: string, now: Date): VoiceTwiml =>
  languageGather(tw, newCallToken(versionId, authToken, now), 1, openingScript().map(line));

export async function languageStep(req: V2Request, deps: V2Deps = v2Deps()): Promise<VoiceTwiml> {
  const call = claimsOf(req);
  if (!call) return stale(req.twiml());
  const tries = count(req.query.get("n"), V2_TRIES);
  const digit = req.params.Digits;
  const language = digitLanguage(digit);
  const tw = req.twiml();
  if (!language) {
    if (digit) tw.say(...prompts("invalid", BOTH));
    return tries >= V2_TRIES ? tw.say(...prompts("goodbye", BOTH)).hangup() : languageGather(tw, call.token, tries + 1, languageLines());
  }
  const menu = await menuOrNull(deps, call.versionId);
  return menu ? menuGather(tw, menu, language, { token: call.token, path: [], round: 1, tries: 1 }) : fallbackRing(tw, req, deps);
}

// ── the menu ──────────────────────────────────────────────────────────────────────────────────────────────────
interface Position { token: string; path: Path; round: number; tries: number }

function menuGather(tw: VoiceTwiml, menu: MenuDefinition, language: MenuLang, at: Position): VoiceTwiml {
  const action = to(V2_PATHS.option, { m: at.token, l: language, k: formatPath(at.path), r: at.round, n: at.tries });
  const choices = optionsAt(menu, at.path) ? menuScript(menu, language).map((o) => line(o.choice)) : [];
  return tw.gather({ action, digits: 1, timeoutSeconds: 6 }, choices).redirect(action);
}

export async function optionStep(req: V2Request, deps: V2Deps = v2Deps()): Promise<VoiceTwiml> {
  const call = claimsOf(req);
  const language = languageOf(req.query.get("l"));
  const path = parsePath(req.query.get("k"));
  if (!call || !language || !path) return stale(req.twiml());
  const now = req.now ?? new Date();
  const round = count(req.query.get("r"), V2_MAX_ROUNDS), tries = count(req.query.get("n"), V2_TRIES);
  const tw = req.twiml();

  const menu = await menuOrNull(deps, call.versionId);
  if (!menu) return fallbackRing(tw, req, deps);
  const at: Position = { token: call.token, path, round, tries };
  const again = (): VoiceTwiml => (tries >= V2_TRIES ? tw.say(prompt("goodbye", language)).hangup() : menuGather(tw, menu, language, { ...at, tries: tries + 1 }));

  const digit = req.params.Digits;
  if (!digit) return again();
  const option = /^[1-9]$/.test(digit) ? optionAt(menu, path, Number(digit)) : null;
  if (!option) {
    tw.say(prompt("invalid", language));
    return again();
  }

  const next = { m: call.token, l: language, o: option.id };
  if (option.type === "voicemail") return tw.redirect(to(V2_PATHS.voicemail, next));
  if (option.type === "message") {
    const said = menuScript(menu, language).find((o) => o.id === option.id)?.outcome;
    if (said?.type === "message") tw.say(...said.says.map(line));
    return round >= V2_MAX_ROUNDS ? tw.say(prompt("rounds_end", language)).hangup() : menuGather(tw, menu, language, { ...at, round: round + 1, tries: 1 });
  }

  // a ring option: the switch is read live, then who is on duty, their hours and their own settings
  if (!(await deps.phoneOn())) return switchedOff(tw, { to: deps.fallback(), callerId: req.callerId });
  let opened: Awaited<ReturnType<V2Deps["open"]>>;
  try {
    opened = await deps.open(option.id, language, now);
  } catch (e) {
    console.error("[phone] who to ring could not be read: using the fallback number", { error: errorName(e) });
    return fallbackRing(tw, req, deps);
  }
  if (!opened.leg) {
    console.log("[phone] nobody to ring", { option: option.id, reason: opened.why });
    return tw.redirect(to(V2_PATHS.voicemail, next));
  }
  // the limits come before the first leg: a call over one is not rung, hears no "please hold", and leaves a message
  const admitted = await deps.admit({ callSid: req.params.CallSid, from: req.params.From }, now);
  if (admitted !== "ok") {
    console.log("[phone] ring limit reached: voicemail", { option: option.id, limit: admitted });
    return tw.redirect(to(V2_PATHS.voicemail, next));
  }
  const first = opened.leg;
  const state: RingState = { tier: first.tier, next: first.next, rung: first.tier === 2 ? 1 : 0, start: first.start, startedAt: Math.floor(now.getTime() / 1000), stamp: first.stamp };
  return dial(tw, req, first, state, { ...next, o: option.id }, first.tier === 2 ? { hold: language } : {});
}

/** One leg: the "please hold" line when asked, then the screened dial. The result comes back with the state of the chain. */
function dial(tw: VoiceTwiml, req: V2Request, leg: Leg, state: RingState, ids: { m: string; l: MenuLang; o: string }, o: { hold?: MenuLang; seconds?: number } = {}): VoiceTwiml {
  if (o.hold) tw.say(prompt("backup_hold", o.hold));
  const g = signRingState(state, { callSid: req.params.CallSid ?? "", optionId: ids.o, language: ids.l }, req.authToken);
  return tw.screenedDial({
    to: leg.candidate.number, callerId: req.callerId, ringSeconds: o.seconds ?? (leg.tier === 1 ? BACKUP.tier1Seconds : BACKUP.tier2Seconds), maxSeconds: MAX_CALL_SECONDS,
    screenPath: to(V2_PATHS.screen, ids), actionPath: to(V2_PATHS.dialResult, { ...ids, g }),
  });
}

// ── ringing: the answering phone, then the end of the dial ───────────────────────────────────────────────────
/** What the answering phone's leg is told. The same address carries the ids, never the caller. */
function ringIds(req: V2Request) {
  const call = claimsOf(req), language = languageOf(req.query.get("l")), o = req.query.get("o") ?? "";
  return call && language && MAILBOX_ID.test(o) && !RESERVED_IDS.includes(o) ? { call, language, o } : null;
}

/** Runs on the answering phone, before the callers are connected: press 1 to accept, in that person's language. */
export async function screenStep(req: V2Request, deps: V2Deps = v2Deps()): Promise<VoiceTwiml> {
  const ids = ringIds(req);
  const tw = req.twiml();
  if (!ids) return tw.hangup();
  const langs = await deps.answerer(req.params.To);
  const menu = await menuOrNull(deps, ids.call.versionId);
  const outcome = menu ? menuScript(menu, ids.language).find((o) => o.id === ids.o)?.outcome : undefined;
  // a version that can't be read: the generic officer words, as the fixed menu says them
  if (outcome?.type !== "ring") return screen(tw, "officer", langs);
  const ask = langs.flatMap((l) => outcome.answererHears[l].map(line));
  return tw.gather({ action: to(V2_PATHS.accept, { m: ids.call.token, l: ids.language, o: ids.o }), digits: 1, timeoutSeconds: 8 }, [...ask, ...ask]).hangup();
}

/** "1" ends the screening TwiML without hanging up, which connects the two. Anything else refuses the call. */
export async function acceptStep(req: V2Request, deps: V2Deps = v2Deps()): Promise<VoiceTwiml> {
  if (!ringIds(req)) return req.twiml().hangup();
  return screenAnswer(req.twiml(), req.params.Digits, req.params.Digits === "1" ? await deps.answerer(req.params.To) : undefined);
}

/**
 * After a leg: done if they were connected (DialBridged). Otherwise the next backup, while fewer than three have been rung
 * and the wait still has room for another leg, then voicemail (or a notice while the system is off). The wait is counted
 * from the first ring, screening included. It decides whether a leg STARTS: a leg that has begun is never cut short.
 * A result without a valid state (a call that began before backups existed, a damaged or copied address) goes to voicemail.
 */
export async function dialResultStep(req: V2Request, deps: V2Deps = v2Deps()): Promise<VoiceTwiml> {
  const ids = ringIds(req);
  const tw = req.twiml();
  if (!ids) return stale(tw);
  if (dialConnected(req.params)) return tw.hangup();
  if (!(await deps.phoneOn())) return closed(tw);
  const { call, language, o } = ids;
  const voicemail = () => tw.redirect(to(V2_PATHS.voicemail, { m: call.token, l: language, o }));
  const now = req.now ?? new Date();
  const g = readRingState(req.query.get("g"), { callSid: req.params.CallSid, optionId: o, language }, req.authToken);
  if (!g) return voicemail();
  const remaining = BACKUP.budgetSeconds - (Math.floor(now.getTime() / 1000) - g.startedAt);
  // a leg starts only when its OWN ring time is worth having: min(15, what is left, less the hold line when it will be said) >= 8 s
  const seconds = Math.min(BACKUP.tier2Seconds, remaining - (g.tier === 1 ? BACKUP.holdSeconds : 0));
  if (g.rung >= BACKUP.rung || seconds < BACKUP.minLegSeconds) return voicemail();
  let leg: Leg | null;
  try {
    leg = await deps.next(o, language, now, g);
  } catch (e) {
    console.error("[phone] the next backup could not be read: voicemail", { error: errorName(e) });
    return voicemail();
  }
  if (!leg) return voicemail();
  if (!(await deps.takeLeg(req.params.CallSid, now))) {
    console.log("[phone] ring limit reached: voicemail", { option: o, limit: "total_limit" });
    return voicemail();
  }
  const state: RingState = { tier: 2, next: leg.next, rung: g.rung + 1, start: leg.start, startedAt: g.startedAt, stamp: leg.stamp };
  return dial(tw, req, leg, state, { m: call.token, l: language, o }, { ...(g.tier === 1 ? { hold: language } : {}), seconds });
}

// ── voicemail ─────────────────────────────────────────────────────────────────────────────────────────────────
/** The option's own words and the notices, or the shared greeting. Never throws: a message is taken either way. */
async function greetingFor(deps: V2Deps, versionId: string, optionId: string, language: MenuLang): Promise<Line[]> {
  const shared = prompts("voicemail_greeting", [language]);
  try {
    const menu = await deps.loadMenu(versionId);
    if (!menu || !findOption(menu, optionId)) return shared;
    const outcome = menuScript(menu, language).find((o) => o.id === optionId)?.outcome;
    if (outcome?.type === "ring") return outcome.unanswered.map(line);
    if (outcome?.type === "voicemail") return outcome.says.map(line);
  } catch (e) {
    console.error("[phone] the menu's own voicemail greeting could not be read: using the shared one", { error: errorName(e) });
  }
  return shared;
}

export async function voicemailStep(req: V2Request, deps: V2Deps = v2Deps()): Promise<VoiceTwiml> {
  const ids = ringIds(req);
  const tw = req.twiml();
  if (!ids) return stale(tw);
  if (!(await deps.phoneOn())) return closed(tw);
  const { call, language, o } = ids;
  const tag: VoicemailTag = { mailbox: o, language, menuVersionId: call.versionId };
  const words = await greetingFor(deps, call.versionId, o, language);
  if (!(await deps.offer({ callSid: req.params.CallSid, from: req.params.From, tag }))) return tw.say(...prompts("unanswered", [language])).hangup();
  const next = { m: call.token, l: language, o };
  return tw
    .say(...words)
    .record({ actionPath: to(V2_PATHS.done, next), statusPath: to(V2_PATHS.recording, next), maxSeconds: VOICEMAIL_MAX_SECONDS })
    .say(...prompts("voicemail_none", [language])) // reached only if nothing was recorded
    .hangup();
}

/** After the recording. Needs nothing but the language: a call that ran past its token still ends politely. */
export function doneStep(req: V2Request, minSeconds: number): VoiceTwiml {
  const language = languageOf(req.query.get("l"));
  const tw = req.twiml();
  if (!language) return tw.hangup();
  const seconds = req.params.RecordingDuration;
  const nothing = !!seconds && Number(seconds) >= 0 && Number(seconds) < minSeconds;
  return tw.say(...prompts(nothing ? "voicemail_none" : "voicemail_thanks", [language])).hangup();
}

/** The provider says the recording is ready. Without a good token the message is still kept: it just has no new-menu tag. */
export async function recordingStep(req: V2Request, deps: V2Deps = v2Deps()): Promise<VoiceTwiml> {
  const ids = ringIds(req);
  const duration = Number(req.params.RecordingDuration ?? "");
  await deps.report({
    callSid: req.params.CallSid,
    recordingSid: req.params.RecordingSid || null,
    status: req.params.RecordingStatus,
    durationSeconds: req.params.RecordingDuration && Number.isInteger(duration) && duration >= 0 ? duration : null,
    tag: ids ? { mailbox: ids.o, language: ids.language, menuVersionId: ids.call.versionId } : null,
  });
  return req.twiml();
}
