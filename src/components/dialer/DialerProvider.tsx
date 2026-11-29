"use client";

/**
 * The one dialer on a page: it holds the call, shows the call bar, and lets any CallButton under it start one. Put it
 * high up (the admin layout) so a call survives moving between pages. Disabled (no permission, or the phone_dialer
 * switch off) it renders only its children: no buttons, no bar, and the calling code is never loaded. The server
 * refuses on its own, whatever this says.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { DialerController } from "@/lib/dialer/controller";
import { isFree, isLive, resultPending, type CallTarget, type DialerState } from "@/lib/dialer/state";
import { browserDeps } from "./browser-deps";
import CallBar, { type CallBarActions } from "./CallBar";

interface DialerApi {
  enabled: boolean;
  locale: "en" | "es";
  /** False while another call is going on or still needs its result. */
  choose(target: CallTarget): boolean;
  free: boolean;
  /** Goes up each time a result is saved, so a page that loads its own data can load it again. */
  savedCount: number;
}

const Context = createContext<DialerApi>({ enabled: false, locale: "en", choose: () => false, free: true, savedCount: 0 });
export const useDialer = () => useContext(Context);

export default function DialerProvider({ enabled, ownPhone, locale, children }: {
  enabled: boolean;
  /** The signed-in person's verified duty number, MASKED; null hides "Ring my phone". */
  ownPhone: string | null;
  locale: "en" | "es";
  children: React.ReactNode;
}) {
  // kept in a ref: a page refresh must never replace the dialer or restart it, which would cut a call in progress
  const router = useRef(useRouter());
  const made = useRef<DialerController | null>(null);
  if (enabled && !made.current) made.current = new DialerController(browserDeps());
  const controller = made.current;
  const subscribe = useCallback((fn: () => void) => controller?.subscribe(fn) ?? (() => {}), [controller]);
  const state = useSyncExternalStore<DialerState>(subscribe, () => controller?.getState() ?? null, () => null);
  const [savedCount, setSavedCount] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!controller) return;
    const stop = controller.onSaved(() => { setSavedCount((n) => n + 1); router.current.refresh(); });
    void controller.resume();
    return () => { stop(); controller.dispose(); };
  }, [controller]);

  const open = !!state;
  useEffect(() => {
    if (!open) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [open]);

  // Leaving would end a call in this page, or lose an unsaved result: ask first.
  const inPage = isLive(state) && state?.line.kind === "browser";
  const unsaved = !!state && state.parties.some(resultPending);
  useEffect(() => {
    if (!inPage && !unsaved) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [inPage, unsaved]);

  // A phone that locks its screen can cut a call held in the page: keep it awake where the browser allows.
  useEffect(() => {
    if (!inPage) return;
    let lock: { release(): Promise<void> } | null = null;
    let over = false;
    const hold = () => {
      const wake = (navigator as Navigator & { wakeLock?: { request(type: "screen"): Promise<{ release(): Promise<void> }> } }).wakeLock;
      if (document.visibilityState !== "visible" || !wake) return;
      wake.request("screen").then((l) => { if (over) void l.release(); else lock = l; }).catch(() => {});
    };
    hold();
    document.addEventListener("visibilitychange", hold);
    return () => { over = true; document.removeEventListener("visibilitychange", hold); void lock?.release().catch(() => {}); };
  }, [inPage]);

  const actions = useMemo<CallBarActions | null>(() => controller && {
    call: (kind) => void controller.call(kind),
    hangUp: () => controller.hangUp(),
    toggleMute: () => controller.toggleMute(),
    toggleKeypad: () => controller.toggleKeypad(),
    pressKey: (k) => controller.pressKey(k),
    selectResult: (v) => controller.selectResult(v),
    saveResult: () => void controller.saveResult(),
    skipResult: () => controller.skipResult(),
    close: () => controller.close(),
  }, [controller]);

  const free = isFree(state);
  const value = useMemo<DialerApi>(
    // switched off while the page is open: the buttons go; a call already going keeps its bar
    () => ({ enabled: enabled && !!controller, locale, free, savedCount, choose: (target) => controller?.choose(target) ?? false }),
    [enabled, controller, locale, free, savedCount],
  );

  return (
    <Context.Provider value={value}>
      {children}
      {state && actions && (
        <>
          {/* room to scroll the page above the bar */}
          <div aria-hidden className="h-72" />
          <CallBar session={state} locale={locale} ownPhone={ownPhone} now={now} actions={actions} />
        </>
      )}
    </Context.Provider>
  );
}
