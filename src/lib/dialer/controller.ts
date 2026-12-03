/**
 * Runs a call and keeps the call bar's state (./state.ts). No React, no Twilio SDK, no browser globals: everything it
 * touches is passed in, so the call bar, the later PWA and the tests drive the same code
 * (components/dialer, scripts/check-phone-dialer-ui.ts).
 *
 * Browser line: microphone, then ask the server to start the call (it checks everything), then a token, then connect.
 * Phone line:   ask the server to start the call, then follow it by asking the server how it is going.
 * Either way the server's record decides how the call ended and whether a result can be saved.
 */
import type { CallSummary, DialError, DialOutcome, DialPurpose, GeneralReason, LineKind } from "./rules";
import { RETRYABLE, currentParty, idleLine, isFree, isLive, newParty, partyFromSummary, updateParty, type CallTarget, type DialerSession, type DialerState, type EndReason, type Line, type Party, type Problem } from "./state";

export type ApiResult<T> = ({ ok: true } & T) | { ok: false; error: DialError | "network" };

export interface DialerApi {
  /** A callback names its voicemail (an id, never a number) instead of a household. */
  start(body: { householdId?: string; voicemailId?: string; memberId?: string; purpose: string; eventId?: string; reason?: GeneralReason; mode: LineKind }): Promise<ApiResult<{ callId: string; captured: boolean }>>;
  /** `purpose` "callback" asks the callbacks routes (an assignment, not the dialer permission); omitted = the dialer's. */
  token(purpose?: DialPurpose): Promise<ApiResult<{ token: string | null }>>;
  summary(callId: string, purpose?: DialPurpose): Promise<ApiResult<{ call: CallSummary }>>;
  outcome(body: { callSid: string; householdId?: string; outcome: DialOutcome; purpose?: DialPurpose }): Promise<ApiResult<object>>;
}

export interface LineEvents {
  ringing(): void;
  connected(): void;
  reconnecting(): void;
  reconnected(): void;
  /** The connection is gone. `error` = it failed, rather than somebody hanging up. */
  closed(info: { error: boolean }): void;
}
export interface BrowserLine {
  mute(on: boolean): void;
  digits(keys: string): void;
  hangUp(): void;
}
export type Microphone = "ok" | "denied" | "unavailable" | "unsupported";

export interface DialerDeps {
  api: DialerApi;
  /** Ask for the microphone (this is where the browser shows its permission prompt). */
  microphone(): Promise<Microphone>;
  /** `signal` aborting means: stop connecting and release everything. */
  openBrowserLine(o: { token: string; callId: string; events: LineEvents; refreshToken: () => Promise<string | null>; signal: AbortSignal }): Promise<BrowserLine>;
  /** Remembers the call in hand across a reload: an id only (a callback's is written "callback:<id>"): no names or numbers. */
  memory: { read(): string | null; write(callId: string | null): void };
  wait(ms: number): Promise<void>;
  now(): number;
}

export const POLL_MS = 3000;
export const SETTLE_TRIES = 5;
export const SETTLE_WAIT_MS = 1500;
/** A browser call that isn't ringing by now isn't going to: the calling service may be unreachable. */
export const CONNECT_TIMEOUT_MS = 25_000;
/** "Ring my phone" is followed for this long at most (the call itself is limited to an hour). */
const FOLLOW_LIMIT_MS = 70 * 60_000;
const DIGITS = /^[0-9*#]$/;
const CALLBACK_PREFIX = "callback:";
const remembered = (callId: string, purpose: DialPurpose) => (purpose === "callback" ? `${CALLBACK_PREFIX}${callId}` : callId);
function readRemembered(value: string | null): { callId: string | null; purpose: DialPurpose | undefined } {
  if (value?.startsWith(CALLBACK_PREFIX)) return { callId: value.slice(CALLBACK_PREFIX.length) || null, purpose: "callback" };
  return { callId: value, purpose: undefined };
}
/** The provider's word for how it ended, where it says more than "the call ended". */
const TELLING: readonly string[] = ["no_answer", "busy", "failed", "refused", "line_not_answered", "not_accepted", "captured"];

export class DialerController {
  private state: DialerState = null;
  private listeners = new Set<() => void>();
  private savedListeners = new Set<() => void>();
  private line: BrowserLine | null = null;
  /** Cancels a connection that is still being set up. */
  private opening: AbortController | null = null;
  /** Goes up with every new attempt; late answers from an older one are ignored. */
  private attempt = 0;
  private userHungUp = false;
  private seq = 0;

  constructor(private readonly deps: DialerDeps) {}

  getState = (): DialerState => this.state;
  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  /** Called after a result was saved, so the page behind can reload. */
  onSaved = (fn: () => void) => { this.savedListeners.add(fn); return () => { this.savedListeners.delete(fn); }; };

  private set(next: DialerState) { this.state = next; this.listeners.forEach((l) => l()); }
  private patch(fn: (s: DialerSession) => DialerSession) { if (this.state) this.set(fn(this.state)); }
  private setLine(patch: Partial<Line>) { this.patch((s) => ({ ...s, line: { ...s.line, ...patch } })); }
  private setParty(key: string, patch: Partial<Party>) { this.patch((s) => updateParty(s, key, patch)); }
  /** Line and party change together, so the bar never shows half a step. */
  private move(key: string, line: Partial<Line>, party: Partial<Party>) { this.patch((s) => ({ ...updateParty(s, key, party), line: { ...s.line, ...line } })); }
  private party(key: string): Party | null { return this.state?.parties.find((p) => p.key === key) ?? null; }

  /** Open the bar for one family. False while another call is going on or still needs its result. */
  choose(target: CallTarget): boolean {
    if (!isFree(this.state)) return false;
    this.attempt++;
    this.set({ line: idleLine(), parties: [newParty(`p${++this.seq}`, target)], problem: null });
    return true;
  }

  async call(kind: LineKind): Promise<void> {
    const s = this.state;
    if (!s || isLive(s) || currentParty(s).status !== "chosen" || (s.problem && !RETRYABLE.includes(s.problem))) return;
    const { key, target } = currentParty(s);
    const attempt = ++this.attempt;
    const stale = () => attempt !== this.attempt;
    this.userHungUp = false;
    this.set({ ...updateParty(s, key, { status: "starting" }), line: { ...idleLine(), kind, status: "opening" }, problem: null });

    if (kind === "browser") {
      const mic = await this.deps.microphone();
      if (stale()) return;
      if (mic !== "ok") return this.giveUp(key, mic === "denied" ? "mic_denied" : mic === "unsupported" ? "unsupported" : "mic_unavailable");
    }

    const started = await this.deps.api.start({
      ...(target.householdId ? { householdId: target.householdId } : {}), ...(target.voicemailId ? { voicemailId: target.voicemailId } : {}),
      purpose: target.purpose, mode: kind,
      ...(target.memberId ? { memberId: target.memberId } : {}), ...(target.eventId ? { eventId: target.eventId } : {}),
      ...(target.reason ? { reason: target.reason } : {}),
    });
    if (stale()) return;
    if (!started.ok) return this.giveUp(key, started.error);
    this.setParty(key, { callId: started.callId });
    this.deps.memory.write(remembered(started.callId, target.purpose));

    if (started.captured) {
      this.move(key, { status: "closed" }, { status: "ended", end: "captured", recordable: null });
      return this.settle(key, attempt);
    }
    if (kind === "phone") return this.follow(key, attempt);

    const token = await this.deps.api.token(target.purpose);
    if (stale()) return;
    if (!token.ok || !token.token) return this.giveUp(key, token.ok ? "not_configured" : token.error);

    let ended = false;
    const events: LineEvents = {
      ringing: () => { if (!stale() && !ended) this.move(key, { status: "open" }, { status: "ringing" }); },
      connected: () => { if (!stale() && !ended) this.move(key, { status: "open" }, { status: "connected", connectedAt: this.party(key)?.connectedAt ?? this.deps.now() }); },
      reconnecting: () => { if (!stale() && !ended) this.setLine({ status: "reconnecting" }); },
      reconnected: () => { if (!stale() && !ended) this.setLine({ status: "open" }); },
      closed: ({ error }) => {
        if (stale() || ended) return;
        ended = true;
        this.line = null;
        // lost while reconnecting counts as dropped even if no error was reported
        const lost = error || this.state?.line.status === "reconnecting";
        const end: EndReason = this.userHungUp ? "you_hung_up" : lost ? "dropped" : "ended";
        this.move(key, { status: "closed", keypad: false }, { status: "ended", end, recordable: null });
        void this.settle(key, attempt);
      },
    };
    const abort = new AbortController();
    this.opening = abort;
    void this.deps.wait(CONNECT_TIMEOUT_MS).then(async () => {
      if (stale() || ended || this.party(key)?.status !== "starting") return;
      ended = true;
      abort.abort();
      this.line?.hangUp();
      this.line = null;
      const r = await this.deps.api.summary(started.callId, target.purpose);
      if (stale()) return;
      if (!r.ok || !r.call.dialed) return this.giveUp(key, "connection");
      // the family was rung although this page never heard so: it counts as a call
      this.move(key, { status: "closed", keypad: false }, { status: "ended", end: "dropped", recordable: null });
      return this.settle(key, attempt);
    });
    try {
      const line = await this.deps.openBrowserLine({
        token: token.token, callId: started.callId, events, signal: abort.signal,
        refreshToken: async () => { const t = await this.deps.api.token(target.purpose); return t.ok ? t.token : null; },
      });
      // hung up (or over) while it was connecting: close it at once
      if (stale() || ended) { line.hangUp(); return; }
      this.line = line;
    } catch (e) {
      if (stale() || ended) return;
      const unsupported = e instanceof Error && e.message === "unsupported";
      this.giveUp(key, unsupported ? "unsupported" : "connection");
    }
  }

  /** The call never got going: say why, and offer the choices again. */
  private giveUp(key: string, problem: Problem) {
    this.deps.memory.write(null);
    this.line = null;
    this.patch((s) => ({ ...updateParty(s, key, { status: "chosen", callId: null, callSid: null, recordable: false }), line: { ...s.line, status: "idle", keypad: false, muted: false }, problem }));
  }

  hangUp() {
    const s = this.state;
    if (!s || !isLive(s) || s.line.kind !== "browser") return; // "Ring my phone" is hung up on the phone
    if (!this.line) {
      // not connected yet (perhaps the microphone prompt is open): close the bar now; late answers are ignored
      this.attempt++;
      this.opening?.abort();
      this.deps.memory.write(null);
      this.set(null);
      return;
    }
    this.userHungUp = true;
    this.line.hangUp();
  }

  toggleMute() {
    if (!this.line || !this.state || !isLive(this.state)) return;
    const muted = !this.state.line.muted;
    this.line.mute(muted);
    this.setLine({ muted });
  }

  toggleKeypad() { if (this.state && isLive(this.state)) this.setLine({ keypad: !this.state.line.keypad }); }

  pressKey(key: string) {
    if (!DIGITS.test(key) || !this.line || !this.state || this.state.line.status !== "open") return;
    this.line.digits(key);
    this.setLine({ digits: (this.state.line.digits + key).slice(-24) });
  }

  /** After a call: ask the server how it ended. It may take a moment to hear from the provider. */
  private async settle(key: string, attempt: number): Promise<void> {
    for (let i = 0; i < SETTLE_TRIES; i++) {
      const callId = this.party(key)?.callId;
      if (!callId || attempt !== this.attempt) return;
      const r = await this.deps.api.summary(callId, this.party(key)?.target.purpose);
      if (attempt !== this.attempt) return;
      if (r.ok && (r.call.stage === "ended" || i === SETTLE_TRIES - 1)) return this.apply(key, r.call);
      if (r.ok) this.setParty(key, { callSid: r.call.callSid });
      await this.deps.wait(SETTLE_WAIT_MS);
    }
    // not reached: recordable stays unknown, and saving asks again
    this.patch((s) => ({ ...s, problem: "network" }));
  }

  private apply(key: string, c: CallSummary) {
    const p = this.party(key);
    if (!p) return;
    const told = c.dialStatus && TELLING.includes(c.dialStatus) ? c.dialStatus : null;
    // a dropped connection is what the board member needs to hear, whatever the provider recorded for the family's leg
    const end: EndReason = p.end === "dropped" && told !== "refused" ? "dropped" : told ?? p.end ?? c.dialStatus ?? "ended";
    const recordable = c.dialed && !!c.callSid && !c.outcome;
    this.patch((s) => ({ ...updateParty(s, key, { status: "ended", callSid: c.callSid, end, durationSeconds: c.durationSeconds, recordable }), line: { ...s.line, status: "closed", keypad: false }, problem: null }));
    if (!recordable) this.deps.memory.write(null);
  }

  /** "Ring my phone": the call is out of this page's hands; follow it until the server says it is over. */
  private async follow(key: string, attempt: number): Promise<void> {
    const until = this.deps.now() + FOLLOW_LIMIT_MS;
    let misses = 0;
    while (attempt === this.attempt) {
      const callId = this.party(key)?.callId;
      if (!callId) return;
      const r = await this.deps.api.summary(callId, this.party(key)?.target.purpose);
      if (attempt !== this.attempt) return;
      if (r.ok) {
        misses = 0;
        const c = r.call;
        if (c.stage === "ended") return this.apply(key, c);
        const p = this.party(key)!;
        this.move(key, { status: c.stage === "waiting" ? "opening" : "open" }, {
          callSid: c.callSid, status: c.stage === "waiting" ? "starting" : c.stage === "calling" ? "ringing" : "connected",
          connectedAt: c.stage === "connected" ? p.connectedAt ?? this.deps.now() : p.connectedAt,
        });
        this.patch((s) => ({ ...s, problem: null }));
      } else if (++misses >= 3) this.patch((s) => ({ ...s, problem: "network" }));
      if (this.deps.now() > until) {
        this.move(key, { status: "closed" }, { status: "ended", end: "ended", recordable: null });
        return;
      }
      await this.deps.wait(POLL_MS);
    }
  }

  selectResult(value: DialOutcome | "") {
    const p = this.state && currentParty(this.state);
    if (p && p.result.state === "open") this.setParty(p.key, { result: { ...p.result, value, error: null } });
  }

  async saveResult(): Promise<void> {
    const s = this.state;
    if (!s) return;
    const { key, result, callId, target } = currentParty(s);
    if (!result.value || result.state !== "open" || !callId) return;
    const outcome = result.value;
    const fail = (error: DialError | "network") => this.setParty(key, { result: { value: outcome, state: "open", error } });
    this.setParty(key, { result: { value: outcome, state: "saving", error: null } });

    let callSid = this.party(key)!.callSid;
    if (!callSid) {
      const r = await this.deps.api.summary(callId, target.purpose);
      if (!r.ok) return fail(r.error);
      callSid = r.call.callSid;
      if (!callSid) return fail("not_dialed");
      this.setParty(key, { callSid });
    }
    const r = await this.deps.api.outcome({ callSid, ...(target.householdId ? { householdId: target.householdId } : {}), outcome, ...(target.purpose === "callback" ? { purpose: "callback" as const } : {}) });
    if (!r.ok && r.error !== "already_saved") return fail(r.error);
    this.deps.memory.write(null);
    this.setParty(key, { result: { value: outcome, state: "saved", error: null }, recordable: false });
    this.patch((x) => ({ ...x, problem: null }));
    this.savedListeners.forEach((l) => l());
  }

  /** Leave this call without a result. */
  skipResult() {
    const p = this.state && currentParty(this.state);
    if (!p || p.status !== "ended") return;
    this.deps.memory.write(null);
    this.attempt++;
    this.set(null);
  }

  /** Close the bar. Not while a call is going on, and not while a result is waiting (save or skip it). */
  close() {
    if (!this.state || !isFree(this.state)) return;
    this.deps.memory.write(null);
    this.attempt++;
    this.set(null);
  }

  /** After a reload: pick up the call that was in hand, so its result isn't lost. */
  async resume(): Promise<void> {
    const { callId, purpose } = readRemembered(this.deps.memory.read());
    if (!callId || this.state) return;
    const attempt = this.attempt;
    const r = await this.deps.api.summary(callId, purpose);
    if (this.state || attempt !== this.attempt) return;
    if (!r.ok) { if (r.error === "not_found" || r.error === "forbidden") this.deps.memory.write(null); return; }
    const c = r.call;
    const key = `p${++this.seq}`;
    const party = partyFromSummary(key, c);
    if (c.mode === "phone" && c.stage !== "ended") {
      this.set({ line: { ...idleLine(), kind: "phone", status: "opening" }, parties: [{ ...party, status: "starting", end: null, recordable: false }], problem: null });
      return this.follow(key, ++this.attempt);
    }
    if (!c.dialed || c.outcome) return this.deps.memory.write(null);
    // a browser call ends with the page that carried it
    this.set({ line: { ...idleLine(), kind: c.mode, status: "closed" }, parties: [{ ...party, end: c.mode === "browser" && c.stage !== "ended" ? "dropped" : party.end }], problem: null });
  }

  /** The page is going away or the dialer is being removed: hang up. */
  dispose() {
    this.attempt++;
    this.opening?.abort();
    this.line?.hangUp();
    this.line = null;
  }
}
