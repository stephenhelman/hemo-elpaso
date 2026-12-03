/**
 * The call bar. Run: npm run check:phone-dialer-ui   (offline: no database, no browser, no Twilio account)
 *  - rules: calling hours in El Paso time (warn, never block), outcomes by purpose, who may call from which screen
 *  - general calls: who may, the reason the controller sends and the bar shows, the record page's panel
 *  - the call controller with stand-ins for the server, microphone and calling SDK: permission prompt first, mute, hang
 *    up, keypad, a dropped call, "Ring my phone", test mode, saving a result, coming back after a reload
 *  - the call bar draws each state in English and Spanish, and offers "Ring my phone" only with a verified number
 *  - nothing the browser sends is a phone number, and the server's lookup never selects a health column
 * This is not a test on a phone: microphone prompts, audio and screen locking need real devices (TWILIO_SETUP.md).
 */
import "./_react-global";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CALL_HOURS, canDialFor, finalStatus, outcomesFor, outsideCallingHours, twilioIdentity, type CallSummary, type DialError } from "../src/lib/dialer/rules";
import { DialerController, SETTLE_TRIES, type ApiResult, type DialerDeps, type LineEvents, type Microphone } from "../src/lib/dialer/controller";
import { currentParty, idleLine, newParty, type CallTarget, type DialerSession } from "../src/lib/dialer/state";
import CallBar, { type CallBarActions } from "../src/components/dialer/CallBar";
import { END_TEXT, OUTCOME_TEXT, PROBLEM_TEXT, PURPOSE_TEXT, REASON_TEXT, dialerText } from "../src/translation/dialer";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import DialerProvider from "../src/components/dialer/DialerProvider";
import GeneralCallPanel from "../src/components/admin/patients/GeneralCallPanel";
import { GENERAL_REASONS, isGeneralReason } from "../src/lib/dialer/rules";
import type { GeneralCallEntry, GeneralCallState } from "../src/lib/dialer/general";
import type { Permission } from "../src/lib/permission-catalog";
import { siteWallTimeToUtc } from "../src/lib/datetime";

const TARGET: CallTarget = { householdId: "h1", purpose: "verification", name: "Ana Prueba" };
const SID = `CA${"a".repeat(32)}`;

test("calling hours: 9 a.m. up to 8 p.m. in El Paso, summer and winter", () => {
  assert.deepEqual(CALL_HOURS, { from: 9, until: 20 });
  for (const [month, day] of [[1, 15], [7, 15]]) {
    const at = (h: number, m = 0) => outsideCallingHours(siteWallTimeToUtc(2026, month, day, h, m));
    assert.deepEqual([at(0), at(8, 59), at(9), at(13), at(19, 59), at(20), at(23, 30)], [true, true, false, false, false, true, true], `month ${month}`);
  }
});

test("who may call from which screen; outcomes by purpose; provider statuses; client names", () => {
  const can = (...p: Permission[]) => (x: Permission) => p.includes(x);
  assert.equal(canDialFor(can("canUseDialer", "canReviewRegistrations"), true, "verification"), true);
  assert.equal(canDialFor(can("canUseDialer", "canManageUsers"), true, "verification"), true);
  assert.equal(canDialFor(can("canUseDialer", "canReviewRegistrations", "canManageUsers"), false, "verification"), false, "review access without being an officer");
  assert.equal(canDialFor(can("canUseDialer", "canManageEvents"), true, "verification"), false, "an officer without review access");
  // event calls need only the dialer permission here; which events is mayDialEvent's question
  for (const purpose of ["invitation", "confirmation"] as const) {
    assert.equal(canDialFor(can("canUseDialer"), false, purpose), true, purpose);
    assert.equal(canDialFor(can("canUseDialer", "canReviewRegistrations"), true, purpose), true, `a reviewer has the event call list: ${purpose}`);
    assert.equal(canDialFor(can("canManageUsers", "canManageEvents", "canReviewRegistrations"), true, purpose), false, "the dialer permission is required");
  }
  assert.equal(canDialFor(can("canManageUsers", "canReviewRegistrations"), true, "verification"), false, "the dialer permission is required");
  assert.deepEqual([...outcomesFor("verification")], ["REACHED_CONFIRMED", "NO_ANSWER", "WRONG_NUMBER", "CALLBACK_NEEDED"]);
  assert.deepEqual([...outcomesFor("invitation")], ["REACHED", "VOICEMAIL", "NO_ANSWER", "WRONG_NUMBER", "CALLBACK_NEEDED"]);
  assert.deepEqual(["completed", "answered", "no-answer", "busy", "failed", "canceled", "ringing", undefined].map(finalStatus), ["completed", "completed", "no_answer", "busy", "failed", "canceled", null, null]);
  assert.match(twilioIdentity("123e4567-e89b-12d3-a456-426614174000"), /^[A-Za-z0-9_]{36}$/);
});

// ── the controller, with stand-ins ────────────────────────────────────────────────────────────────────────────
const summary = (o: Partial<CallSummary> = {}): CallSummary => ({
  callId: "c1", callSid: SID, mode: "browser", purpose: "verification", householdId: "h1", voicemailId: null, memberId: null, eventId: null, name: TARGET.name,
  stage: "ended", dialed: true, dialStatus: "completed", durationSeconds: 42, outcome: null, ...o,
});
const tick = () => new Promise((r) => setImmediate(r));

function harness(o: { mic?: Microphone; start?: ApiResult<{ callId: string; captured: boolean }>; summaries?: (CallSummary | DialError | "network")[]; openFails?: Error; openHangs?: boolean; remembered?: string } = {}) {
  const log: string[] = [];
  let events: LineEvents | null = null;
  let remembered: string | null = o.remembered ?? null;
  const queue = [...(o.summaries ?? [summary()])];
  let clockMs = 1_000_000;
  const deps: DialerDeps = {
    api: {
      start: async (b) => { log.push(`start ${JSON.stringify(b)}`); return o.start ?? { ok: true, callId: "c1", captured: false }; },
      token: async () => { log.push("token"); return { ok: true, token: "jwt" }; },
      summary: async () => {
        const next = queue.length > 1 ? queue.shift()! : queue[0];
        log.push("summary");
        return typeof next === "string" ? { ok: false, error: next } : { ok: true, call: next };
      },
      outcome: async (b) => { log.push(`outcome ${JSON.stringify(b)}`); return { ok: true }; },
    },
    microphone: async () => { log.push("microphone"); return o.mic ?? "ok"; },
    openBrowserLine: async (x) => {
      log.push(`open ${x.callId}`);
      if (o.openFails) throw o.openFails;
      x.signal.addEventListener("abort", () => log.push("abort"));
      if (o.openHangs) return new Promise<never>((_, reject) => x.signal.addEventListener("abort", () => reject(new Error("cancelled"))));
      events = x.events;
      return { mute: (on) => log.push(`mute ${on}`), digits: (d) => log.push(`digits ${d}`), hangUp: () => { log.push("hangUp"); events!.closed({ error: false }); } };
    },
    memory: { read: () => remembered, write: (v) => { remembered = v; } },
    wait: async () => { clockMs += 3000; await tick(); },
    now: () => clockMs,
  };
  const c = new DialerController(deps);
  return { c, log, events: () => events!, remembered: () => remembered, party: () => currentParty(c.getState()!), line: () => c.getState()!.line };
}
const settle = async () => { for (let i = 0; i < 20; i++) await tick(); };

test("a browser call: microphone first, then the server, then connect; mute, keypad, hang up, save the result", async () => {
  const h = harness();
  let saved = 0;
  h.c.onSaved(() => saved++);
  assert.equal(h.c.choose(TARGET), true);
  assert.equal(h.party().status, "chosen");
  assert.equal(h.log.length, 0, "choosing asks for nothing yet");
  await h.c.call("browser");
  assert.deepEqual(h.log.map((l) => l.split(" ")[0]), ["microphone", "start", "token", "open"]);
  assert.equal(h.log[1], 'start {"householdId":"h1","purpose":"verification","mode":"browser"}', "ids only: no number, no name");
  assert.equal(h.remembered(), "c1");
  assert.equal(h.c.choose({ ...TARGET, householdId: "h2" }), false, "one call at a time");

  h.events().ringing();
  assert.deepEqual([h.line().status, h.party().status], ["open", "ringing"]);
  h.events().connected();
  assert.equal(h.party().status, "connected");
  h.c.toggleMute(); assert.equal(h.line().muted, true);
  h.c.toggleMute(); assert.equal(h.line().muted, false);
  h.c.toggleKeypad(); for (const k of ["2", "#", "x", "12"]) h.c.pressKey(k);
  assert.equal(h.line().digits, "2#", "keypad keys only");
  h.c.hangUp();
  assert.equal(h.line().status, "closed");
  await settle();
  assert.deepEqual([h.party().end, h.party().callSid, h.party().recordable, h.party().durationSeconds], ["you_hung_up", SID, true, 42]);
  assert.ok(h.log.includes("mute true") && h.log.includes("mute false") && h.log.includes("digits 2") && h.log.includes("hangUp"));

  h.c.close();
  assert.ok(h.c.getState(), "a result is waiting: closing is refused (save or skip)");
  assert.equal(h.c.choose({ ...TARGET, householdId: "h2" }), false);
  await h.c.saveResult();
  assert.equal(h.log.filter((l) => l.startsWith("outcome")).length, 0, "nothing chosen yet");
  h.c.selectResult("NO_ANSWER");
  await h.c.saveResult();
  assert.equal(h.log.at(-1), `outcome {"callSid":"${SID}","householdId":"h1","outcome":"NO_ANSWER"}`);
  assert.deepEqual([h.party().result.state, h.remembered(), saved], ["saved", null, 1]);
  assert.equal(h.c.choose({ ...TARGET, householdId: "h2" }), true, "free again");
});

test("a blocked, missing or unsupported microphone: nothing is asked of the server, and the choices stay", async () => {
  for (const [mic, problem] of [["denied", "mic_denied"], ["unavailable", "mic_unavailable"], ["unsupported", "unsupported"]] as const) {
    const h = harness({ mic });
    h.c.choose(TARGET);
    await h.c.call("browser");
    assert.deepEqual(h.log, ["microphone"], mic);
    assert.deepEqual([h.c.getState()!.problem, h.party().status, h.line().status], [problem, "chosen", "idle"]);
    await h.c.call("phone"); // "Ring my phone" needs no microphone
    assert.ok(h.log.some((l) => l.includes('"mode":"phone"')), mic);
  }
});

test("a dropped call says so, whatever else the server reports, and can still be recorded", async () => {
  for (const how of ["error", "while reconnecting"]) {
    const h = harness({ summaries: [summary({ dialStatus: "no_answer" })] });
    h.c.choose(TARGET); await h.c.call("browser");
    h.events().connected();
    h.events().reconnecting();
    assert.equal(h.line().status, "reconnecting");
    if (how === "error") { h.events().reconnected(); assert.equal(h.line().status, "open"); h.events().closed({ error: true }); }
    else h.events().closed({ error: false });
    await settle();
    assert.deepEqual([h.party().end, h.party().recordable, h.line().status], ["dropped", true, "closed"], how);
  }
});

test("dropped while offline: the result is still offered, and saving fetches the call id first", async () => {
  const h = harness({ summaries: [...Array<"network">(SETTLE_TRIES).fill("network"), summary()] });
  h.c.choose(TARGET); await h.c.call("browser");
  h.events().closed({ error: true });
  await settle();
  assert.deepEqual([h.party().end, h.party().recordable, h.party().callSid, h.c.getState()!.problem], ["dropped", null, null, "network"]);
  h.c.selectResult("CALLBACK_NEEDED");
  await h.c.saveResult();
  assert.equal(h.party().result.state, "saved");
});

test("the provider's reason shows when it says more: nobody answered, busy, refused", async () => {
  for (const [dialStatus, dialed, end, recordable] of [["no_answer", true, "no_answer", true], ["busy", true, "busy", true], ["refused", false, "refused", false]] as const) {
    const h = harness({ summaries: [summary({ dialStatus, dialed, durationSeconds: 0 })] });
    h.c.choose(TARGET); await h.c.call("browser");
    h.events().closed({ error: false });
    await settle();
    assert.deepEqual([h.party().end, h.party().recordable], [end, recordable]);
  }
});

test("the server says no, or the connection fails: a clear problem, and no call", async () => {
  const refused = harness({ start: { ok: false, error: "no_consent" } });
  refused.c.choose(TARGET); await refused.c.call("browser");
  assert.deepEqual([refused.c.getState()!.problem, refused.log.includes("token")], ["no_consent", false]);
  await refused.c.call("browser");
  assert.equal(refused.log.filter((l) => l.startsWith("start")).length, 1, "not retryable");
  refused.c.close(); assert.equal(refused.c.getState(), null);
  for (const [error, problem] of [[new Error("boom"), "connection"], [new Error("unsupported"), "unsupported"]] as const) {
    const h = harness({ openFails: error });
    h.c.choose(TARGET); await h.c.call("browser");
    assert.deepEqual([h.c.getState()!.problem, h.party().status, h.remembered()], [problem, "chosen", null]);
  }
});

test("a connection that never rings is given up on: a clear problem, or a result if the family was rung", async () => {
  const never = harness({ openHangs: true, summaries: [summary({ stage: "waiting", dialed: false, dialStatus: null, callSid: null })] });
  never.c.choose(TARGET); void never.c.call("browser");
  await settle();
  assert.deepEqual([never.c.getState()!.problem, never.party().status, never.line().status, never.log.includes("abort"), never.remembered()], ["connection", "chosen", "idle", true, null]);
  const rang = harness({ summaries: [summary({ dialStatus: null, durationSeconds: 0 })] });
  rang.c.choose(TARGET); await rang.c.call("browser"); // opened, but never reports ringing
  await settle();
  assert.deepEqual([rang.party().end, rang.party().recordable, rang.log.includes("hangUp")], ["dropped", true, true]);
  const cancelled = harness({ openHangs: true });
  cancelled.c.choose(TARGET); void cancelled.c.call("browser");
  for (let i = 0; i < 50 && !cancelled.log.some((l) => l.startsWith("open")); i++) await Promise.resolve();
  cancelled.c.hangUp();
  assert.deepEqual([cancelled.c.getState(), cancelled.log.includes("abort")], [null, true], "hanging up releases the connection");
});

test("hanging up while it is still starting closes the bar at once and never connects", async () => {
  const h = harness();
  h.c.choose(TARGET);
  const going = h.c.call("browser"); // the microphone prompt is open
  h.c.hangUp();
  assert.equal(h.c.getState(), null, "at once, not after the prompt is answered");
  await going;
  assert.ok(!h.log.some((l) => l.startsWith("start") || l.startsWith("open")));
  assert.equal(h.remembered(), null);
});

test('"Ring my phone": followed through the server; no microphone, token or in-page controls', async () => {
  const at = (stage: CallSummary["stage"], o: Partial<CallSummary> = {}) => summary({ mode: "phone", stage, dialStatus: null, durationSeconds: null, dialed: stage !== "waiting", ...o });
  const h = harness({ summaries: [at("waiting"), at("calling"), at("connected"), at("ended", { dialStatus: "completed", durationSeconds: 5, dialed: true })] });
  const seen: string[] = [];
  h.c.subscribe(() => { const s = h.c.getState(); if (s) seen.push(`${s.line.status}/${currentParty(s).status}`); });
  h.c.choose(TARGET);
  await h.c.call("phone");
  await settle();
  assert.deepEqual(seen.filter((x, i) => x !== seen[i - 1]), ["idle/chosen", "opening/starting", "open/ringing", "open/connected", "closed/ended"], "line and party move together");
  assert.ok(!h.log.includes("microphone") && !h.log.includes("token"));
  assert.deepEqual([h.party().end, h.party().recordable, h.party().durationSeconds], ["completed", true, 5]);

  const missed = harness({ summaries: [at("ended", { dialStatus: "not_accepted", dialed: false })] });
  missed.c.choose(TARGET); await missed.c.call("phone"); await settle();
  assert.deepEqual([missed.party().end, missed.party().recordable, missed.remembered()], ["not_accepted", false, null], "the family wasn't called: nothing to record");
});

test("test mode: no connection is opened, and the result can be saved", async () => {
  const h = harness({ start: { ok: true, callId: "c1", captured: true }, summaries: [summary({ dialStatus: "captured", durationSeconds: 0 })] });
  h.c.choose(TARGET); await h.c.call("browser"); await settle();
  assert.ok(!h.log.includes("token") && !h.log.some((l) => l.startsWith("open")));
  assert.deepEqual([h.party().end, h.party().recordable], ["captured", true]);
});

test("after a reload: an unsaved result comes back; a call carried by the old page reads as dropped", async () => {
  const done = harness({ remembered: "c1", summaries: [summary()] });
  await done.c.resume();
  assert.deepEqual([done.party().end, done.party().recordable, done.party().callSid], ["completed", true, SID]);
  const cut = harness({ remembered: "c1", summaries: [summary({ stage: "connected", dialStatus: null })] });
  await cut.c.resume();
  assert.equal(cut.party().end, "dropped");
  const phone = harness({ remembered: "c1", summaries: [summary({ mode: "phone", stage: "connected", dialStatus: null }), summary({ mode: "phone", stage: "connected", dialStatus: null }), summary({ mode: "phone" })] });
  await phone.c.resume(); await settle();
  assert.deepEqual([phone.party().end, phone.party().recordable], ["completed", true], "still followed");
  for (const s of [summary({ outcome: "NO_ANSWER" }), summary({ dialed: false })]) {
    const h = harness({ remembered: "c1", summaries: [s] });
    await h.c.resume();
    assert.deepEqual([h.c.getState(), h.remembered()], [null, null]);
  }
});

test("a session is one line and a list of parties, each with its own call and result (for a later held line)", () => {
  const session: DialerSession = { line: idleLine(), parties: [newParty("p1", TARGET)], problem: null };
  assert.deepEqual(Object.keys(session.line).sort(), ["digits", "keypad", "kind", "muted", "status"]);
  assert.deepEqual(Object.keys(session.parties[0]).sort(), ["callId", "callSid", "connectedAt", "durationSeconds", "end", "key", "recordable", "result", "status", "target"]);
});

// ── the bar ───────────────────────────────────────────────────────────────────────────────────────────────────
const noop: CallBarActions = { call() {}, hangUp() {}, toggleMute() {}, toggleKeypad() {}, pressKey() {}, selectResult() {}, saveResult() {}, skipResult() {}, close() {} };
const NOON = siteWallTimeToUtc(2026, 6, 2, 12).getTime(), LATE = siteWallTimeToUtc(2026, 6, 2, 20, 30).getTime();
const draw = (session: DialerSession, o: { locale?: "en" | "es"; ownPhone?: string | null; now?: number } = {}) =>
  renderToStaticMarkup(createElement(CallBar, { session, locale: o.locale ?? "en", ownPhone: o.ownPhone ?? null, now: o.now ?? NOON, actions: noop })).replace(/&#x27;/g, "'");
const at = (line: Partial<DialerSession["line"]>, party: Partial<DialerSession["parties"][number]>, problem: DialerSession["problem"] = null): DialerSession =>
  ({ line: { ...idleLine(), ...line }, parties: [{ ...newParty("p1", TARGET), ...party }], problem });
const MASKED = "(•••) •••-0141";

test("the bar, before calling: Ring my phone only with a verified number; a warning, not a block, after hours", () => {
  for (const locale of ["en", "es"] as const) {
    const t = dialerText[locale];
    const plain = draw(at({}, {}), { locale });
    assert.ok(plain.includes(t.callHere) && !plain.includes(t.ringMe) && !plain.includes("El Paso"));
    const own = draw(at({}, {}), { locale, ownPhone: MASKED });
    assert.ok(own.includes(`${t.ringMe} ${MASKED}`) && own.includes(t.ringMeHint));
    const late = draw(at({}, {}), { locale, ownPhone: MASKED, now: LATE });
    assert.ok(late.includes(t.callAnyway) && late.includes(t.ringMeAnyway) && late.includes("8:30"), "both ways of calling stay available");
  }
  const blocked = draw(at({}, {}, "no_consent"), { ownPhone: MASKED });
  assert.ok(blocked.includes("no current consent") && !blocked.includes(dialerText.en.callHere) && !blocked.includes(dialerText.en.ringMe));
  assert.ok(draw(at({}, {}, "mic_denied"), { ownPhone: MASKED }).includes(dialerText.en.noMicRingMe));
});

test("the bar, during a call: mute, keypad, hang up; reconnecting is stated; own phone shows no in-page controls", () => {
  const live = draw(at({ kind: "browser", status: "open", keypad: true, digits: "12" }, { status: "connected", callId: "c1", connectedAt: NOON - 65_000 }));
  for (const s of ["Connected 1:05", "Mute", "Hang up", ">#</button>", ">12</p>", "Keep this page open"]) assert.ok(live.includes(s), s);
  assert.ok(draw(at({ kind: "browser", status: "reconnecting" }, { status: "connected" })).includes(dialerText.en.reconnecting));
  assert.ok(draw(at({ kind: "browser", status: "open", muted: true }, { status: "connected" })).includes("Your microphone is off"));
  const own = draw(at({ kind: "phone", status: "opening" }, { status: "starting" }), { ownPhone: MASKED });
  assert.ok(own.includes(`Ringing your phone ${MASKED}`) && own.includes("press 1") && !own.includes("Hang up</button>") && !own.includes("Mute"));
});

test("the bar, after a call: the outcomes for that purpose; every end reason and problem has words in both languages", () => {
  const ended = draw(at({ kind: "browser", status: "closed" }, { status: "ended", end: "dropped", recordable: true, callSid: SID }));
  assert.ok(ended.includes('role="alert"') && ended.includes("The call dropped"));
  for (const o of outcomesFor("verification")) assert.ok(ended.includes(OUTCOME_TEXT[o].en), o);
  assert.ok(!ended.includes(OUTCOME_TEXT.VOICEMAIL.en) && ended.includes("Skip") && !ended.includes(">Close<"));
  const none = draw(at({ kind: "phone", status: "closed" }, { status: "ended", end: "line_not_answered", recordable: false }));
  assert.ok(none.includes(">Close<") && !none.includes(dialerText.en.howDidItGo));
  assert.ok(draw(at({ kind: "browser", status: "closed" }, { status: "ended", end: "ended", recordable: null })).includes(dialerText.en.checking));
  for (const table of [END_TEXT, PROBLEM_TEXT, OUTCOME_TEXT]) for (const [k, v] of Object.entries(table)) assert.ok(v.en && v.es, k);
  assert.deepEqual(Object.keys(dialerText.en).sort(), Object.keys(dialerText.es).sort());
});

// ── general calls, from the household record ──────────────────────────────────────────────────────────────────
test("general calls: an officer with canUseDialer and canManageUsers, nobody else; five results; four reasons", () => {
  const can = (...p: Permission[]) => (x: Permission) => p.includes(x);
  assert.equal(canDialFor(can("canUseDialer", "canManageUsers"), true, "general"), true);
  assert.equal(canDialFor(can("canUseDialer", "canManageUsers"), false, "general"), false, "not an officer");
  assert.equal(canDialFor(can("canUseDialer", "canReviewRegistrations", "canManageEvents"), true, "general"), false, "no canManageUsers: Secretary, Treasurer");
  assert.equal(canDialFor(can("canManageUsers"), true, "general"), false, "no dialer permission");
  assert.equal(canDialFor(can("canUseDialer"), false, "general"), false, "a Member at Large");
  assert.deepEqual([...outcomesFor("general")], [...outcomesFor("invitation")]);
  assert.deepEqual([...GENERAL_REASONS], ["follow_up", "registration", "event_logistics", "other"]);
  assert.ok(!isGeneralReason("") && !isGeneralReason("Other") && !isGeneralReason(null));
});

test("the controller sends the reason, and the bar shows it after the purpose", async () => {
  const h = harness();
  const target: CallTarget = { householdId: "h1", purpose: "general", reason: "follow_up", name: "Ana Prueba" };
  h.c.choose(target);
  await h.c.call("browser");
  assert.equal(h.log[1], 'start {"householdId":"h1","purpose":"general","mode":"browser","reason":"follow_up"}');
  for (const locale of ["en", "es"] as const) {
    const bar = draw({ line: idleLine(), parties: [newParty("p1", target)], problem: null }, { locale });
    assert.ok(bar.includes(`${PURPOSE_TEXT.general[locale]} · ${REASON_TEXT.follow_up[locale]}`), locale);
  }
});

test("the record page's panel: a reason before Call; blocked and no-pledge say why; the history; nothing when hidden", () => {
  const router = { push() {}, replace() {}, refresh() {}, back() {}, forward() {}, prefetch() {} };
  const panel = (call: GeneralCallState, history: GeneralCallEntry[] = [], locale: "en" | "es" = "en") => renderToStaticMarkup(createElement(
    AppRouterContext.Provider, { value: router },
    createElement(DialerProvider, { enabled: true, ownPhone: null, locale, children: createElement(GeneralCallPanel, { locale, householdId: "h1", call, history }) }),
  )).replace(/&#x27;/g, "'");
  for (const locale of ["en", "es"] as const) {
    const t = dialerText[locale];
    const ready = panel({ state: "ready", name: "Ana Prueba" }, [], locale);
    assert.ok(ready.includes(t.generalTitle) && ready.includes(t.generalReason) && ready.includes(t.chooseReason) && ready.includes(t.generalHint), locale);
    for (const r of GENERAL_REASONS) assert.ok(ready.includes(`<option value="${r}">${REASON_TEXT[r][locale]}</option>`), r);
    assert.match(ready, /<button[^>]*disabled=""[^>]*>/, "no reason yet: the button is off");
    assert.ok(!ready.includes(t.generalHistory), "no history, no heading");

    const history = panel({ state: "ready", name: "A" }, [
      { at: "2026-12-01T18:00:00.000Z", by: "Pat Officer", reason: "registration", outcome: "REACHED", dialStatus: "completed", durationSeconds: 65 },
      { at: "2026-11-30T18:00:00.000Z", by: null, reason: "other", outcome: null, dialStatus: "no_answer", durationSeconds: 0 },
    ], locale);
    for (const s of [t.generalHistory, "Pat Officer", REASON_TEXT.registration[locale], OUTCOME_TEXT.REACHED[locale], "1:05", t.noResult, END_TEXT.no_answer[locale]]) assert.ok(history.includes(s), `${locale}: ${s}`);

    const blocked = panel({ state: "blocked", error: "no_consent" }, [], locale);
    assert.ok(blocked.includes(PROBLEM_TEXT.no_consent[locale]) && !blocked.includes("<select") && !blocked.includes("<button"));
    const unsigned = panel({ state: "no_pledge" }, [], locale);
    assert.ok(unsigned.includes(PROBLEM_TEXT.no_pledge[locale]) && unsigned.includes('href="/admin/my-phone"') && !unsigned.includes("<select"));
    assert.equal(panel({ state: "hidden" }, [], locale), "");
  }
});

// ── what leaves the browser, and what the server reads ────────────────────────────────────────────────────────
const walk = (d: string): string[] => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
const code = (f: string) => readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/[^\n]*/g, "$1");

test("the browser sends ids, never a number; only the call id goes to the provider", () => {
  const browser = [...walk("src/components/dialer"), "src/lib/dialer/controller.ts", "src/lib/dialer/state.ts"];
  for (const f of browser) assert.ok(!/\b(phone|number|to)\s*:/.test(code(f).replace(/mode: kind|kind: "phone"|lib\/phone/g, "")), f);
  assert.match(code("src/components/dialer/voice-device.ts"), /device\.connect\(\{ params: \{ callId \} \}\)/);
  assert.ok(!code("src/lib/dialer/state.ts").includes("phone:"), "a call target has no number field");
});

test("reviewers never receive health information: the dialer's queries name no health column", () => {
  for (const f of [...walk("src/lib/dialer"), "src/lib/review/history.ts", "src/lib/review/queue.ts"]) {
    // the queue answers "affected member listed" with a filter that returns ids only (check:review)
    // NAMED EXCEPTION: lib/dialer/caller-list.ts reads an EVENT's targeting (never a person's) to keep targeted events off
    // the list of anyone without canManageEvents. Only that column and the shared rule's name, only in that file.
    const own = f === "src/lib/dialer/caller-list.ts" ? code(f).replace(/\b(targetConditions|isDiagnosisTargeted)\b/g, "") : code(f);
    const s = own.replace(/statedDiagnoses: \{ isEmpty: true \}/g, "");
    assert.ok(!/diagnos|disorder|severity|inhibitor/i.test(s), f);
    assert.ok(!/include:/.test(s), `${f}: select only`);
  }
});

test("the dialer is wired in these places and nowhere else: the two call lists, the review queue, the callbacks page and the household record", () => {
  const users = walk("src").filter((f) => f.endsWith(".tsx") && !f.startsWith("src/components/dialer") && /<CallButton\b/.test(readFileSync(f, "utf8"))).sort();
  assert.deepEqual(users, ["src/app/admin/call-list/page.tsx", "src/app/admin/callbacks/CallbacksClient.tsx", "src/app/admin/review/ReviewClient.tsx", "src/app/admin/review/[id]/ReviewHouseholdClient.tsx", "src/components/admin/invitations/InvitationsManager.tsx", "src/components/admin/patients/GeneralCallPanel.tsx"]);
  const layout = readFileSync("src/app/admin/layout.tsx", "utf8");
  assert.match(layout, /admin\.can\("canUseDialer"\) && \(await isFeatureEnabled\("phone_dialer"\)\)/);
  assert.match(layout, /ownPhone=\{duty \? maskNumber\(duty\) : null\}/, "only the masked number reaches the page");
});
