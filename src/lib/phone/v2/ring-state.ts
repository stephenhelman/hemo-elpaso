/**
 * Where a call is in its chain of ring legs, carried in the address of each leg's result: `g=<payload>.<mac>`.
 *
 *   payload   tier . next . rung . start . startedAt . stamp
 *               tier       1 the person on duty was rung, 2 backups
 *               next       the next position to look at in the rotated backup list
 *               rung       backups rung so far
 *               start      where the rotation began for this call
 *               startedAt  epoch seconds when the first leg was started: the clock of the whole wait
 *               stamp      fingerprint of the stored backup list (menu/backups.ts listStamp)
 *   mac       HMAC-SHA256 under a key derived from the provider's auth token in its OWN domain, over the call's id, the
 *             option id, the language and the payload. So a state cannot be read as another call's, another line's or
 *             another language's, and cannot be made up. It is in addition to the provider's own signature on the request.
 *
 * Integers and a fingerprint only: no number, no name, nothing about the caller. Server only.
 */
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export interface RingState { tier: 1 | 2; next: number; rung: number; start: number; startedAt: number; stamp: string }

const key = (authToken: string) => createHmac("sha256", authToken).update("hoep.phone.menu-ring.v1").digest();
const mac = (bind: string, payload: string, authToken: string) => createHmac("sha256", key(authToken)).update(`${bind}|${payload}`).digest("base64url");
const bindOf = (b: { callSid: string; optionId: string; language: string }) => `${b.callSid}|${b.optionId}|${b.language}`;
const PATTERN = /^([12])\.(\d{1,2})\.(\d)\.(\d{1,7})\.(\d{10})\.([0-9a-f]{8})\.([A-Za-z0-9_-]{43})$/;

export function signRingState(s: RingState, bind: { callSid: string; optionId: string; language: string }, authToken: string): string {
  const payload = [s.tier, s.next, s.rung, s.start, s.startedAt, s.stamp].join(".");
  return `${payload}.${mac(bindOf(bind), payload, authToken)}`;
}

/** The state, or null: missing, damaged, made for another call, line or language, or signed with another key. */
export function readRingState(token: string | null, bind: { callSid: string | undefined; optionId: string; language: string }, authToken: string): RingState | null {
  const m = PATTERN.exec(token ?? "");
  if (!m || !bind.callSid) return null;
  const [, tier, next, rung, start, startedAt, stamp, given] = m;
  const payload = [tier, next, rung, start, startedAt, stamp].join(".");
  const want = Buffer.from(mac(bindOf({ ...bind, callSid: bind.callSid }), payload, authToken)), got = Buffer.from(given);
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  return { tier: Number(tier) as 1 | 2, next: Number(next), rung: Number(rung), start: Number(start), startedAt: Number(startedAt), stamp };
}

/** A short fingerprint of a stored backup list. A call carries it, so a list edited in the middle of a call ends the chain. */
export const listStamp = (ids: readonly string[]): string => createHash("sha256").update(ids.join("|")).digest("hex").slice(0, 8);
