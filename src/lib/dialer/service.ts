/**
 * The board dialer's server side for the signed-in board member: access tokens, starting a call, following it and saving
 * its result. The provider's webhooks are ./webhooks.ts.
 *
 * Every call has one phone_calls row, owned by the person who started it. A start checks, in this order: the permission
 * for this kind of call, the phone_dialer switch, the confidentiality pledge, the event (./caller-list.ts; event calls
 * only), the family (consent, merge, number) and the limit. Nothing here returns, logs or audits a phone number. A
 * general call's reason is kept on the call record only: audit rows outlive call records.
 */
import { randomBytes, randomUUID } from "node:crypto";
import { AuditAction } from "@prisma/client";
import { prisma } from "@/lib/db";
import { audit, auditData } from "@/lib/audit";
import { takeRateLimit } from "@/lib/rate-limit";
import { eventCallList, logCall } from "@/lib/rsvp/call-list";
import { phoneDialerOn } from "@/lib/phone/system";
import { placeCall, voiceAccessToken, type CreateCall } from "@/lib/twilio/client";
import { TwilioConfigError, dialerConfig } from "@/lib/twilio/config";
import { mayReach, reachFrom } from "@/lib/twilio/mode";
import { holdBack } from "@/lib/twilio/outbox";
import { dutyNumberFor, hasCurrentPledge, isOfficer, type DialerActor } from "./actor";
import { mayDialEvent } from "./caller-list";
import { resolveTarget, targetName } from "./target";
import {
  CALL_LIMIT, DIALED_GIVE_UP_MS, MAX_DIAL_SECONDS, NOT_DIALED_GIVE_UP_MS, RING_OWN_PHONE_SECONDS, TOKEN_LIMIT, TOKEN_TTL_SECONDS, canDialFor, isDialPurpose, isDialStatus, isGeneralReason, isLineKind, isOutcomeFor,
  twilioIdentity, type CallSummary, type DialError, type DialPurpose,
} from "./rules";

export type Failure = { ok: false; error: DialError };
const fail = (error: DialError): Failure => ({ ok: false, error });
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 64;

export interface DialerDeps {
  switchOn?: () => Promise<boolean>;
  createCall?: CreateCall;
  now?: Date;
}

/** A browser access token. Only with canUseDialer, the switch on and the current pledge. `token` null = test mode: nothing reaches Twilio. */
export async function issueToken(actor: DialerActor, deps: DialerDeps = {}): Promise<{ ok: true; token: string | null; ttlSeconds: number } | Failure> {
  if (!actor.can("canUseDialer")) return fail("forbidden");
  if (!(await (deps.switchOn ?? phoneDialerOn)())) return fail("dialer_off");
  if (!(await hasCurrentPledge(actor.id))) return fail("no_pledge");
  if (!(await takeRateLimit(`dialer.token.${actor.id}`, TOKEN_LIMIT))) return fail("rate_limited");
  const t = voiceAccessToken(twilioIdentity(actor.id), TOKEN_TTL_SECONDS);
  if (!t.ok) return fail(t.error);
  return { ok: true, token: t.captured ? null : t.token, ttlSeconds: TOKEN_TTL_SECONDS };
}

/**
 * Start a call. The input names a household (and maybe an adult member) by id: never a number.
 * Browser line: records the call; the browser then connects with the returned id and the webhook dials.
 * Phone line: records it and rings the board member's duty number.
 * captured = TWILIO_MODE keeps it from a real phone; the record is closed at once so the screens can be tried.
 */
export async function startCall(actor: DialerActor, input: unknown, deps: DialerDeps = {}): Promise<{ ok: true; callId: string; captured: boolean } | Failure> {
  const b = (input ?? {}) as Record<string, unknown>;
  const { householdId, purpose, mode } = b;
  const memberId = b.memberId ?? null, eventId = b.eventId ?? null, reason = b.reason ?? null;
  if (!id(householdId) || !isDialPurpose(purpose) || !isLineKind(mode) || (memberId !== null && !id(memberId))) return fail("bad_request");
  // a call list call names its event and the household; a review call and a general call name no event
  if (purpose === "verification" || purpose === "general" ? eventId !== null : !id(eventId) || memberId !== null) return fail("bad_request");
  // a general call states its reason and rings the primary contact only; nothing else carries a reason
  if (purpose === "general" ? !isGeneralReason(reason) || memberId !== null : reason !== null) return fail("bad_request");
  const eventCall = purpose === "invitation" || purpose === "confirmation";
  if (!canDialFor(actor.can, isOfficer(actor), purpose)) return fail("forbidden");
  if (!(await (deps.switchOn ?? phoneDialerOn)())) return fail("dialer_off");
  if (!(await hasCurrentPledge(actor.id))) return fail("no_pledge");
  if (eventCall && !(await mayDialEvent(actor.can, eventId as string, deps.now))) return fail("forbidden");

  let ownNumber: string | null = null;
  if (mode === "phone") {
    ownNumber = await dutyNumberFor(actor.id);
    if (!ownNumber) return fail("no_duty_number");
  }
  const target = await resolveTarget(householdId, memberId as string | null);
  if (!target.ok) return fail(target.error);
  if (purpose === "verification") {
    if (target.reviewStatus !== "pending_review" && target.reviewStatus !== "on_hold") return fail("not_in_queue");
  } else if (eventCall && !(await eventCallList(eventId as string)).some((r) => r.patientId === householdId && r.purpose === purpose)) return fail("not_on_call_list");
  if (!(await takeRateLimit(`dialer.call.${actor.id}`, CALL_LIMIT))) return fail("rate_limited");

  const reach = reachFrom(process.env);
  const captured = !mayReach(target.number, reach) || (ownNumber !== null && !mayReach(ownNumber, reach));
  if (!captured && mode === "browser") {
    try {
      dialerConfig();
    } catch (e) {
      if (!(e instanceof TwilioConfigError)) throw e;
      console.error("[dialer] not configured", { reason: e.message });
      return fail("not_configured");
    }
  }

  const callId = randomUUID(), now = deps.now ?? new Date();
  await prisma.$transaction([
    prisma.phoneCall.create({
      data: {
        id: callId, mode, userId: actor.id, householdId, memberId: memberId as string | null, purpose, eventId: eventId as string | null, reason: reason as string | null, createdAt: now,
        // test mode: a made-up call id, so the result can be saved like a real one
        ...(captured ? { callSid: `CA${randomBytes(16).toString("hex")}`, startedAt: now, dialedAt: now, endedAt: now, durationSeconds: 0, dialStatus: "captured" } : {}),
      },
    }),
    prisma.auditLog.create({
      data: auditData({
        actorType: "board", actorPatientId: actor.id, action: AuditAction.PHONE_DIALER_CALL, resourceType: "PhoneCall", resourceId: callId, details: "Dialer call",
        changes: { householdId, memberId: memberId as string | null, purpose, eventId: eventId as string | null, mode, captured },
      }),
    }),
  ]);
  if (captured) {
    holdBack("dial", target.number, reach.mode, `/dialer?c=${callId}`);
    return { ok: true, callId, captured: true };
  }
  if (mode === "browser") return { ok: true, callId, captured: false };

  const placed = await placeCall(
    {
      to: ownNumber!, path: `/api/twilio/voice/dialer/answer?c=${callId}`, statusPath: `/api/twilio/voice/dialer/line?c=${callId}`,
      ringSeconds: RING_OWN_PHONE_SECONDS, maxSeconds: MAX_DIAL_SECONDS + 120,
    },
    deps.createCall,
  );
  if (!placed.ok || !placed.sid) {
    await prisma.phoneCall.updateMany({ where: { id: callId, endedAt: null }, data: { endedAt: now, dialStatus: "failed" } });
    return fail(placed.ok ? "call_failed" : placed.error);
  }
  // the answer webhook may already have recorded it
  await prisma.phoneCall.updateMany({ where: { id: callId, callSid: null }, data: { callSid: placed.sid, startedAt: now } });
  return { ok: true, callId, captured: false };
}

/** How one of YOUR calls is going. Someone else's call does not exist. */
export async function callSummary(actor: DialerActor, callId: string, now = new Date()): Promise<{ ok: true; call: CallSummary } | Failure> {
  if (!actor.can("canUseDialer")) return fail("forbidden");
  const row = id(callId) ? await prisma.phoneCall.findFirst({ where: { id: callId, userId: actor.id } }) : null;
  // a callback has its own route and its own check (./callback.ts); this one is for the permission-based calls
  if (!row?.householdId) return fail("not_found");
  const purpose = row.purpose as DialPurpose;
  if (!canDialFor(actor.can, isOfficer(actor), purpose)) return fail("forbidden");
  const overdue = now.getTime() - row.createdAt.getTime() > (row.dialedAt ? DIALED_GIVE_UP_MS : NOT_DIALED_GIVE_UP_MS);
  return {
    ok: true,
    call: {
      callId: row.id, callSid: row.callSid, mode: row.mode === "phone" ? "phone" : "browser", purpose, householdId: row.householdId, voicemailId: null, memberId: row.memberId, eventId: row.eventId,
      name: await targetName(row.householdId, row.memberId),
      ...(isGeneralReason(row.reason) ? { reason: row.reason } : {}),
      stage: row.endedAt || overdue ? "ended" : row.answeredAt ? "connected" : row.dialedAt ? "calling" : "waiting",
      dialed: !!row.dialedAt, dialStatus: isDialStatus(row.dialStatus) ? row.dialStatus : null, durationSeconds: row.durationSeconds,
      outcome: isOutcomeFor(purpose, row.outcome) ? row.outcome : null,
    },
  };
}

class AlreadySaved extends Error {}
class Gone extends Error {}

/**
 * Save a call's result. Only when the provider call id belongs to THIS person AND THIS household, the family was
 * actually dialed, and no result is saved yet. Call list results also become that event's invitation call log
 * (source "dialer"); a review or general result stays on the call record, which the household's record page shows.
 * Saving works even if the switch was turned off since: the call happened.
 */
export async function saveOutcome(actor: DialerActor, input: unknown, now = new Date()): Promise<{ ok: true } | Failure> {
  const { callSid, householdId, outcome } = (input ?? {}) as Record<string, unknown>;
  if (!id(callSid) || !id(householdId)) return fail("bad_request");
  if (!actor.can("canUseDialer")) return fail("forbidden");
  const row = await prisma.phoneCall.findFirst({ where: { callSid, userId: actor.id, householdId } });
  if (!row?.householdId) return fail("not_found");
  const household = row.householdId;
  const purpose = row.purpose as DialPurpose;
  if (!canDialFor(actor.can, isOfficer(actor), purpose)) return fail("forbidden");
  if (!isOutcomeFor(purpose, outcome)) return fail("bad_request");
  if (!row.dialedAt) return fail("not_dialed");
  try {
    await prisma.$transaction(async (tx) => {
      const claimed = await tx.phoneCall.updateMany({ where: { id: row.id, outcome: null }, data: { outcome, outcomeAt: now } });
      if (claimed.count !== 1) throw new AlreadySaved();
      // only a call list call becomes an invitation call log entry (a review or general result stays on the call
      // record, and a callback never touches an event)
      if (purpose === "invitation" || purpose === "confirmation") {
        const logged = await logCall({ eventId: row.eventId!, patientId: household, purpose, outcome, adminId: actor.id, source: "dialer", providerCallId: callSid }, tx);
        if (!logged.ok) throw new Gone();
      }
      await audit({
        actorType: "board", actorPatientId: actor.id, action: AuditAction.PHONE_DIALER_OUTCOME, resourceType: "PhoneCall", resourceId: row.id, details: "Dialer call result",
        changes: { householdId: row.householdId, purpose, eventId: row.eventId, outcome },
      }, tx);
    });
  } catch (e) {
    if (e instanceof AlreadySaved) return fail("already_saved");
    if (e instanceof Gone) return fail("not_found");
    throw e;
  }
  return { ok: true };
}
