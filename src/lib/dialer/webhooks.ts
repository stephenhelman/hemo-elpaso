/**
 * What the provider asks while a dialer call runs (app/api/twilio/voice/dialer/*, all behind the signature check).
 *
 *   browser line   browserCall: the browser connected with a call id; check everything again and dial the family
 *   phone line     ownPhoneAnswered: the board member picked up; ask for 1. ownPhoneAccepted: check again and dial
 *   both           familyLeg and dialEnded record what happened; ownLegEnded closes a "Ring my phone" call
 *
 * A signed request proves it came from the provider, not that the call is still allowed: consent, merge, permission, the
 * pledge, the event and the switch are read again before anything is dialed. The board member's number never appears here or in the TwiML.
 */
import { prisma } from "@/lib/db";
import type { PhoneCall } from "@prisma/client";
import { phoneDialerOn } from "@/lib/phone/system";
import { prompt, prompts } from "@/lib/phone/prompts";
import type { VoiceTwiml } from "@/lib/twilio/twiml";
import { hasCurrentPledge, isOfficer, loadActor } from "./actor";
import { mayDialEvent } from "./caller-list";
import { callbackNumber } from "./callback";
import { resolveTarget } from "./target";
import { MAX_DIAL_SECONDS, RING_FAMILY_SECONDS, START_TTL_MS, canDialFor, finalStatus, twilioIdentity, type DialPurpose, type DialStatus } from "./rules";

const PATH = "/api/twilio/voice/dialer";
const BOTH = ["en", "es"] as const;
const CALL_SID = /^CA[0-9a-fA-F]{32}$/;
type Params = Record<string, string>;
export interface WebhookDeps { switchOn?: () => Promise<boolean>; now?: Date }

const finish = (callRowId: string, status: DialStatus, now: Date, seconds = 0) =>
  prisma.phoneCall.updateMany({ where: { id: callRowId, endedAt: null }, data: { endedAt: now, dialStatus: status, durationSeconds: seconds } });

/** Bind the provider's call id to the row, once. False if the row already belongs to another call. */
async function bind(row: PhoneCall, callSid: string, now: Date): Promise<boolean> {
  if (!CALL_SID.test(callSid)) return false;
  if (row.callSid) return row.callSid === callSid;
  if (now.getTime() - row.createdAt.getTime() > START_TTL_MS) return false;
  await prisma.phoneCall.updateMany({ where: { id: row.id, callSid: null }, data: { callSid, startedAt: now } });
  return (await prisma.phoneCall.findUnique({ where: { id: row.id }, select: { callSid: true } }))?.callSid === callSid;
}

/** May this call still be made? The number to dial, or null. */
async function stillAllowed(row: PhoneCall, deps: WebhookDeps): Promise<string | null> {
  if (!row.userId || !(await (deps.switchOn ?? phoneDialerOn)())) return null;
  // a callback is allowed by its assignment (and the person still being eligible), read fresh, never by a permission
  if (row.purpose === "callback") return row.voicemailId ? callbackNumber(row.userId, row.voicemailId) : null;
  const actor = await loadActor(row.userId);
  if (!actor || !canDialFor(actor.can, isOfficer(actor), row.purpose as DialPurpose)) return null;
  if (!(await hasCurrentPledge(actor.id))) return null;
  // only event calls have an event to check; a review or general call is allowed by the permission rule above
  if ((row.purpose === "invitation" || row.purpose === "confirmation") && !(row.eventId && (await mayDialEvent(actor.can, row.eventId, deps.now)))) return null;
  if (!row.householdId) return null; // only a callback has none, and it is never allowed here (canDialFor)
  const target = await resolveTarget(row.householdId, row.memberId);
  return target.ok ? target.number : null;
}

async function dial(t: VoiceTwiml, row: PhoneCall, number: string, callerId: string, now: Date) {
  await prisma.phoneCall.updateMany({ where: { id: row.id, dialedAt: null }, data: { dialedAt: now } });
  return t.familyDial({ to: number, callerId, statusPath: `${PATH}/status`, actionPath: `${PATH}/done?c=${row.id}`, ringSeconds: RING_FAMILY_SECONDS, maxSeconds: MAX_DIAL_SECONDS });
}

const find = (callRowId: string | null, mode: "browser" | "phone") =>
  callRowId ? prisma.phoneCall.findFirst({ where: { id: callRowId, mode } }) : Promise.resolve(null);

/**
 * The TwiML App's voice URL. The browser controls every custom parameter, so only `callId` is read, and it must name a
 * call that the SAME signed-in person (From is the identity in their token) started moments ago.
 */
export async function browserCall(t: VoiceTwiml, params: Params, o: { appSid: string; callerId: string }, deps: WebhookDeps = {}) {
  const now = deps.now ?? new Date();
  const refuse = () => t.say(...prompts("dialer_unavailable", BOTH)).hangup();
  const row = await find(params.callId ?? null, "browser");
  if (!row?.userId || params.ApplicationSid !== o.appSid || params.From !== `client:${twilioIdentity(row.userId)}` || row.endedAt) return refuse();
  if (!(await bind(row, params.CallSid ?? "", now))) return refuse();
  const number = await stillAllowed(row, deps);
  if (!number) { await finish(row.id, "refused", now); return refuse(); }
  return dial(t, row, number, o.callerId, now);
}

/** "Ring my phone" was answered. Nobody is dialed until 1 is pressed, so a voicemail can't connect a family. */
export async function ownPhoneAnswered(t: VoiceTwiml, params: Params, callRowId: string | null, deps: WebhookDeps = {}) {
  const row = await find(callRowId, "phone");
  if (!row || row.endedAt || !(await bind(row, params.CallSid ?? "", deps.now ?? new Date()))) return t.say(...prompts("dialer_unavailable", BOTH)).hangup();
  return t
    .gather({ action: `${PATH}/connect?c=${row.id}`, digits: 1, timeoutSeconds: 8 }, [prompt("dialer_screen", "en"), prompt("dialer_screen", "es")])
    .say(...prompts("dialer_not_accepted", BOTH))
    .hangup();
}

export async function ownPhoneAccepted(t: VoiceTwiml, params: Params, callRowId: string | null, o: { callerId: string }, deps: WebhookDeps = {}) {
  const now = deps.now ?? new Date();
  const row = await find(callRowId, "phone");
  if (!row || row.endedAt || !row.callSid || row.callSid !== params.CallSid) return t.say(...prompts("dialer_unavailable", BOTH)).hangup();
  if (params.Digits !== "1") {
    await finish(row.id, "not_accepted", now);
    return t.say(...prompts("dialer_not_accepted", BOTH)).hangup();
  }
  const number = await stillAllowed(row, deps);
  if (!number) { await finish(row.id, "refused", now); return t.say(...prompts("dialer_unavailable", BOTH)).hangup(); }
  return dial(t, row, number, o.callerId, now);
}

/** The family's leg: answered, then over. Matched by the board member's leg (ParentCallSid). */
export async function familyLeg(params: Params, deps: WebhookDeps = {}) {
  const now = deps.now ?? new Date();
  if (!CALL_SID.test(params.ParentCallSid ?? "")) return;
  const row = await prisma.phoneCall.findUnique({ where: { callSid: params.ParentCallSid } });
  if (!row?.dialedAt) return;
  if (params.CallStatus === "in-progress" || params.CallStatus === "answered") {
    await prisma.phoneCall.updateMany({ where: { id: row.id, answeredAt: null, endedAt: null }, data: { answeredAt: now } });
    return;
  }
  const status = finalStatus(params.CallStatus);
  if (status) await finish(row.id, status, now, status === "completed" ? seconds(params.CallDuration) : 0);
}

const seconds = (v: string | undefined) => (v && /^\d{1,6}$/.test(v) ? Number(v) : 0);

/** The dial is over (answered or not): the board member's leg ends. On their own phone they are told what happened. */
export async function dialEnded(t: VoiceTwiml, params: Params, callRowId: string | null, deps: WebhookDeps = {}) {
  const now = deps.now ?? new Date();
  const row = callRowId ? await prisma.phoneCall.findUnique({ where: { id: callRowId } }) : null;
  if (!row || !row.callSid || row.callSid !== params.CallSid) return t.hangup();
  // no DialCallStatus: nothing was dialed (test mode)
  const status = params.DialCallStatus ? finalStatus(params.DialCallStatus) ?? "failed" : "captured";
  await finish(row.id, status, now, status === "completed" ? seconds(params.DialCallDuration) : 0);
  if (row.mode === "phone" && (status === "busy" || status === "no_answer" || status === "failed")) {
    t.say(...prompts(status === "busy" ? "dialer_busy" : status === "no_answer" ? "dialer_no_answer" : "dialer_failed", BOTH));
  }
  return t.hangup();
}

/** "Ring my phone": the board member's own leg is over. */
export async function ownLegEnded(params: Params, callRowId: string | null, deps: WebhookDeps = {}) {
  const now = deps.now ?? new Date();
  const row = await find(callRowId, "phone");
  if (!row || row.endedAt || !(await bind(row, params.CallSid ?? "", now))) return;
  const status = finalStatus(params.CallStatus);
  if (!status) return;
  if (!row.dialedAt) await finish(row.id, status === "completed" ? "not_accepted" : "line_not_answered", now);
  // the family was dialed but no report about their leg has arrived: they hung up with it
  else await finish(row.id, row.answeredAt ? "completed" : "canceled", now, row.answeredAt ? Math.max(0, Math.round((now.getTime() - row.answeredAt.getTime()) / 1000)) : 0);
}
