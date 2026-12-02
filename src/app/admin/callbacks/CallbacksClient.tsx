"use client";

import CallButton from "@/components/dialer/CallButton";
import type { CallbackItem } from "@/lib/phone/callbacks";
import { callbacksText } from "@/translation/callbacks";

/** The list of calls to return. Each row is the option's label, the language and a Call button: nothing about the caller. */
export default function CallbacksClient({ items, dialerOn, locale }: { items: CallbackItem[]; dialerOn: boolean; locale: "en" | "es" }) {
  const t = callbacksText[locale];
  return (
    <div className="mx-auto max-w-2xl space-y-5 p-4 sm:p-8">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">{t.title}</h1>
        <p className="mt-1 text-neutral-600">{t.intro}</p>
        <p className="mt-1 text-sm text-neutral-600">{t.privacy}</p>
        {!dialerOn && <p role="alert" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{t.off}</p>}
      </div>
      {items.length === 0 && <p className="text-sm text-neutral-600">{t.empty}</p>}
      <ul className="space-y-3">
        {items.map((c) => (
          <li key={c.id} className="rounded-2xl border border-neutral-200 bg-white p-5" data-callback-id={c.id}>
            <p className="text-lg font-semibold text-neutral-900">{c.label[locale]}</p>
            <p className="mt-1 text-sm text-neutral-600">{t.language}: {t.languages[c.language] ?? c.language} · {t.triesLeft(c.triesLeft)}</p>
            <div className="mt-3">
              {c.triesLeft > 0
                ? <CallButton target={{ voicemailId: c.id, purpose: "callback", name: c.label[locale] }} />
                : <p className="text-sm font-medium text-amber-800">{t.limit}</p>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
