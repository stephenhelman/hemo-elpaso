/**
 * What the entry route (/api/twilio/voice) needs to decide, read together under ONE timeout:
 *   the phone_system toggle · the closed switch · the New phone menu switch with the current approved version.
 * Each read is fail-safe on its own (an unreadable phone_system is off, an unreadable closed row is open, an unreadable
 * New phone menu switch is off), and they run in parallel, so a stuck database costs the caller one timeout, not three.
 *
 * Order, applied by the route: phone_system off, then closed, then the new menu when it is on with a valid current
 * version, otherwise today's fixed menu.
 */
import { closedNow } from "./closed";
import type { ClosedState } from "./closed-rules";
import { menuV2ForCall, type CallMenu } from "./menu-v2";
import { phoneSystemOn } from "./system";

/** Twilio gives up on a webhook after 15 seconds, and the caller is waiting. */
export const ENTRY_TIMEOUT_MS = 3000;

export interface Entry { on: boolean; closed: ClosedState; v2: CallMenu | null }

export async function readEntry(now = new Date(), timeoutMs = ENTRY_TIMEOUT_MS): Promise<Entry> {
  const [on, closed, v2] = await Promise.all([phoneSystemOn(undefined, timeoutMs), closedNow(now, undefined, timeoutMs), menuV2ForCall(timeoutMs)]);
  return { on, closed, v2 };
}
