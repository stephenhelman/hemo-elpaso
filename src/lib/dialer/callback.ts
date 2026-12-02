/**
 * Callbacks, the dialer side: a board member the President or Vice President asked to return a voicemail's call dials
 * THAT number through the dialer, from HOEP's number, and records how each attempt went. They never see the number, hear
 * the message or learn who called.
 *
 * The one place the number is decrypted for a call (with the President and Vice President's own "Show number", which is
 * audited; npm run check:phone-callbacks reads the imports). It is read here, handed to the provider's TwiML by
 * ./webhooks.ts, and goes nowhere else: not a response, an email, a log or an audit row.
 *
 * Authorization is the ASSIGNMENT, not a permission (rules.ts canDialFor refuses "callback" for everyone): assigned to
 * this person, not done, the voicemail still there, and the person still eligible (board role, current pledge, the
 * voicemail's language), all read fresh. It is asked again at every step, including the moment before dialing.
 */
import { randomBytes, randomUUID } from "node:crypto";
import { AuditAction } from "@prisma/client";
import { auditData } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { takeRateLimit } from "@/lib/rate-limit";
import { MAX_CALLBACK_ATTEMPTS, CALLBACK_DONE_OUTCOMES, callbackGaps, isCallbackOutcome } from "@/lib/phone/callback-rules";
import { checkDutyNumber } from "@/lib/phone/definitions";
import { decryptCaller } from "@/lib/phone/caller";
import { memberFacts } from "@/lib/phone/members";
import { phoneDialerOn } from "@/lib/phone/system";
import { voicemailLabels } from "@/lib/phone/voicemail-labels";
import { placeCall, voiceAccessToken } from "@/lib/twilio/client";
import { TwilioConfigError, dialerConfig, hoepNumber } from "@/lib/twilio/config";
import { mayReach, reachFrom } from "@/lib/twilio/mode";
import { holdBack } from "@/lib/twilio/outbox";
import { dutyNumberFor } from "./actor";
import {
  CALL_LIMIT, DIALED_GIVE_UP_MS, MAX_DIAL_SECONDS, RING_OWN_PHONE_SECONDS, START_TTL_MS, TOKEN_LIMIT, TOKEN_TTL_SECONDS, isDialStatus, isLineKind, twilioIdentity,
  type CallSummary, type DialError,
} from "./rules";
import type { DialerDeps, Failure } from "./service";

const fail = (error: DialError): Failure => ({ ok: false, error });
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 64;

type Db = Pick<typeof prisma, "phoneCall">;

/** Dialed attempts of the CURRENT assignment (a reassignment starts the count again). A skipped result is still one. */
export const callbackAttempts = (voicemailId: string, since: Date, db: Db = prisma): Promise<number> =>
  db.phoneCall.count({ where: { voicemailId, purpose: "callback", dialedAt: { not: null }, createdAt: { gte: since } } });

/** What the board's view needs to say about a number without saying it. */
export type Callable = "ok" | "no_number" | "not_callable";

/** Can this stored number be dialed from the website? Hidden or unreadable: no_number. Foreign, toll-free, etc: not_callable. */
export function callableNumber(callerEnc: string | null): Callable {
  const n = decryptCaller(callerEnc);
  if (!n) return "no_number";
  const checked = checkDutyNumber(n, hoepNumber());
  return checked.ok && checked.number === n ? "ok" : "not_callable";
}

/** Can this message's number be handed to a board member? Reads the stored number HERE so no other file has to. */
export async function callableVoicemail(db: Pick<typeof prisma, "phoneVoicemail">, voicemailId: string): Promise<Callable> {
  const row = await db.phoneVoicemail.findUnique({ where: { id: voicemailId }, select: { callerEnc: true } });
  return callableNumber(row?.callerEnc ?? null);
}

type Access = { ok: true; callerEnc: string | null; assignedAt: Date; language: string; mailbox: string; menuVersionId: string | null } | Failure;

/** May this person return this callback right now? */
export async function callbackAccess(userId: string, voicemailId: string): Promise<Access> {
  const row = await prisma.phoneVoicemail.findUnique({
    where: { id: voicemailId },
    select: { status: true, callerEnc: true, language: true, mailbox: true, menuVersionId: true, callbackAssigneeId: true, callbackAssignedAt: true, callbackDoneAt: true },
  });
  if (!row || row.status !== "ready" || row.callbackAssigneeId !== userId || !row.callbackAssignedAt || row.callbackDoneAt) return fail("not_assigned");
  const { facts } = await memberFacts(userId);
  if (callbackGaps(facts, row.language).length > 0) return fail("not_assigned");
  return { ok: true, callerEnc: row.callerEnc, assignedAt: row.callbackAssignedAt, language: row.language, mailbox: row.mailbox, menuVersionId: row.menuVersionId };
}

/** The number to dial for this person's callback, or null. Only the dialer webhooks and startCallback call this. */
export async function callbackNumber(userId: string, voicemailId: string): Promise<string | null> {
  const access = await callbackAccess(userId, voicemailId);
  if (!access.ok) return null;
  const n = decryptCaller(access.callerEnc);
  if (!n) return null;
  const checked = checkDutyNumber(n, hoepNumber());
  return checked.ok && checked.number === n ? n : null;
}

/** A browser access token for someone who has a live callback. The same token as the dialer's: it can only dial what a call row says. */
export async function issueCallbackToken(userId: string, deps: DialerDeps = {}): Promise<{ ok: true; token: string | null; ttlSeconds: number } | Failure> {
  if (!(await (deps.switchOn ?? phoneDialerOn)())) return fail("dialer_off");
  const board = await memberFacts(userId);
  if (!board.facts.onBoard) return fail("forbidden");
  const open = await prisma.phoneVoicemail.findMany({ where: { callbackAssigneeId: userId, status: "ready", callbackDoneAt: null }, select: { id: true } });
  let any = false;
  for (const v of open) if ((await callbackAccess(userId, v.id)).ok) { any = true; break; }
  if (!any) return fail("not_assigned");
  if (!(await takeRateLimit(`dialer.token.${userId}`, TOKEN_LIMIT))) return fail("rate_limited");
  const t = voiceAccessToken(twilioIdentity(userId), TOKEN_TTL_SECONDS);
  if (!t.ok) return fail(t.error);
  return { ok: true, token: t.captured ? null : t.token, ttlSeconds: TOKEN_TTL_SECONDS };
}

/**
 * Start one attempt. The input names the voicemail by id (never a number). Checks, in order: the switch, the assignment and
 * eligibility, that the number can be dialed, the person's own number for "Ring my phone", the hourly limit, then (under a
 * lock on the voicemail) the three-attempt limit and that no attempt is still going.
 */
export async function startCallback(userId: string, input: unknown, deps: DialerDeps = {}): Promise<{ ok: true; callId: string; captured: boolean } | Failure> {
  const { voicemailId, mode } = (input ?? {}) as Record<string, unknown>;
  if (!id(voicemailId) || !isLineKind(mode)) return fail("bad_request");
  if (!(await (deps.switchOn ?? phoneDialerOn)())) return fail("dialer_off");
  const access = await callbackAccess(userId, voicemailId);
  if (!access.ok) return access;
  const number = await callbackNumber(userId, voicemailId);
  if (!number) return fail("no_callback_number");
  let ownNumber: string | null = null;
  if (mode === "phone") {
    ownNumber = await dutyNumberFor(userId);
    if (!ownNumber) return fail("no_duty_number");
  }
  if (!(await takeRateLimit(`dialer.call.${userId}`, CALL_LIMIT))) return fail("rate_limited");

  const reach = reachFrom(process.env);
  const captured = !mayReach(number, reach) || (ownNumber !== null && !mayReach(ownNumber, reach));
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
  const made = await prisma.$transaction(async (tx) => {
    // one start at a time per voicemail: two tabs can't pass the limit together
    await tx.$queryRaw`SELECT id FROM phone_voicemails WHERE id = ${voicemailId} FOR UPDATE`;
    const vm = await tx.phoneVoicemail.findUnique({ where: { id: voicemailId }, select: { status: true, callbackAssigneeId: true, callbackAssignedAt: true, callbackDoneAt: true } });
    if (!vm || vm.status !== "ready" || vm.callbackAssigneeId !== userId || !vm.callbackAssignedAt || vm.callbackDoneAt) return "not_assigned" as const;
    if ((await callbackAttempts(voicemailId, vm.callbackAssignedAt, tx)) >= MAX_CALLBACK_ATTEMPTS) return "callback_limit" as const;
    const stillGoing = await tx.phoneCall.count({
      where: {
        voicemailId, purpose: "callback", endedAt: null,
        OR: [{ dialedAt: null, createdAt: { gt: new Date(now.getTime() - START_TTL_MS) } }, { dialedAt: { not: null }, createdAt: { gt: new Date(now.getTime() - DIALED_GIVE_UP_MS) } }],
      },
    });
    if (stillGoing > 0) return "callback_busy" as const;
    await tx.phoneCall.create({
      data: {
        id: callId, mode, userId, householdId: null, voicemailId, memberId: null, purpose: "callback", eventId: null, createdAt: now,
        ...(captured ? { callSid: `CA${randomBytes(16).toString("hex")}`, startedAt: now, dialedAt: now, endedAt: now, durationSeconds: 0, dialStatus: "captured" } : {}),
      },
    });
    await tx.auditLog.create({
      data: auditData({
        actorType: "board", actorPatientId: userId, action: AuditAction.PHONE_DIALER_CALL, resourceType: "PhoneCall", resourceId: callId, details: "Dialer call",
        changes: { voicemailId, purpose: "callback", mode, captured },
      }),
    });
    return "ok" as const;
  });
  if (made !== "ok") return fail(made);

  if (captured) {
    holdBack("dial", number, reach.mode, `/dialer?c=${callId}`);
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
  await prisma.phoneCall.updateMany({ where: { id: callId, callSid: null }, data: { callSid: placed.sid, startedAt: now } });
  return { ok: true, callId, captured: false };
}

/** How one of YOUR attempts is going. The name is the option's label: never who called. */
export async function callbackSummary(userId: string, callId: string, now = new Date()): Promise<{ ok: true; call: CallSummary } | Failure> {
  const row = id(callId) ? await prisma.phoneCall.findFirst({ where: { id: callId, userId, purpose: "callback" } }) : null;
  if (!row?.voicemailId) return fail("not_found");
  const vm = await prisma.phoneVoicemail.findUnique({ where: { id: row.voicemailId }, select: { id: true, mailbox: true, menuVersionId: true } });
  const label = vm ? (await voicemailLabels([vm])).get(vm.id) : null;
  const overdue = now.getTime() - row.createdAt.getTime() > (row.dialedAt ? DIALED_GIVE_UP_MS : START_TTL_MS + 60_000);
  return {
    ok: true,
    call: {
      callId: row.id, callSid: row.callSid, mode: row.mode === "phone" ? "phone" : "browser", purpose: "callback", householdId: null, voicemailId: row.voicemailId, memberId: null, eventId: null,
      name: label ? (label.en === label.es ? label.en : `${label.en} / ${label.es}`) : "—",
      stage: row.endedAt || overdue ? "ended" : row.answeredAt ? "connected" : row.dialedAt ? "calling" : "waiting",
      dialed: !!row.dialedAt, dialStatus: isDialStatus(row.dialStatus) ? row.dialStatus : null, durationSeconds: row.durationSeconds,
      outcome: isCallbackOutcome(row.outcome) ? row.outcome : null,
    },
  };
}

class AlreadySaved extends Error {}

/**
 * Save an attempt's result. Only for YOUR attempt, once, after the number was dialed. Works after a reassignment, a
 * deletion or the switch going off: the call happened. Reached or wrong number ends the callback, but only for the
 * CURRENT assignee and an attempt made under the current assignment.
 */
export async function saveCallbackOutcome(userId: string, input: unknown, now = new Date()): Promise<{ ok: true } | Failure> {
  const { callSid, outcome } = (input ?? {}) as Record<string, unknown>;
  if (!id(callSid)) return fail("bad_request");
  const row = await prisma.phoneCall.findFirst({ where: { callSid, userId, purpose: "callback" } });
  if (!row?.voicemailId) return fail("not_found");
  if (!isCallbackOutcome(outcome)) return fail("bad_request");
  if (!row.dialedAt) return fail("not_dialed");
  const voicemailId = row.voicemailId;
  try {
    await prisma.$transaction(async (tx) => {
      const claimed = await tx.phoneCall.updateMany({ where: { id: row.id, outcome: null }, data: { outcome, outcomeAt: now } });
      if (claimed.count !== 1) throw new AlreadySaved();
      await tx.auditLog.create({
        data: auditData({
          actorType: "board", actorPatientId: userId, action: AuditAction.PHONE_DIALER_OUTCOME, resourceType: "PhoneCall", resourceId: row.id, details: "Dialer call result",
          changes: { voicemailId, purpose: "callback", outcome },
        }),
      });
      if (!CALLBACK_DONE_OUTCOMES.includes(outcome)) return;
      const vm = await tx.phoneVoicemail.findUnique({ where: { id: voicemailId }, select: { callbackAssignedAt: true } });
      if (!vm?.callbackAssignedAt || row.createdAt < vm.callbackAssignedAt) return;
      const done = await tx.phoneVoicemail.updateMany({
        where: { id: voicemailId, status: "ready", callbackAssigneeId: userId, callbackDoneAt: null }, data: { callbackDoneAt: now, callbackDoneOutcome: outcome },
      });
      if (done.count === 1) {
        await tx.auditLog.create({
          data: auditData({
            actorType: "board", actorPatientId: userId, action: AuditAction.VOICEMAIL_CALLBACK_DONE, resourceType: "PhoneVoicemail", resourceId: voicemailId,
            details: "Voicemail callback done", changes: { outcome },
          }),
        });
      }
    });
  } catch (e) {
    if (e instanceof AlreadySaved) return fail("already_saved");
    throw e;
  }
  return { ok: true };
}
