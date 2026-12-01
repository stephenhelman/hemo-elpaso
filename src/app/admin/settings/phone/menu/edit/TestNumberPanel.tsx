"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import type { BoardLang } from "@/lib/board/language";
import { phoneMenuEditText } from "@/translation/phoneMenuEdit";
import { button, card, fill, input, primaryButton, useMenuRequest } from "../useMenuRequest";

export interface TestNumberProps {
  testNumber: { id: string; masked: string; verified: boolean; mine: boolean } | null;
  capturedCounts: boolean;
  locale: BoardLang;
}

export default function TestNumberPanel({ testNumber, capturedCounts, locale }: TestNumberProps) {
  const t = phoneMenuEditText[locale];
  const n = t.number;
  const { busy, send, router } = useMenuRequest(locale);
  const [number, setNumber] = useState("");
  const [code, setCode] = useState<{ code: string; captured: boolean } | null>(null);
  // the shared codes that mean something else for a number
  const words = { invalid: t.errors.invalid_number, rate_limited: t.errors.verify_limited };

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (await send("test-number", "POST", { number }, words)) {
      setNumber(""); // the typed number is not kept on screen
      toast.success(t.savedEmailing);
    }
  }
  async function verify(numberId: string) {
    setCode(null);
    const r = await send<{ code: string; captured: boolean }>("test-number/verify", "POST", { numberId }, words);
    if (r) setCode(r);
  }
  async function remove(numberId: string, masked: string) {
    if (!window.confirm(fill(n.confirmRemove, { number: masked }))) return;
    if (await send("test-number", "DELETE", { numberId }, words)) { setCode(null); toast.success(t.savedEmailing); }
  }

  return (
    <section className={`${card} space-y-3`}>
      <h3 className="text-lg font-semibold text-neutral-900">{n.title}</h3>
      <p className="text-sm text-neutral-600">{n.intro}</p>
      {capturedCounts && <p className="text-sm text-neutral-600">{n.notNeeded}</p>}
      {code && (
        <div role="status" className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
          <p>{code.captured ? n.codeCaptured : n.codeTitle}</p>
          <p className="my-2 font-mono text-3xl tracking-[0.3em]">{code.code}</p>
          <p className="mb-3">{n.codeNote}</p>
          <button type="button" className={button} onClick={() => { setCode(null); router.refresh(); }}>{t.test.refresh}</button>
        </div>
      )}
      {testNumber ? (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-medium text-neutral-900">{testNumber.masked}</span>
            <span className={`rounded-full px-2 py-1 text-xs font-semibold ${testNumber.verified ? "bg-green-100 text-green-800" : "bg-neutral-100 text-neutral-600"}`}>{testNumber.verified ? n.verified : n.unverified}</span>
            <button type="button" className={button} disabled={busy || !testNumber.mine} onClick={() => verify(testNumber.id)}>{testNumber.verified ? n.verifyAgain : n.verify}</button>
            <button type="button" className="text-sm text-red-700 hover:underline disabled:opacity-40" disabled={busy} onClick={() => remove(testNumber.id, testNumber.masked)}>{n.remove}</button>
          </div>
          {!testNumber.mine && <p className="text-sm text-amber-800">{n.notYours}</p>}
        </>
      ) : (
        <form className="flex flex-wrap items-end gap-3" onSubmit={add}>
          <p className="w-full text-sm text-neutral-600">{n.none}</p>
          <label className="text-sm text-neutral-700">{n.label}
            <input type="tel" autoComplete="off" className={`${input} mt-1 block w-52`} value={number} onChange={(e) => setNumber(e.target.value)} required maxLength={20} />
          </label>
          <button type="submit" className={primaryButton} disabled={busy || !number.trim()}>{n.add}</button>
        </form>
      )}
    </section>
  );
}
