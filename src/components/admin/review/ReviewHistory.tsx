import { formatInSiteZone } from "@/lib/datetime";
import { HOLD_REASON_LABEL } from "@/lib/review/rules";
import type { ReviewHistoryEntry } from "@/lib/review/history";
import { END_TEXT, OUTCOME_TEXT } from "@/translation/dialer";

const STATUS: Record<string, string> = { pending_review: "Pending review", approved: "Approved", on_hold: "On hold" };
const when = (at: string) => formatInSiteZone(at, "en", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

/** A household's review record: status changes and review calls, newest first. English, like the review pages. */
export default function ReviewHistory({ entries }: { entries: ReviewHistoryEntry[] }) {
  if (entries.length === 0) return <p className="text-sm text-neutral-600">Nothing yet.</p>;
  return (
    <ul className="divide-y divide-neutral-100">
      {entries.map((e, i) => (
        <li key={`${e.at}-${i}`} className="py-2 text-sm text-neutral-800">
          <span className="text-neutral-500">{when(e.at)}</span>{" · "}
          {e.kind === "status" ? (
            <>Status: <strong>{STATUS[e.status] ?? e.status}</strong>{e.reason ? ` (${HOLD_REASON_LABEL[e.reason as keyof typeof HOLD_REASON_LABEL]?.en ?? e.reason})` : ""}</>
          ) : (
            <>
              Call{e.member ? ` to ${e.member}` : ""}: <strong>{e.outcome ? OUTCOME_TEXT[e.outcome].en : "No result saved"}</strong>
              {e.dialStatus === "captured" ? ` (${END_TEXT.captured.en})` : e.dialStatus && e.dialStatus !== "completed" ? ` (${END_TEXT[e.dialStatus].en})` : ""}
              {e.durationSeconds ? ` · ${Math.floor(e.durationSeconds / 60)}:${String(e.durationSeconds % 60).padStart(2, "0")}` : ""}
            </>
          )}
          {e.by ? <span className="text-neutral-500"> · {e.by}</span> : null}
        </li>
      ))}
    </ul>
  );
}
