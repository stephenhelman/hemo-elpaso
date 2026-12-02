"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Info } from "lucide-react";
import { PLEDGE_TEXT } from "@/content/legal/pledge";
import { formatInSiteZone } from "@/lib/datetime";
import type { MyPhoneView } from "@/lib/phone/members";
import { myPhoneText } from "@/translation/myPhone";

type Lang = "en" | "es";
/** What happened, shown next to the button that was pressed (the admin layout has nowhere for pop-up messages). */
type Note = { at: "pledge" | "settings"; tone: "ok" | "warn" | "error"; text: string };
const BASE = "/api/admin/my-phone";
const input = "rounded-lg border border-neutral-300 px-3 py-2 text-sm";
const primaryButton = "px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium disabled:opacity-40";
const card = "bg-white rounded-2xl border border-neutral-200 p-5";

export default function MyPhoneClient({ view, locale }: { view: MyPhoneView; locale: Lang }) {
  const t = myPhoneText[locale];
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note | null>(null);

  /** One request; errors are codes. Resolves the response body, or null after showing the error. */
  async function send(at: Note["at"], url: string, method: string, body: unknown) {
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setNote({ at, tone: "error", text: t.errors[data.error as string] ?? t.errors.generic }); return null; }
      router.refresh();
      return data as { noticeSent?: boolean };
    } catch {
      setNote({ at, tone: "error", text: t.errors.generic });
      return null;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-8">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">{t.title}</h1>
        <p className="mt-2 text-neutral-600">{t.intro}</p>
        <p className="mt-3 flex gap-2 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900"><Info className="mt-0.5 h-4 w-4 shrink-0" />{t.notYet}</p>
      </div>

      <div role="status" className={`rounded-2xl border p-5 text-sm ${view.gaps.length ? "border-amber-200 bg-amber-50 text-amber-900" : "border-green-200 bg-green-50 text-green-900"}`}>
        {view.gaps.length === 0 ? (
          <p className="flex items-center gap-2 font-medium"><CheckCircle2 className="h-4 w-4" />{t.ready}</p>
        ) : (
          <>
            <p className="font-medium">{t.notReady}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">{view.gaps.map((g) => <li key={g}>{t.gaps[g]}</li>)}</ul>
          </>
        )}
      </div>

      <Pledge view={view} locale={locale} busy={busy} note={note?.at === "pledge" ? note : null} onSign={async (name) => {
        const data = await send("pledge", `${BASE}/pledge`, "POST", { version: view.pledge.version, language: locale, name, agreed: true });
        if (data) setNote({ at: "pledge", tone: data.noticeSent ? "ok" : "warn", text: data.noticeSent ? t.signed : t.signedNoNotice });
      }} />

      {/* a fresh form whenever the saved settings change */}
      <Settings key={JSON.stringify(view.settings)} view={view} locale={locale} busy={busy} note={note?.at === "settings" ? note : null} onSave={async (settings) => {
        if (await send("settings", BASE, "PUT", settings)) setNote({ at: "settings", tone: "ok", text: t.saved });
      }} />
    </div>
  );
}

const TONES: Record<Note["tone"], string> = { ok: "text-green-800", warn: "text-amber-800", error: "text-red-700" };
function Message({ note }: { note: Note | null }) {
  return note ? <p role={note.tone === "error" ? "alert" : "status"} className={`mt-3 text-sm font-medium ${TONES[note.tone]}`}>{note.text}</p> : null;
}

function Pledge({ view, locale, busy, note, onSign }: { view: MyPhoneView; locale: Lang; busy: boolean; note: Note | null; onSign: (name: string) => void }) {
  const t = myPhoneText[locale];
  const text = PLEDGE_TEXT[locale];
  const [agreed, setAgreed] = useState(false);
  const [name, setName] = useState("");
  const signedAt = view.pledge.signedAt;

  return (
    <section className={card}>
      <h2 className="text-lg font-semibold text-neutral-900">{text.title}</h2>
      <p className="mt-2 text-sm text-neutral-700">{text.intro}</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-neutral-700">{text.promises.map((p) => <li key={p}>{p}</li>)}</ul>
      <p className="mt-2 text-sm text-neutral-700">{text.retention}</p>
      {signedAt ? (
        <p className="mt-4 flex items-center gap-2 text-sm font-medium text-green-800">
          <CheckCircle2 className="h-4 w-4" />
          {t.signedOn.replace("{version}", view.pledge.version).replace("{date}", formatInSiteZone(signedAt, locale, { month: "long", day: "numeric", year: "numeric" }))}
        </p>
      ) : (
        <form className="mt-4 space-y-3 border-t border-neutral-100 pt-4" onSubmit={(e) => { e.preventDefault(); onSign(name); }}>
          <label className="flex items-start gap-2 text-sm text-neutral-800">
            <input type="checkbox" className="mt-0.5" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />{text.agree}
          </label>
          <label className="block text-sm text-neutral-700">{t.nameLabel}
            <input className={`${input} mt-1 block w-full max-w-sm`} value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoComplete="name" required />
          </label>
          <button type="submit" className={primaryButton} disabled={busy || !agreed || !name.trim()}>{t.sign}</button>
        </form>
      )}
      <Message note={note} />
    </section>
  );
}

function Settings({ view, locale, busy, note, onSave }: { view: MyPhoneView; locale: Lang; busy: boolean; note: Note | null; onSave: (settings: MyPhoneView["settings"]) => void }) {
  const t = myPhoneText[locale];
  const s = view.settings;
  const [speaksEn, setEn] = useState(s.speaksEn);
  const [speaksEs, setEs] = useState(s.speaksEs);
  const [available, setAvailable] = useState(s.available);
  const [limited, setLimited] = useState(!!s.hours);
  const [days, setDays] = useState<number[]>(s.hours?.days ?? [1, 2, 3, 4, 5]);
  const [start, setStart] = useState(s.hours?.start ?? "09:00");
  const [end, setEnd] = useState(s.hours?.end ?? "17:00");
  // a chosen number that is gone or no longer verified falls back to "newest"
  const [numberId, setNumberId] = useState(view.numbers.some((n) => n.id === s.ringNumberId && n.verified) ? s.ringNumberId! : "");
  const check = "flex items-center gap-2 text-sm text-neutral-800";

  return (
    <form className={`${card} space-y-5`} onSubmit={(e) => {
      e.preventDefault();
      onSave({ speaksEn, speaksEs, available, hours: limited ? { days, start, end } : null, ringNumberId: numberId || null });
    }}>
      <h2 className="text-lg font-semibold text-neutral-900">{t.settings}</h2>

      <label className="flex items-start gap-3">
        <input type="checkbox" role="switch" className="mt-1 h-5 w-5" checked={available} onChange={(e) => setAvailable(e.target.checked)} />
        <span><span className="block font-medium text-neutral-900">{t.available}</span><span className="text-sm text-neutral-600">{t.availableHelp}</span></span>
      </label>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-neutral-900">{t.languages}</legend>
        <label className={check}><input type="checkbox" checked={speaksEn} onChange={(e) => setEn(e.target.checked)} />{t.english}</label>
        <label className={check}><input type="checkbox" checked={speaksEs} onChange={(e) => setEs(e.target.checked)} />{t.spanish}</label>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-neutral-900">{t.hours}</legend>
        <label className={check}><input type="checkbox" checked={!limited} onChange={(e) => setLimited(!e.target.checked)} />{t.anyTime}</label>
        {limited && (
          <div className="flex flex-wrap items-center gap-3 text-sm text-neutral-700">
            <div className="flex flex-wrap gap-2">
              {t.days.map((d, i) => (
                <label key={d} className="flex items-center gap-1">
                  <input type="checkbox" checked={days.includes(i)} onChange={() => setDays((v) => (v.includes(i) ? v.filter((x) => x !== i) : [...v, i].sort()))} />{d}
                </label>
              ))}
            </div>
            <label className="flex items-center gap-2">{t.from}<input type="time" className={input} value={start} onChange={(e) => setStart(e.target.value)} /></label>
            <label className="flex items-center gap-2">{t.to}<input type="time" className={input} value={end} onChange={(e) => setEnd(e.target.value)} /></label>
          </div>
        )}
      </fieldset>

      <div>
        <label className="block text-sm font-medium text-neutral-900" htmlFor="ring-number">{t.number}</label>
        <p className="text-sm text-neutral-600" id="ring-number-help">{t.numberHelp}</p>
        {view.numbers.length === 0 ? (
          <p className="mt-1 text-sm text-neutral-600">{t.noNumbers}</p>
        ) : (
          <select id="ring-number" aria-describedby="ring-number-help" className={`${input} mt-1 min-w-[16rem]`} value={numberId} onChange={(e) => setNumberId(e.target.value)}>
            <option value="">{t.newest}</option>
            {view.numbers.map((n) => <option key={n.id} value={n.id} disabled={!n.verified}>{n.masked}{n.verified ? "" : ` (${t.unverified})`}</option>)}
          </select>
        )}
      </div>

      <div>
        <button type="submit" className={primaryButton} disabled={busy}>{t.save}</button>
        <Message note={note} />
      </div>
    </form>
  );
}
