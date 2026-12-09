"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { pendingText } from "@/translation/doorStaff";

export default function CodeLookup({ eventId, locale }: { eventId: string; locale: "en" | "es" }) {
  const t = pendingText[locale];
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  const open = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/admin/door-pending", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ eventId, code }) });
      if (res.ok) { router.push(`/admin/door-pending/${(await res.json()).id}`); return; }
      toast.error(res.status === 404 ? t.notFound : t.failed);
    } catch {
      toast.error(t.failed);
    }
    setBusy(false);
  };

  return (
    <form onSubmit={(e) => void open(e)} className="flex flex-wrap items-end gap-3">
      <label className="text-sm font-medium text-neutral-700">{t.code}
        <input value={code} onChange={(e) => setCode(e.target.value)} maxLength={8} autoComplete="off" autoCapitalize="characters" placeholder="H-27"
          className="block mt-1 w-40 px-3 py-3 border-2 border-neutral-300 rounded-lg text-2xl font-bold uppercase" />
      </label>
      <button type="submit" disabled={busy || code.trim().length < 3} className="px-6 py-3.5 rounded-full bg-primary text-white font-semibold disabled:opacity-50">{t.open}</button>
    </form>
  );
}
