"use client";

/**
 * "Call this family" on the household record (President and Vice President): pick a reason, then Call. The button takes
 * the household id; the server looks the number up. Below it, the general calls made before.
 */
import { useState } from "react";
import Link from "next/link";
import CallButton from "@/components/dialer/CallButton";
import { clock } from "@/components/dialer/CallBar";
import { GENERAL_REASONS, isGeneralReason, type GeneralReason } from "@/lib/dialer/rules";
import type { GeneralCallEntry, GeneralCallState } from "@/lib/dialer/general";
import { formatNumericDateTime } from "@/lib/datetime";
import { END_TEXT, PROBLEM_TEXT, REASON_TEXT, dialerText, outcomeLabel } from "@/translation/dialer";
import { callListText } from "@/translation/callList";

export default function GeneralCallPanel({ locale, householdId, call, history }: {
  locale: "en" | "es";
  householdId: string;
  call: GeneralCallState;
  history: GeneralCallEntry[];
}) {
  const t = dialerText[locale];
  const [reason, setReason] = useState<GeneralReason | "">("");
  if (call.state === "hidden") return null;

  return (
    <section aria-labelledby="general-call-title" className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-3">
      <h2 id="general-call-title" className="font-semibold text-neutral-900">{t.generalTitle}</h2>

      {call.state === "no_pledge" && (
        <p className="text-sm text-amber-900">
          {PROBLEM_TEXT.no_pledge[locale]}{" "}
          <Link href="/admin/my-phone" className="font-semibold underline">{callListText[locale].goMyPhone}</Link>
        </p>
      )}
      {call.state === "blocked" && <p className="text-sm text-amber-900">{PROBLEM_TEXT[call.error][locale]}</p>}
      {call.state === "ready" && (
        <>
          <p className="text-sm text-neutral-600">{t.generalHint}</p>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-sm font-medium text-neutral-700">
              {t.generalReason}
              <select value={reason} onChange={(e) => setReason(isGeneralReason(e.target.value) ? e.target.value : "")} className="mt-1 block rounded-lg border border-neutral-300 px-3 py-2 text-sm">
                <option value="">{t.chooseReason}</option>
                {GENERAL_REASONS.map((r) => <option key={r} value={r}>{REASON_TEXT[r][locale]}</option>)}
              </select>
            </label>
            <CallButton target={{ householdId, purpose: "general", ...(reason ? { reason } : {}), name: call.name }} disabled={!reason} />
          </div>
        </>
      )}

      {history.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-neutral-700 mb-1">{t.generalHistory}</h3>
          <ul className="divide-y divide-neutral-100 text-sm text-neutral-600">
            {history.map((h) => (
              <li key={h.at} className="py-1.5">
                {[
                  formatNumericDateTime(h.at, locale),
                  h.by,
                  h.reason && REASON_TEXT[h.reason][locale],
                  h.outcome ? outcomeLabel("general", h.outcome, locale) : t.noResult,
                  h.dialStatus && END_TEXT[h.dialStatus][locale],
                  h.durationSeconds ? clock(h.durationSeconds) : null,
                ].filter(Boolean).join(" · ")}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
