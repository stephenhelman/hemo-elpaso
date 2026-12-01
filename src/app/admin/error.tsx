"use client";

import { AlertTriangle } from "lucide-react";
import { useBoardLocale } from "@/components/admin/BoardLocaleProvider";
import { adminErrorText } from "@/translation/boardCommon";

/**
 * Shown inside the admin frame when a page fails to load. The error's own message is never shown: it can hold record
 * details. The code (a digest) matches the line in the server log. A failure in the admin layout itself is not caught
 * here.
 */
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = adminErrorText[useBoardLocale()];
  return (
    <div className="p-4 md:p-8">
      <div role="alert" className="mx-auto max-w-md rounded-2xl border border-neutral-200 bg-white p-8 text-center">
        <AlertTriangle className="mx-auto mb-4 h-10 w-10 text-amber-600" aria-hidden="true" />
        <h1 className="mb-2 text-2xl font-display font-bold text-neutral-900">{t.title}</h1>
        <p className="mb-6 text-sm leading-relaxed text-neutral-600">{t.body}</p>
        <div className="flex flex-col gap-3">
          <button type="button" onClick={reset} className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-600">
            {t.retry}
          </button>
          {/* a plain <a>: a full load, in case the failure is in the page's own scripts */}
          <a href="/admin/dashboard" className="rounded-full border border-neutral-300 px-5 py-2.5 text-sm font-semibold text-neutral-700 hover:bg-neutral-50">
            {t.back}
          </a>
        </div>
        {error.digest && <p className="mt-4 text-xs text-neutral-500">{t.code}: <code>{error.digest}</code></p>}
      </div>
    </div>
  );
}
