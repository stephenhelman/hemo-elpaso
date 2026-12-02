"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { AlertTriangle } from "lucide-react";
import type { ClosedView } from "@/lib/phone/closed";
import { spokenDay } from "@/lib/phone/closed-rules";
import { phoneClosedText } from "@/translation/phoneClosed";

const fill = (s: string, vars: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
const URL = "/api/admin/settings/phone-closed";

/** Admin and the President and Vice President: the page itself is only open to them. */
export default function ClosedCard({ view, locale }: { view: ClosedView; locale: "en" | "es" }) {
  const t = phoneClosedText[locale];
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [date, setDate] = useState(view.state === "closed" && view.endDate ? view.endDate : view.min);
  const day = (d: string) => spokenDay(d, locale);

  async function send(method: "PUT" | "DELETE", ok: string, body?: unknown) {
    setBusy(true);
    try {
      const res = await fetch(URL, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { toast.error(t.errors[data.error as string] ?? t.errors.generic); return; }
      toast.success(ok);
      router.refresh();
    } catch {
      toast.error(t.errors.generic);
    } finally {
      setBusy(false);
    }
  }

  const closed = view.state === "closed" && !!view.endDate;
  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-5">
      <h3 className="text-lg font-semibold text-neutral-900">{t.title}</h3>
      <p className="mt-1 text-sm text-neutral-600">{t.intro}</p>
      {view.state === "damaged" && (
        <p className="mt-3 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{t.damaged}</p>
      )}
      <p className={`mt-3 text-sm font-medium ${closed ? "text-red-800" : "text-neutral-800"}`}>
        {closed ? fill(t.on, { date: day(view.endDate!) }) : view.state === "expired" && view.endDate ? fill(t.expired, { date: day(view.endDate) }) : t.off}
      </p>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="closed-end" className="block text-sm font-medium text-neutral-900">{t.endDate}</label>
          <input id="closed-end" type="date" className="mt-1 rounded-lg border border-neutral-300 px-3 py-2 text-sm" min={view.min} max={view.max} value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <button type="button" disabled={busy || !date} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
          onClick={() => { if (window.confirm(fill(t.confirmClose, { date: day(date) }))) send("PUT", t.saved, { endDate: date }); }}>
          {closed ? t.change : t.close}
        </button>
        {(closed || view.state === "damaged" || view.state === "expired") && (
          <button type="button" disabled={busy} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm hover:bg-neutral-50 disabled:opacity-40"
            onClick={() => { if (!closed || window.confirm(t.confirmReopen)) send("DELETE", t.cleared); }}>
            {t.reopen}
          </button>
        )}
      </div>
      <p className="mt-2 text-xs text-neutral-500">{t.help}</p>
    </section>
  );
}
