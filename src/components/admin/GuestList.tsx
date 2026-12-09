"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { CheckCircle, Loader2, Search, Undo2 } from "lucide-react";
import { doorTranslation } from "@/translation/door";
import { checkinText } from "@/translation/doorStaff";
import CheckInPeople, { checkInHeadcount, defaultCheckInSelection, type CheckInPerson, type CheckInSelection } from "@/components/admin/CheckInPeople";

interface Guest {
  rsvpId: string; name: string; phone: string | null; partySize: number;
  people: CheckInPerson[]; guestCount: number; guestsCheckedIn: number;
  noPhotos: boolean; checkInId: string | null; headcount: number | null;
}

/**
 * Guest-list mode: search this event's RSVPs by name or phone. Each household shows its people with a
 * checkbox (checked by default) and a per-person NO PHOTOS badge; one tap checks in the selected people.
 */
export default function GuestList({ eventId, onChange, initialNoPhotosOnly = false, highlightRsvpId = null, locale = "en" }: {
  eventId: string; onChange: () => void; initialNoPhotosOnly?: boolean;
  /** The family just saved at the door: listed first and marked. */
  highlightRsvpId?: string | null; locale?: "en" | "es";
}) {
  const t = checkinText[locale];
  const [q, setQ] = useState("");
  const [guests, setGuests] = useState<Guest[]>([]);
  const [sels, setSels] = useState<Record<string, CheckInSelection>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [noPhotosOnly, setNoPhotosOnly] = useState(initialNoPhotosOnly);

  const load = useCallback(async (query: string) => {
    const res = await fetch(`/api/admin/checkin/guests?eventId=${eventId}&q=${encodeURIComponent(query)}${noPhotosOnly ? "&noPhotos=1" : ""}${highlightRsvpId ? `&pin=${encodeURIComponent(highlightRsvpId)}` : ""}`);
    if (!res.ok) return;
    const list: Guest[] = (await res.json()).guests ?? [];
    setGuests(list);
    setSels(Object.fromEntries(list.map((g) => [g.rsvpId, defaultCheckInSelection(g.people, g.guestCount, g.guestsCheckedIn)])));
  }, [eventId, noPhotosOnly, highlightRsvpId]);

  useEffect(() => { const t = setTimeout(() => load(q), 250); return () => clearTimeout(t); }, [q, load]);

  const run = async (key: string, req: () => Promise<Response>, ok: string) => {
    setBusy(key);
    try {
      const res = await req();
      const data = await res.json().catch(() => ({}));
      if (!res.ok) toast.error(t.errors[String(data.error)] ?? t.errors.generic); else toast.success(ok);
      await load(q); onChange();
    } catch {
      toast.error(t.errors.network);
    } finally { setBusy(null); }
  };

  const checkIn = (g: Guest) =>
    run(g.rsvpId, () => fetch("/api/admin/checkin/confirm", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventId, rsvpId: g.rsvpId, attendeeIds: sels[g.rsvpId]?.attendeeIds, guests: sels[g.rsvpId]?.guests, manual: true }),
    }), t.checkedToast(g.name));
  const undoAll = (g: Guest) => run(g.rsvpId, () => fetch(`/api/admin/checkin/confirm?checkInId=${g.checkInId}`, { method: "DELETE" }), t.undone);
  const undoOne = (g: Guest, attendeeId: string) => run(g.rsvpId, () => fetch(`/api/admin/checkin/confirm?attendeeId=${attendeeId}`, { method: "DELETE" }), t.undone);

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.search} aria-label={t.search}
          className="w-full pl-9 pr-3 py-3 border border-neutral-300 rounded-xl text-base" />
      </div>
      <label className="flex items-center gap-2 min-h-11 text-sm text-neutral-700 cursor-pointer w-fit">
        <input type="checkbox" checked={noPhotosOnly} onChange={(e) => setNoPhotosOnly(e.target.checked)} className="w-4 h-4 rounded border-neutral-300 text-primary focus:ring-primary" />
        {t.noPhotosOnly}
      </label>
      <div className="bg-white rounded-xl border border-neutral-200 divide-y divide-neutral-100 lg:max-h-[560px] lg:overflow-y-auto">
        {guests.length === 0 && <p className="p-6 text-center text-neutral-400 text-sm">{t.noMatch}</p>}
        {guests.map((g) => {
          const sel = sels[g.rsvpId] ?? { attendeeIds: [], guests: 0 };
          const pending = g.people.some((p) => !p.checkedIn) || g.guestCount > g.guestsCheckedIn;
          return (
            <div key={g.rsvpId} className={`p-4 space-y-3 ${g.rsvpId === highlightRsvpId ? "bg-amber-50 ring-2 ring-inset ring-amber-400" : ""}`}>
              {g.rsvpId === highlightRsvpId && <p className="inline-block rounded-full bg-amber-200 px-2 py-0.5 text-xs font-semibold text-amber-900">{doorTranslation[locale].justSaved}</p>}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-neutral-900">{g.name}</p>
                  <p className="text-sm text-neutral-500">
                    {t.party(g.partySize)}{g.phone ? ` · ${g.phone}` : ""}
                    {g.checkInId ? ` · ${t.nowHere(g.headcount ?? 0)}` : ""}
                  </p>
                </div>
                {g.checkInId && (
                  <button onClick={() => undoAll(g)} disabled={busy === g.rsvpId}
                    className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border border-neutral-300 text-neutral-600 text-sm font-semibold disabled:opacity-60">
                    <Undo2 className="w-4 h-4" /> {t.undoAll}
                  </button>
                )}
              </div>
              <CheckInPeople people={g.people} guestCount={g.guestCount} value={sel} busy={busy === g.rsvpId}
                onChange={(v) => setSels((s) => ({ ...s, [g.rsvpId]: v }))} onUndo={(id) => undoOne(g, id)} />
              {pending && (
                <button onClick={() => checkIn(g)} disabled={busy === g.rsvpId || checkInHeadcount(g.people, sel) < 1}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-green-600 text-white text-base font-semibold hover:bg-green-700 disabled:opacity-60">
                  {busy === g.rsvpId ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                  {t.checkIn(checkInHeadcount(g.people, sel))}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
