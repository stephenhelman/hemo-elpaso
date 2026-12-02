/**
 * Ring limits on the new menu: how often one caller, and everybody together, may make HOEP ring board members' phones.
 * Voicemail has its own limits (./voicemail.ts); these come BEFORE any leg is dialled. A call over a limit is not rung: it
 * goes to voicemail with no "please hold".
 *
 *   per caller        RING_LIMITS.callerPerDay calls that ring anyone in 24 hours (a rolling day)
 *   hidden callers    share ONE bucket (the same keyed hash voicemail uses for a hidden number): hiddenPerDay a day
 *   everybody         legsPerDay ring legs in 24 hours, counted leg by leg: the first leg of a call and each backup
 *
 * Counters are rows of phone_ring_attempts: the call's id, the caller's KEYED HASH (never a number), the number of legs and
 * the time. The hash is cleared after a day, which is the window, and the row after a year (the same as the voicemail limit
 * rows and the provider's call records). Checked under one advisory lock, so parallel calls cannot pass a limit together.
 *
 * Failing open: if the limit can't be read (database error, no PHONE_DATA_KEY so no hash), the call IS rung. A family's call
 * matters more than the limit; the cause is logged as a code. Nothing here ever logs or stores a phone number.
 */
import { prisma } from "@/lib/db";
import { CALL_SID } from "@/lib/twilio/client";
import { callerDataReady, callerHash, callerNumber } from "./caller";
import { VOICEMAIL_RECORD_DAYS } from "./definitions";

export const RING_LIMITS = {
  /** Calls that ring anyone, from one caller, in 24 hours. */
  callerPerDay: 3,
  /** The same, for all hidden or unknown callers together. */
  hiddenPerDay: 10,
  /** Ring legs, all callers together, in 24 hours. */
  legsPerDay: 100,
} as const;

const DAY = 86_400_000;
const errorName = (e: unknown) => (e instanceof Error ? e.name : "unknown");

export type RingAdmit = "ok" | "caller_limit" | "total_limit";

/** May this call ring? Counts its first leg when it may. Never throws. */
export async function admitRing(i: { callSid: string | undefined; from: string | undefined }, now = new Date()): Promise<RingAdmit> {
  const callSid = i.callSid ?? "";
  if (!CALL_SID.test(callSid)) { console.error("[phone] ring limit: no usable call id, not limited"); return "ok"; }
  if (!callerDataReady()) { console.error("[phone] ring limit: PHONE_DATA_KEY is missing, not limited"); return "ok"; }
  try {
    const number = callerNumber(i.from);
    const hash = callerHash(number)!;
    return await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('phone.ring'))`;
      if (await tx.phoneRingAttempt.findUnique({ where: { callSid }, select: { callSid: true } })) return "ok"; // the same request again
      const since = new Date(now.getTime() - DAY);
      const legs = (await tx.phoneRingAttempt.aggregate({ where: { createdAt: { gt: since } }, _sum: { legs: true } }))._sum.legs ?? 0;
      if (legs >= RING_LIMITS.legsPerDay) return "total_limit";
      const mine = await tx.phoneRingAttempt.count({ where: { callerHash: hash, createdAt: { gt: since } } });
      if (mine >= (number ? RING_LIMITS.callerPerDay : RING_LIMITS.hiddenPerDay)) return "caller_limit";
      await tx.phoneRingAttempt.create({ data: { callSid, callerHash: hash, legs: 1, createdAt: now } });
      return "ok";
    });
  } catch (e) {
    console.error("[phone] ring limit could not be checked, not limited", { error: errorName(e) });
    return "ok";
  }
}

/** May this call dial one more leg? Counts it when it may. Never throws. */
export async function takeLeg(callSid: string | undefined, now = new Date()): Promise<boolean> {
  if (!CALL_SID.test(callSid ?? "")) return true;
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('phone.ring'))`;
      const since = new Date(now.getTime() - DAY);
      const legs = (await tx.phoneRingAttempt.aggregate({ where: { createdAt: { gt: since } }, _sum: { legs: true } }))._sum.legs ?? 0;
      if (legs >= RING_LIMITS.legsPerDay) return false;
      await tx.phoneRingAttempt.updateMany({ where: { callSid: callSid! }, data: { legs: { increment: 1 } } }); // no row (limit unreadable at the start): nothing to count
      return true;
    });
  } catch (e) {
    console.error("[phone] ring limit could not be checked, not limited", { error: errorName(e) });
    return true;
  }
}

export interface RingLimitCounts {
  /** Calls that rang someone in the last 24 hours. */
  calls: number;
  legs: number;
  legLimit: number;
  /** Callers (known) who have reached their limit now, and whether the hidden bucket has. Counts only. */
  callersAtLimit: number;
  hiddenAtLimit: boolean;
}

/** Today's counts for the preflight panel. */
export async function ringLimitCounts(now = new Date()): Promise<RingLimitCounts> {
  const since = new Date(now.getTime() - DAY);
  const [calls, sum, groups, hidden] = await Promise.all([
    prisma.phoneRingAttempt.count({ where: { createdAt: { gt: since } } }),
    prisma.phoneRingAttempt.aggregate({ where: { createdAt: { gt: since } }, _sum: { legs: true } }),
    prisma.phoneRingAttempt.groupBy({ by: ["callerHash"], where: { createdAt: { gt: since }, callerHash: { not: null } }, _count: { _all: true } }),
    callerDataReady() ? prisma.phoneRingAttempt.count({ where: { createdAt: { gt: since }, callerHash: callerHash(null)! } }) : Promise.resolve(0),
  ]);
  const hiddenHash = callerDataReady() ? callerHash(null) : null;
  return {
    calls, legs: sum._sum.legs ?? 0, legLimit: RING_LIMITS.legsPerDay,
    callersAtLimit: groups.filter((g) => g.callerHash !== hiddenHash && g._count._all >= RING_LIMITS.callerPerDay).length,
    hiddenAtLimit: hidden >= RING_LIMITS.hiddenPerDay,
  };
}

export interface RingLimitRetention { hashesCleared: number; rowsDeleted: number }

/** Daily: the hash goes after the window, the row after a year. */
export async function runRingLimitRetention(now = new Date()): Promise<RingLimitRetention> {
  const hashesCleared = (await prisma.phoneRingAttempt.updateMany({ where: { callerHash: { not: null }, createdAt: { lt: new Date(now.getTime() - DAY) } }, data: { callerHash: null } })).count;
  const rowsDeleted = (await prisma.phoneRingAttempt.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - VOICEMAIL_RECORD_DAYS * DAY) } } })).count;
  return { hashesCleared, rowsDeleted };
}
