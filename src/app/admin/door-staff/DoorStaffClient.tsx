"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import type { DoorStaffRow } from "@/lib/door/grants";
import { doorStaffText } from "@/translation/doorStaff";

export default function DoorStaffClient({ people, hours, locale }: { people: DoorStaffRow[]; hours: number; locale: "en" | "es" }) {
  const t = doorStaffText[locale];
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [early, setEarly] = useState(hours);

  const save = async (body: unknown, done?: string) => {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/door-staff", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!res.ok) toast.error(t.failed);
      else { if (done) toast.success(done); router.refresh(); }
    } catch {
      toast.error(t.failed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm font-medium text-neutral-700">{t.hours}
          <select className="block mt-1 px-3 py-2.5 border border-neutral-300 rounded-lg text-base" value={early} onChange={(e) => setEarly(Number(e.target.value))}>
            {Array.from({ length: 13 }, (_, n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <button type="button" disabled={busy || early === hours} onClick={() => void save({ hours: early }, t.saved)} className="px-4 py-2.5 rounded-full border border-neutral-300 font-medium disabled:opacity-50">{t.saveHours}</button>
      </div>
      {!people.length ? (
        <p className="text-neutral-500">{t.empty}</p>
      ) : (
        <ul className="space-y-2">
          {people.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-4">
              <div>
                <p className="font-semibold text-neutral-900">{p.name}</p>
                <p className={`text-sm ${p.pledged ? "text-neutral-600" : "text-amber-800 font-medium"}`}>{t.pledge}: {p.pledged ? t.signed : t.unsigned}</p>
                <p className={`text-sm ${p.orgSignIn ? "text-neutral-600" : "text-amber-800 font-medium"}`}>{t.signIn}: {p.orgSignIn ? t.yes : t.no}</p>
              </div>
              <button type="button" disabled={busy} onClick={() => void save({ patientId: p.id, on: !p.granted })}
                aria-pressed={p.granted}
                className={`px-5 py-3 rounded-full font-semibold disabled:opacity-50 ${p.granted ? "border border-red-600 text-red-700" : "bg-primary text-white"}`}>
                {p.granted ? t.remove : t.allow}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
