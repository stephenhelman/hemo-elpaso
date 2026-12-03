/**
 * The board dialer's rules. PURE (no DB, no Next, no SDK) and safe in the browser: unit-tested in
 * scripts/check-phone-dialer-ui.ts.
 *
 * A board member calls a family from HOEP's number, one of two ways:
 *   browser  the call runs in the page (microphone and speaker)
 *   phone    "Ring my phone": the board member's verified duty number rings first, they press 1, the family is dialed
 * The browser only ever names a household (or an adult member) by id. The server looks the number up.
 */
import { siteParts } from "@/lib/datetime";
import { CALL_OUTCOMES } from "@/lib/rsvp/request-rules";
import type { Permission } from "@/lib/permission-catalog";
import { CALLBACK_OUTCOMES } from "@/lib/phone/callback-rules";

export const LINE_KINDS = ["browser", "phone"] as const;
export type LineKind = (typeof LINE_KINDS)[number];
export const isLineKind = (v: unknown): v is LineKind => (LINE_KINDS as readonly unknown[]).includes(v);

/**
 * invitation / confirmation: an event's call list. verification: the registration review queue. callback: a voicemail's
 * return call, handed to a board member (lib/dialer/callback.ts); it needs an assignment, never a permission. general: the
 * President or Vice President calls a household about anything else, from its record (lib/dialer/general.ts).
 */
export const DIAL_PURPOSES = ["invitation", "confirmation", "verification", "callback", "general"] as const;
export type DialPurpose = (typeof DIAL_PURPOSES)[number];
export const isDialPurpose = (v: unknown): v is DialPurpose => (DIAL_PURPOSES as readonly unknown[]).includes(v);

/** Why a general call is made: a code, never free text. */
export const GENERAL_REASONS = ["follow_up", "registration", "event_logistics", "other"] as const;
export type GeneralReason = (typeof GENERAL_REASONS)[number];
export const isGeneralReason = (v: unknown): v is GeneralReason => (GENERAL_REASONS as readonly unknown[]).includes(v);

export const VERIFICATION_OUTCOMES = ["REACHED_CONFIRMED", "NO_ANSWER", "WRONG_NUMBER", "CALLBACK_NEEDED"] as const;
export type DialOutcome = (typeof CALL_OUTCOMES)[number] | (typeof VERIFICATION_OUTCOMES)[number];
export const outcomesFor = (purpose: DialPurpose): readonly DialOutcome[] =>
  purpose === "verification" ? VERIFICATION_OUTCOMES : purpose === "callback" ? CALLBACK_OUTCOMES : CALL_OUTCOMES;
export const isOutcomeFor = (purpose: DialPurpose, v: unknown): v is DialOutcome => (outcomesFor(purpose) as readonly unknown[]).includes(v);

/**
 * May this person make this kind of call? Always the dialer permission. A review (verification) call also needs an officer
 * with review access. A general call needs an officer who manages households (canManageUsers is locked to the President
 * and Vice President, so in practice those two). Invitation and confirmation calls are further limited by the event: mayDialEvent (./caller-list.ts).
 * The current confidentiality pledge is asked separately (./actor.ts), at the token, the start and before dialing.
 */
export function canDialFor(can: (p: Permission) => boolean, officer: boolean, purpose: DialPurpose): boolean {
  // The ONE exception to "only canUseDialer holders dial": a callback assignee dials that one voicemail's number. It is
  // authorized by the assignment (lib/dialer/callback.ts callbackAccess), so no permission, held or not, ever allows it here.
  if (purpose === "callback") return false;
  if (!can("canUseDialer")) return false;
  if (purpose === "general") return officer && can("canManageUsers");
  return purpose === "verification" ? officer && (can("canManageUsers") || can("canReviewRegistrations")) : true;
}

/**
 * How a call ended, from the provider's reports.
 *   captured           TWILIO_MODE kept it from a real phone (test mode)
 *   refused            the checks failed between pressing Call and dialing (consent withdrawn, switched off, ...)
 *   line_not_answered  "Ring my phone": the board member's phone was not answered
 *   not_accepted       "Ring my phone": answered, but 1 was not pressed (often their voicemail)
 */
export const DIAL_STATUSES = ["captured", "completed", "no_answer", "busy", "failed", "canceled", "refused", "line_not_answered", "not_accepted"] as const;
export type DialStatus = (typeof DIAL_STATUSES)[number];
export const isDialStatus = (v: unknown): v is DialStatus => (DIAL_STATUSES as readonly unknown[]).includes(v);

/** Twilio's CallStatus / DialCallStatus for a finished call. Null = not a final status. */
export function finalStatus(provider: unknown): DialStatus | null {
  switch (provider) {
    case "completed": case "answered": return "completed";
    case "no-answer": return "no_answer";
    case "busy": return "busy";
    case "failed": return "failed";
    case "canceled": return "canceled";
    default: return null;
  }
}

// ── calling hours (a courtesy warning, never a block) ─────────────────────────────────────────────────────────
export const CALL_HOURS = { from: 9, until: 20 } as const;
/** Before 9 a.m. or from 8 p.m. on, El Paso (Mountain) time. */
export function outsideCallingHours(now: Date): boolean {
  const { hour } = siteParts(now);
  return hour < CALL_HOURS.from || hour >= CALL_HOURS.until;
}

// ── limits ────────────────────────────────────────────────────────────────────────────────────────────────────
export const RING_FAMILY_SECONDS = 45;
/** "Ring my phone": short, so a personal voicemail is less likely to pick up. */
export const RING_OWN_PHONE_SECONDS = 30;
export const MAX_DIAL_SECONDS = 60 * 60;
/** A call must reach the provider this soon after it was asked for. */
export const START_TTL_MS = 2 * 60_000;
export const TOKEN_TTL_SECONDS = 10 * 60;
/** With no report from the provider, a call is shown as over after this: nobody is left watching "ringing" for good. */
export const NOT_DIALED_GIVE_UP_MS = 3 * 60_000;
export const DIALED_GIVE_UP_MS = (MAX_DIAL_SECONDS + 5 * 60) * 1000;
export const CALL_LIMIT = { max: 60, windowMs: 60 * 60_000 };
export const TOKEN_LIMIT = { max: 120, windowMs: 60 * 60_000 };

/** Twilio client names allow letters, digits and underscores only, so the board user id is written with underscores. */
export const twilioIdentity = (userId: string) => userId.replace(/[^A-Za-z0-9_]/g, "_");

// ── what the server tells the browser ─────────────────────────────────────────────────────────────────────────
export const DIAL_ERRORS = [
  "bad_request", "forbidden", "dialer_off", "not_found", "merged", "no_consent", "no_phone", "bad_number", "not_in_queue",
  "not_on_call_list", "no_duty_number", "rate_limited", "not_configured", "call_failed", "not_dialed", "already_saved",
  "not_assigned", "callback_limit", "callback_busy", "no_callback_number", "no_pledge",
] as const;
export type DialError = (typeof DIAL_ERRORS)[number];
export const isDialError = (v: unknown): v is DialError => (DIAL_ERRORS as readonly unknown[]).includes(v);

/** One call as its owner may see it. No phone number. */
export interface CallSummary {
  callId: string;
  callSid: string | null;
  mode: LineKind;
  purpose: DialPurpose;
  /** Null for a callback. */
  householdId: string | null;
  /** The voicemail a callback returns (an id only); null otherwise. */
  voicemailId: string | null;
  memberId: string | null;
  eventId: string | null;
  name: string;
  /** waiting: not dialed yet. calling: the family's phone is being rung. */
  stage: "waiting" | "calling" | "connected" | "ended";
  /** General calls only. */
  reason?: GeneralReason;
  /** The family's number was dialed, so a result can be recorded. */
  dialed: boolean;
  dialStatus: DialStatus | null;
  durationSeconds: number | null;
  outcome: DialOutcome | null;
}
