"use client";

/** What the call controller needs from a browser: the site's API, the microphone and a little memory. */
import type { ApiResult, DialerApi, DialerDeps, Microphone } from "@/lib/dialer/controller";
import { isDialError } from "@/lib/dialer/rules";
import { openBrowserLine } from "./voice-device";

async function request<T>(url: string, body?: unknown, method = "POST"): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, { method, cache: "no-store", ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) });
    const data = await res.json().catch(() => null);
    if (res.ok && data) return { ...data, ok: true };
    if (isDialError(data?.error)) return { ok: false, error: data.error };
    return { ok: false, error: res.status === 401 || res.status === 403 ? "forbidden" : "network" };
  } catch {
    return { ok: false, error: "network" };
  }
}

// A callback is allowed by its assignment, so it has its own routes (never the permission-based dialer's).
const base = (purpose?: string) => (purpose === "callback" ? "/api/admin/callbacks" : "/api/admin/dialer");
const api: DialerApi = {
  start: (body) => request(body.purpose === "callback" ? "/api/admin/callbacks/start" : "/api/admin/dialer/calls", body),
  token: (purpose) => request(`${base(purpose)}/token`),
  summary: (callId, purpose) => request(`${base(purpose)}/calls/${encodeURIComponent(callId)}`, undefined, "GET"),
  outcome: ({ purpose, ...body }) => request(`${base(purpose)}/outcome`, body),
};

/** Shows the permission prompt. The stream is released at once: the call opens its own. */
async function microphone(): Promise<Microphone> {
  // no secure context or no media API: an in-app browser, or a plain-http address
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) return "unsupported";
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((t) => t.stop());
    return "ok";
  } catch (e) {
    const name = (e as { name?: string })?.name;
    return name === "NotAllowedError" || name === "SecurityError" ? "denied" : "unavailable";
  }
}

const KEY = "hoep.dialer.call";
const memory: DialerDeps["memory"] = {
  read: () => { try { return window.sessionStorage.getItem(KEY); } catch { return null; } },
  write: (callId) => {
    try {
      if (callId) window.sessionStorage.setItem(KEY, callId);
      else window.sessionStorage.removeItem(KEY);
    } catch { /* private mode: a reload forgets the call */ }
  },
};

export const browserDeps = (): DialerDeps => ({
  api, microphone, openBrowserLine, memory,
  wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  now: () => Date.now(),
});
