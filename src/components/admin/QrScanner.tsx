"use client";

import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { Camera, CheckCircle, Loader2, XCircle } from "lucide-react";
import { useBoardLocale } from "@/components/admin/BoardLocaleProvider";
import { checkinText } from "@/translation/doorStaff";
import CheckInPeople, { checkInHeadcount, defaultCheckInSelection, type CheckInPerson, type CheckInSelection } from "@/components/admin/CheckInPeople";

interface Resolved {
  rsvpId: string;
  name: string;
  partySize: number;
  noPhotos: boolean;
  people: CheckInPerson[];
  guestCount: number;
  guestsCheckedIn: number;
  alreadyCheckedIn: boolean;
}

/**
 * Scan the attendee's QR (payload = raw check-in token), show who it is, a
 * per-person checklist (checked by default) with a NO PHOTOS badge per person,
 * and confirm check-in. Headcount = checked people + confirmed guests.
 */
export default function QrScanner({ eventId, onScanSuccess }: { eventId: string; onScanSuccess: () => void }) {
  const t = checkinText[useBoardLocale()];
  const say = (code: unknown) => t.errors[String(code)] ?? t.errors.generic;
  // the camera library keeps the first callback it was given
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resolved, setResolved] = useState<Resolved | null>(null);
  const [sel, setSel] = useState<CheckInSelection>({ attendeeIds: [], guests: 0 });
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const pausedRef = useRef(false);
  const lastRef = useRef<string | null>(null);

  useEffect(() => () => { scannerRef.current?.stop().catch(() => {}); }, []);

  const showFlash = (ok: boolean, text: string) => {
    setFlash({ ok, text });
    setTimeout(() => setFlash(null), 3000);
  };

  const onDecode = async (decoded: string) => {
    if (pausedRef.current || lastRef.current === decoded) return;
    pausedRef.current = true; // one scan at a time until confirmed/cancelled
    lastRef.current = decoded;
    setTimeout(() => (lastRef.current = null), 3000);
    setBusy(true);
    try {
      const res = await fetch("/api/admin/checkin/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId, token: decoded }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { showFlash(false, say(data.error)); pausedRef.current = false; return; }
      if (data.alreadyCheckedIn) { showFlash(false, t.already(data.name)); pausedRef.current = false; return; }
      setResolved(data);
      setSel(defaultCheckInSelection(data.people, data.guestCount, data.guestsCheckedIn));
    } catch {
      showFlash(false, t.errors.network);
      pausedRef.current = false;
    } finally { setBusy(false); }
  };

  const confirm = async () => {
    if (!resolved) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/checkin/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId, rsvpId: resolved.rsvpId, attendeeIds: sel.attendeeIds, guests: sel.guests }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) { showFlash(true, t.scanned(resolved.name, data.headcount)); onScanSuccess(); }
      else showFlash(false, say(data.error));
    } finally {
      setBusy(false); setResolved(null); pausedRef.current = false;
    }
  };

  const cancel = () => { setResolved(null); pausedRef.current = false; };

  const start = async () => {
    try {
      const q = new Html5Qrcode("qr-reader");
      scannerRef.current = q;
      await q.start({ facingMode: "environment" }, { fps: 10, qrbox: 250 }, onDecode, () => {});
      setScanning(true);
    } catch {
      showFlash(false, t.noCamera);
    }
  };
  const stop = async () => {
    await scannerRef.current?.stop().catch(() => {});
    scannerRef.current = null; setScanning(false);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-neutral-200 p-4">
        <div id="qr-reader" className="w-full overflow-hidden rounded-lg" />
        {!scanning ? (
          <div className="text-center py-6">
            <Camera className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
            <button onClick={start} className="px-6 py-2.5 rounded-lg bg-primary text-white font-semibold text-sm hover:bg-primary-600">
              {t.startScan}
            </button>
          </div>
        ) : (
          <button onClick={stop} className="mt-3 min-h-11 text-sm text-neutral-500 hover:underline">{t.stopScan}</button>
        )}
      </div>

      {flash && (
        <div className={`flex items-center gap-2 rounded-xl p-4 text-sm font-semibold ${flash.ok ? "bg-green-50 text-green-800 border border-green-200" : "bg-red-50 text-red-800 border border-red-200"}`}>
          {flash.ok ? <CheckCircle className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
          {flash.text}
        </div>
      )}

      {resolved && (
        <div className="bg-white rounded-xl border-2 border-primary p-5 space-y-4">
          <div>
            <p className="text-xl font-display font-bold text-neutral-900">{resolved.name}</p>
            <p className="text-sm text-neutral-500">{t.rsvpParty(resolved.partySize)}</p>
          </div>
          <CheckInPeople people={resolved.people} guestCount={resolved.guestCount} value={sel} onChange={setSel} />
          <p className="text-sm font-semibold text-neutral-700">{t.here(checkInHeadcount(resolved.people, sel))}</p>
          <div className="flex gap-3">
            <button onClick={confirm} disabled={busy || checkInHeadcount(resolved.people, sel) < 1} className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-green-600 text-white font-semibold text-sm hover:bg-green-700 disabled:opacity-60">
              {busy && <Loader2 className="w-4 h-4 animate-spin" />} {t.confirm}
            </button>
            <button onClick={cancel} className="px-5 py-3 rounded-lg border border-neutral-300 text-sm font-semibold text-neutral-700">{t.cancel}</button>
          </div>
        </div>
      )}
    </div>
  );
}
