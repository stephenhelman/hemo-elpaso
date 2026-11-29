"use client";

/**
 * THE ONLY MODULE THAT USES THE BROWSER CALLING SDK (npm run check:twilio-guard). Loaded when a call starts, not before.
 * One device per call: made with a fresh token, destroyed when the call ends. It only places calls; none come in.
 */
import type { DialerDeps } from "@/lib/dialer/controller";

/** How long the SDK keeps trying when the connection drops (a phone moving between Wi-Fi and mobile data). */
const RECONNECT_MS = 30_000;

export const openBrowserLine: DialerDeps["openBrowserLine"] = async ({ token, callId, events, refreshToken, signal }) => {
  const { Device } = await import("@twilio/voice-sdk");
  if (!Device.isSupported) throw new Error("unsupported");
  if (signal.aborted) throw new Error("cancelled");
  const device = new Device(token, { closeProtection: false, maxCallSignalingTimeoutMs: RECONNECT_MS, tokenRefreshMs: 60_000 });
  // An unheard "error" event would throw. The call's own events say what happened.
  device.on("error", (e: { code?: number }) => console.warn("[dialer] device error", e?.code));
  device.on("tokenWillExpire", () => { void refreshToken().then((t) => { if (t) device.updateToken(t); }); });

  let done = false, failed = false;
  const finish = () => {
    if (done) return;
    done = true;
    events.closed({ error: failed });
    setTimeout(() => device.destroy(), 0);
  };
  try {
    // the only thing sent with the call is its id: the server knows who it is for
    const connecting = device.connect({ params: { callId } });
    // connect() can wait for ever when the service is unreachable: the signal ends the wait, and destroying the device
    // (below) stops its retries
    const cancelled = new Promise<never>((_, reject) => signal.addEventListener("abort", () => reject(new Error("cancelled")), { once: true }));
    connecting.then((late) => { if (signal.aborted) late.disconnect(); }).catch(() => {});
    const call = await Promise.race([connecting, cancelled]);
    // given up after the call object existed: let the device go with it
    signal.addEventListener("abort", () => { call.disconnect(); finish(); }, { once: true });
    call.on("ringing", () => events.ringing());
    call.on("accept", () => events.connected());
    call.on("reconnecting", () => events.reconnecting());
    call.on("reconnected", () => { failed = false; events.reconnected(); });
    call.on("disconnect", finish);
    call.on("cancel", finish);
    call.on("reject", finish);
    call.on("error", (e: { code?: number }) => {
      failed = true;
      console.warn("[dialer] call error", e?.code);
      // not every error ends the call; if this one did and said nothing more, close it
      setTimeout(() => { if (call.status() === "closed") finish(); }, 500);
    });
    return {
      mute: (on) => call.mute(on),
      digits: (keys) => call.sendDigits(keys),
      hangUp: () => { call.disconnect(); finish(); },
    };
  } catch (e) {
    device.destroy();
    throw e;
  }
};
