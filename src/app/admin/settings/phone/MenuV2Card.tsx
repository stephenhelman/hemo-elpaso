"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { AlertTriangle } from "lucide-react";
import type { MenuV2View } from "@/lib/phone/menu-v2";
import { formatShortDate } from "@/lib/datetime";
import { phoneMenuV2Text } from "@/translation/phoneMenuV2";

const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
const URL = "/api/admin/settings/phone-menu-v2";

/** The "New phone menu" switch. Everyone on this page sees it; only the settings account (`canManage`) can change it. */
export default function MenuV2Card({ view, locale, canManage }: { view: MenuV2View; locale: "en" | "es"; canManage: boolean }) {
  const t = phoneMenuV2Text[locale];
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const on = view.state === "on";
  const p = view.preflight;

  async function send(next: boolean) {
    if (!window.confirm(next ? t.confirmOn : t.confirmOff)) return;
    setBusy(true);
    try {
      const res = await fetch(URL, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ on: next }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(t.errors[data.error as string] ?? t.errors.generic); return; }
      if (!data.changed) toast(t.unchanged);
      else toast.success(next ? t.savedOn : t.savedOff);
      if (next && data.preflight?.structural > 0) toast(fill(t.warnings, { count: data.preflight.structural }), { icon: "⚠️" });
      router.refresh();
    } catch {
      toast.error(t.errors.generic);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-5">
      <h3 className="text-lg font-semibold text-neutral-900">{t.title}</h3>
      <p className="mt-1 text-sm text-neutral-600">{t.intro}</p>
      {view.state === "damaged" && (
        <p className="mt-3 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{t.damaged}</p>
      )}
      {view.damagedVersion && <p role="alert" className="mt-3 text-sm text-red-700">{t.damagedVersion}</p>}
      {!view.version && !view.damagedVersion && <p className="mt-3 text-sm text-amber-800">{t.noVersion}</p>}
      <p className={`mt-3 text-sm font-medium ${on ? "text-green-800" : "text-neutral-800"}`}>
        {on ? (view.version ? fill(t.on, { number: view.version.number }) : t.onNoVersion) : t.off}
      </p>
      {view.at && <p className="text-xs text-neutral-500">{fill(t.by, { name: view.by ?? "—", date: formatShortDate(view.at, locale) })}</p>}
      {p && (
        <div className="mt-3 text-sm">
          <p className="text-neutral-800">{p.total === 0 ? t.summaryNone : fill(t.summary, { would: p.wouldRing, total: p.total })}</p>
          <p className={p.structural > 0 ? "text-amber-800" : "text-neutral-600"}>{p.structural > 0 ? fill(t.structural, { count: p.structural }) : p.total > 0 ? t.allReady : null}</p>
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {canManage && (
          <button type="button" disabled={busy || (!on && !view.version)} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-40" onClick={() => send(!on)}>
            {on ? t.turnOff : t.turnOn}
          </button>
        )}
        <Link href="/admin/settings/phone/menu#preflight" className="text-sm font-medium text-primary hover:underline">{t.panel}</Link>
      </div>
      {!canManage && <p className="mt-2 text-xs text-neutral-500">{t.onlySettings}</p>}
    </section>
  );
}
