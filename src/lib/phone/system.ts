/**
 * Are the phone switches on? The phone_system and phone_dialer feature toggles, read fresh on every call (they are
 * kill switches, so no cache). NEVER throws and never waits long: if one can't be read, the answer is "off". For the
 * phone line that still answers the phone (lib/phone/ivr.ts switchedOff); for the dialer nothing is dialed.
 */
import { LIVE_POLICY_VERSION } from "@/content/legal/meta";
import { prisma } from "@/lib/db";
import { resolveStates, type FlagRow } from "@/lib/features/registry";

/** Twilio gives up on a webhook after 15 seconds; a stuck database must not use them up. */
export const FLAG_TIMEOUT_MS = 4000;

type PhoneKey = "phone_system" | "phone_dialer";
const readFlag = (key: PhoneKey) => (): Promise<FlagRow[]> => prisma.featureFlag.findMany({ where: { key }, select: { key: true, enabled: true, enabledAt: true } });

export const phoneSystemOn = (read: () => Promise<FlagRow[]> = readFlag("phone_system"), timeoutMs = FLAG_TIMEOUT_MS) => switchOn("phone_system", read, timeoutMs);
/** The board dialer's switch, read the same way: unreadable means off (no tokens, no calls). */
export const phoneDialerOn = (read: () => Promise<FlagRow[]> = readFlag("phone_dialer"), timeoutMs = FLAG_TIMEOUT_MS) => switchOn("phone_dialer", read, timeoutMs);

async function switchOn(key: PhoneKey, read: () => Promise<FlagRow[]>, timeoutMs: number): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const rows = await Promise.race([
      read(),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("timeout")), timeoutMs); }),
    ]);
    return resolveStates(rows, LIVE_POLICY_VERSION)[key].enabled;
  } catch (e) {
    console.error(`[phone] the ${key} toggle could not be read: treating it as off`, { error: e instanceof Error ? e.name : "unknown" });
    return false;
  } finally {
    clearTimeout(timer);
  }
}
