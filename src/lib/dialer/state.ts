/**
 * What the call bar shows. PURE and safe in the browser.
 *
 * A session is ONE LINE (the board member's own connection) and a LIST OF PARTIES (the families called on it):
 *   line     how the board member is connected: this browser, or their own phone. Mute and keypad belong to it.
 *   parties  one entry per family, each with its own call id, status, end reason and result.
 *
 * Today a session has one party and its line closes when that call ends. A later "stay on the line" session (the board
 * member's leg held in a conference, families added one at a time) keeps the line open and appends parties: add an
 * "add party" step to the controller. Nothing about a party lives on the line, and nothing about the line on a party.
 * On the server a party is one phone_calls row, and its callSid is what a result is saved against.
 */
import type { CallSummary, DialError, DialOutcome, DialPurpose, DialStatus, GeneralReason, LineKind } from "./rules";

export interface CallTarget {
  /** Every purpose but a callback. */
  householdId?: string;
  /** A callback: the voicemail it returns (an id; the number never reaches the browser). */
  voicemailId?: string;
  /** An adult household member, called on their own number. */
  memberId?: string;
  purpose: DialPurpose;
  /** invitation and confirmation only */
  eventId?: string;
  /** general only: why the call is made. */
  reason?: GeneralReason;
  /** For the screen. Never sent anywhere. */
  name: string;
}

export type LineStatus = "idle" | "opening" | "open" | "reconnecting" | "closed";
export interface Line {
  kind: LineKind | null;
  status: LineStatus;
  muted: boolean;
  keypad: boolean;
  /** Keys pressed for phone menus, to show them back. */
  digits: string;
}

/** chosen: waiting for the board member to pick how to call. */
export type PartyStatus = "chosen" | "starting" | "ringing" | "connected" | "ended";
export type EndReason = DialStatus | "you_hung_up" | "dropped" | "ended";

export interface Result {
  value: DialOutcome | "";
  state: "open" | "saving" | "saved" | "skipped";
  error: DialError | "network" | null;
}

export interface Party {
  key: string;
  target: CallTarget;
  callId: string | null;
  callSid: string | null;
  status: PartyStatus;
  /** Epoch ms, for the timer. */
  connectedAt: number | null;
  end: EndReason | null;
  durationSeconds: number | null;
  /** Can a result be recorded? null = not known yet (the server hasn't been reached since the call ended). */
  recordable: boolean | null;
  result: Result;
}

/** Why the call could not be made or followed. */
export type Problem = DialError | "mic_denied" | "mic_unavailable" | "unsupported" | "connection" | "network";
/** Worth offering the buttons again. */
export const RETRYABLE: readonly Problem[] = ["mic_denied", "mic_unavailable", "unsupported", "connection", "network", "call_failed", "not_configured", "no_duty_number"];

export interface DialerSession {
  line: Line;
  parties: Party[];
  problem: Problem | null;
}
export type DialerState = DialerSession | null;

export const idleLine = (): Line => ({ kind: null, status: "idle", muted: false, keypad: false, digits: "" });
export const newParty = (key: string, target: CallTarget): Party => ({
  key, target, callId: null, callSid: null, status: "chosen", connectedAt: null, end: null, durationSeconds: null, recordable: false,
  result: { value: "", state: "open", error: null },
});

/** The party the bar is about: the last one. */
export const currentParty = (s: DialerSession): Party => s.parties[s.parties.length - 1];
export const updateParty = (s: DialerSession, key: string, patch: Partial<Party>): DialerSession => ({ ...s, parties: s.parties.map((p) => (p.key === key ? { ...p, ...patch } : p)) });

export const isLive = (s: DialerState): boolean => !!s && (s.line.status === "opening" || s.line.status === "open" || s.line.status === "reconnecting");
/** A call that happened and has no result yet (and wasn't skipped). */
export const resultPending = (p: Party): boolean => p.status === "ended" && p.recordable !== false && (p.result.state === "open" || p.result.state === "saving");
/** May another call be chosen now? */
export const isFree = (s: DialerState): boolean => !s || (!isLive(s) && !s.parties.some(resultPending));

/** A party rebuilt from the server's record (after the page was reloaded). */
export const partyFromSummary = (key: string, c: CallSummary): Party => ({
  ...newParty(key, { purpose: c.purpose, name: c.name, ...(c.householdId ? { householdId: c.householdId } : {}), ...(c.voicemailId ? { voicemailId: c.voicemailId } : {}), ...(c.memberId ? { memberId: c.memberId } : {}), ...(c.eventId ? { eventId: c.eventId } : {}), ...(c.reason ? { reason: c.reason } : {}) }),
  callId: c.callId, callSid: c.callSid, status: "ended", end: c.dialStatus ?? "ended", durationSeconds: c.durationSeconds, recordable: c.dialed && !c.outcome,
});
