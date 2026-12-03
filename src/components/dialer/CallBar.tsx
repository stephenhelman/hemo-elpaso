"use client";

/**
 * The call bar: what one dialer session (lib/dialer/state.ts) looks like. It holds no state of its own and talks to
 * nothing, so every place that calls (admin pages now, the phone app later) shows the same thing, and the tests can
 * draw any state (scripts/check-phone-dialer-ui.ts).
 */
import { ChevronDown, Grid3x3, Mic, MicOff, Phone, PhoneOff } from "lucide-react";
import { formatEventTime } from "@/lib/datetime";
import { outcomesFor, outsideCallingHours, type DialOutcome, type LineKind } from "@/lib/dialer/rules";
import { RETRYABLE, currentParty, isLive, type DialerSession } from "@/lib/dialer/state";
import { CALLBACK_REFUSED, END_TEXT, PROBLEM_TEXT, PURPOSE_TEXT, REASON_TEXT, dialerText, outcomeLabel } from "@/translation/dialer";

export interface CallBarActions {
  call(kind: LineKind): void;
  hangUp(): void;
  toggleMute(): void;
  toggleKeypad(): void;
  pressKey(key: string): void;
  selectResult(value: DialOutcome): void;
  saveResult(): void;
  skipResult(): void;
  close(): void;
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"];
// big enough to hit with a thumb
const btn = "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-40 [&>svg]:shrink-0";
const primary = `${btn} bg-primary text-white`;
const plain = `${btn} border border-neutral-300 bg-white text-neutral-800`;

export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export default function CallBar({ session, locale, ownPhone, now, actions }: {
  session: DialerSession;
  locale: "en" | "es";
  /** The board member's verified duty number, MASKED. Null: no "Ring my phone". */
  ownPhone: string | null;
  now: number;
  actions: CallBarActions;
}) {
  const t = dialerText[locale];
  const party = currentParty(session);
  const { line, problem } = session;
  const live = isLive(session);
  const afterHours = party.status === "chosen" && outsideCallingHours(new Date(now));
  const retry = !problem || RETRYABLE.includes(problem);
  const problemText = problem && (
    <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-2 text-sm text-red-900">
      {PROBLEM_TEXT[problem][locale]}
      {ownPhone && line.kind !== "phone" && (problem === "mic_denied" || problem === "mic_unavailable" || problem === "unsupported" || problem === "connection") ? ` ${t.noMicRingMe}` : ""}
    </p>
  );

  let body: React.ReactNode;
  if (party.status === "chosen") {
    body = (
      <>
        {afterHours && <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900">{t.afterHours(formatEventTime(now, locale))}</p>}
        {problemText}
        <div className="flex flex-wrap gap-2">
          {retry && <button type="button" className={primary} onClick={() => actions.call("browser")}><Phone className="h-4 w-4" />{afterHours ? t.callAnyway : t.callHere}</button>}
          {retry && ownPhone && <button type="button" className={plain} onClick={() => actions.call("phone")}>{afterHours ? t.ringMeAnyway : t.ringMe} {ownPhone}</button>}
          <button type="button" className={plain} onClick={actions.close}>{retry ? t.cancel : t.close}</button>
        </div>
        {retry && ownPhone && <p className="text-xs text-neutral-500">{t.ringMeHint}</p>}
      </>
    );
  } else if (live && line.kind === "phone") {
    const status = party.status === "connected" ? `${t.connected} ${clock(Math.max(0, Math.floor((now - (party.connectedAt ?? now)) / 1000)))}` : party.status === "ringing" ? t.ownCalling : t.ownRinging(ownPhone ?? "");
    body = (
      <>
        <p aria-live="polite" className="text-base font-semibold text-neutral-900">{status}</p>
        {problemText}
        <p className="text-sm text-neutral-600">{t.ownHint}</p>
      </>
    );
  } else if (live) {
    const status = line.status === "reconnecting" ? t.reconnecting
      : party.status === "connected" ? `${t.connected} ${clock(Math.max(0, Math.floor((now - (party.connectedAt ?? now)) / 1000)))}`
        : party.status === "ringing" ? t.ringing : party.callId ? t.connecting : t.allowMic;
    const onLine = line.status !== "opening";
    body = (
      <>
        <p aria-live="polite" className={`text-base font-semibold ${line.status === "reconnecting" ? "text-amber-700" : "text-neutral-900"}`}>{status}</p>
        {line.muted && <p className="text-sm font-semibold text-amber-700">{t.muted}</p>}
        {line.keypad && (
          <div className="mx-auto w-full max-w-xs">
            <p className="mb-1 min-h-[1.25rem] text-center font-mono text-sm text-neutral-600" aria-label={t.pressed}>{line.digits}</p>
            <div className="grid grid-cols-3 gap-2">
              {KEYS.map((k) => <button type="button" key={k} className={`${plain} min-h-[48px] text-lg`} disabled={line.status !== "open"} onClick={() => actions.pressKey(k)}>{k}</button>)}
            </div>
          </div>
        )}
        <div className="grid grid-cols-3 gap-2">
          <button type="button" className={line.muted ? `${btn} bg-amber-500 text-white` : plain} aria-pressed={line.muted} disabled={!onLine} onClick={actions.toggleMute}>
            {line.muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}{line.muted ? t.unmute : t.mute}
          </button>
          <button type="button" className={plain} aria-expanded={line.keypad} disabled={!onLine} onClick={actions.toggleKeypad}>
            {line.keypad ? <ChevronDown className="h-4 w-4" /> : <Grid3x3 className="h-4 w-4" />}{line.keypad ? t.hideKeypad : t.keypad}
          </button>
          <button type="button" className={`${btn} bg-red-600 text-white`} onClick={actions.hangUp}><PhoneOff className="h-4 w-4" />{t.hangUp}</button>
        </div>
        <p className="text-xs text-neutral-500">{t.keepOpen}</p>
      </>
    );
  } else {
    const { result } = party;
    const checking = party.recordable === null && !problem;
    const ask = !checking && party.recordable !== false && (result.state === "open" || result.state === "saving");
    body = (
      <>
        {party.end && (
          <p aria-live="polite" role={party.end === "dropped" ? "alert" : undefined} className={`text-base font-semibold ${party.end === "dropped" || party.end === "refused" ? "text-red-700" : "text-neutral-900"}`}>
            {party.end === "refused" && party.target.purpose === "callback" ? CALLBACK_REFUSED[locale] : END_TEXT[party.end][locale]}{party.durationSeconds ? ` · ${clock(party.durationSeconds)}` : ""}
          </p>
        )}
        {problemText}
        {checking && <p className="text-sm text-neutral-600">{t.checking}</p>}
        {ask && (
          <fieldset disabled={result.state === "saving"} className="space-y-2">
            <legend className="mb-1 text-sm font-semibold text-neutral-700">{t.howDidItGo}</legend>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              {outcomesFor(party.target.purpose).map((o) => (
                <button type="button" key={o} aria-pressed={result.value === o} className={result.value === o ? `${btn} bg-neutral-900 text-white` : plain} onClick={() => actions.selectResult(o)}>{outcomeLabel(party.target.purpose, o, locale)}</button>
              ))}
            </div>
            {result.error && <p role="alert" className="text-sm text-red-700">{PROBLEM_TEXT[result.error][locale]}</p>}
            <div className="flex gap-2">
              <button type="button" className={primary} disabled={!result.value} onClick={actions.saveResult}>{result.state === "saving" ? t.saving : t.save}</button>
              <button type="button" className={plain} onClick={actions.skipResult}>{t.skip}</button>
            </div>
          </fieldset>
        )}
        {result.state === "saved" && result.value && <p className="text-sm font-semibold text-green-700">{t.saved}: {outcomeLabel(party.target.purpose, result.value, locale)}</p>}
        {!ask && <button type="button" className={plain} onClick={actions.close}>{t.close}</button>}
      </>
    );
  }

  return (
    <div role="region" aria-label={t.bar} className="fixed inset-x-0 bottom-0 z-40 max-h-[85vh] overflow-y-auto border-t border-neutral-300 bg-white shadow-[0_-8px_24px_rgba(0,0,0,0.12)] lg:left-64">
      <div className="mx-auto max-w-xl space-y-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <p className="text-sm text-neutral-600"><span className="font-semibold text-neutral-900">{party.target.name}</span> · {PURPOSE_TEXT[party.target.purpose][locale]}{party.target.reason ? ` · ${REASON_TEXT[party.target.reason][locale]}` : ""}</p>
        {body}
      </div>
    </div>
  );
}
