"use client";

import { useState } from "react";
import { useLocaleRefresh } from "@/hooks/useLocaleRefresh";
import { chooseBoardLanguage } from "@/lib/board/language-client";
import { errorText } from "@/lib/board/errors";
import type { BoardLang } from "@/lib/board/language";
import { languageQuestionText as t } from "@/translation/languageQuestion";

/**
 * Asked once, to a board account with no saved language. If saving fails the person is never locked out: they can
 * go on, and are asked again next time.
 */
export default function LanguageQuestion() {
  const { refresh } = useLocaleRefresh();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function choose(language: BoardLang) {
    setBusy(true);
    setError(null);
    const failed = await chooseBoardLanguage(language);
    setBusy(false);
    if (failed) return setError(failed);
    setDone(true);
    refresh();
  }

  if (done) return null;
  const button = "min-h-[48px] flex-1 rounded-full bg-primary px-6 py-3 text-base font-semibold text-white hover:bg-primary-600 disabled:opacity-50";
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="language-question" className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4 print:hidden">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div id="language-question" className="space-y-2">
          <p lang="es" className="text-lg font-semibold text-neutral-900">{t.title.es}</p>
          <p lang="en" className="text-neutral-600">{t.title.en}</p>
        </div>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button type="button" lang="es" disabled={busy} onClick={() => choose("es")} className={button}>Español</button>
          <button type="button" lang="en" disabled={busy} onClick={() => choose("en")} className={button}>English</button>
        </div>
        <p lang="es" className="mt-4 text-sm text-neutral-600">{t.note.es}</p>
        <p lang="en" className="mt-1 text-sm text-neutral-500">{t.note.en}</p>
        {error && (
          <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">
            <p lang="es">{errorText("es", error)}</p>
            <p lang="en">{errorText("en", error)}</p>
            <button type="button" onClick={() => setDone(true)} className="mt-2 font-semibold underline">
              {t.skip.es} / {t.skip.en}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
