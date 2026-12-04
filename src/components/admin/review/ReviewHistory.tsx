"use client";

import { formatInSiteZone } from "@/lib/datetime";
import { HOLD_REASON_LABEL } from "@/lib/review/rules";
import type { ReviewHistoryEntry } from "@/lib/review/history";
import { END_TEXT, OUTCOME_TEXT } from "@/translation/dialer";
import { doorTranslation } from "@/translation/door";
import { useBoardLocale } from "@/components/admin/BoardLocaleProvider";

const STATUS: Record<string, string> = { pending_review: "Pending review", approved: "Approved", on_hold: "On hold" };
const when = (at: string, locale: "en" | "es") => formatInSiteZone(at, locale, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

/** A household's review record: status changes and review calls, newest first. */
export default function ReviewHistory({ entries }: { entries: ReviewHistoryEntry[] }) {
  const locale = useBoardLocale();
  if (entries.length === 0) return <p className="text-sm text-neutral-600">Nothing yet.</p>;
  return (
    <ul className="divide-y divide-neutral-100">
      {entries.map((e, i) => (
        <li key={`${e.at}-${i}`} className="py-2 text-sm text-neutral-800">
          <span className="text-neutral-500">{when(e.at, locale)}</span>{" · "}
          {e.kind === "status" && e.inPerson ? (
            <strong>{doorTranslation[locale].registeredBy(e.by, locale === "es" ? e.inPerson.eventEs : e.inPerson.eventEn)}</strong>
          ) : e.kind === "status" ? (
            <>Status: <strong>{STATUS[e.status] ?? e.status}</strong>{e.reason ? ` (${HOLD_REASON_LABEL[e.reason as keyof typeof HOLD_REASON_LABEL]?.[locale] ?? e.reason})` : ""}</>
          ) : (
            <>
              Call{e.member ? ` to ${e.member}` : ""}: <strong>{e.outcome ? OUTCOME_TEXT[e.outcome][locale] : "No result saved"}</strong>
              {e.dialStatus === "captured" ? ` (${END_TEXT.captured[locale]})` : e.dialStatus && e.dialStatus !== "completed" ? ` (${END_TEXT[e.dialStatus][locale]})` : ""}
              {e.durationSeconds ? ` · ${Math.floor(e.durationSeconds / 60)}:${String(e.durationSeconds % 60).padStart(2, "0")}` : ""}
            </>
          )}
          {e.by && !(e.kind === "status" && e.inPerson) ? <span className="text-neutral-500"> · {e.by}</span> : null}
        </li>
      ))}
    </ul>
  );
}
