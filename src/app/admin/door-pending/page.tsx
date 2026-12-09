import { redirect } from "next/navigation";
import Link from "next/link";
import { getBoardLocale } from "@/lib/board/locale";
import { getAdminWithPermissions } from "@/lib/permissions";
import { pendingQueue } from "@/lib/door/pending";
import { formatNumericDateTime } from "@/lib/datetime";
import { pendingText } from "@/translation/doorStaff";
import CodeLookup from "./CodeLookup";

export const dynamic = "force-dynamic";

/** President and Vice President: the families door staff registered, and the ticket code box. */
export default async function DoorPendingPage({ searchParams }: { searchParams: { event?: string } }) {
  const admin = await getAdminWithPermissions();
  if (!admin) redirect("/");
  const queue = await pendingQueue(admin, searchParams.event);
  if (!queue) redirect("/admin/dashboard");
  const locale = await getBoardLocale(admin);
  const t = pendingText[locale];

  return (
    <div className="p-4 md:p-8 max-w-4xl space-y-5">
      <div className="space-y-1">
        <h1 className="text-3xl font-display font-bold text-neutral-900">{t.title}</h1>
        <p className="text-neutral-600">{t.intro}</p>
      </div>
      {!queue.eventId ? (
        <p className="text-neutral-500">{t.empty}</p>
      ) : (
        <>
          {queue.events.length > 1 && (
            <nav className="flex flex-wrap gap-2" aria-label={t.event}>
              {queue.events.map((e) => (
                <Link key={e.id} href={`/admin/door-pending?event=${e.id}`} aria-current={e.id === queue.eventId ? "page" : undefined}
                  className={`px-4 py-2.5 rounded-lg text-sm font-semibold ${e.id === queue.eventId ? "bg-primary text-white" : "border border-neutral-300 text-neutral-700"}`}>
                  {locale === "es" ? e.titleEs : e.titleEn} · {t.waiting(e.waiting)}
                </Link>
              ))}
            </nav>
          )}
          <CodeLookup eventId={queue.eventId} locale={locale} />
          <ul className="space-y-2">
            {queue.rows.map((r) => (
              <li key={r.id}>
                <Link href={`/admin/door-pending/${r.id}`} className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 hover:border-primary ${r.finished ? "border-neutral-200 bg-neutral-50" : "border-amber-300 bg-white"}`}>
                  <span className="flex items-center gap-4">
                    <span className="font-display font-bold text-2xl text-neutral-900 w-20 whitespace-nowrap">{r.code ?? "—"}</span>
                    <span>
                      <span className="block font-semibold text-neutral-900">{r.family}</span>
                      <span className="block text-sm text-neutral-600">{t.by}: {r.registeredBy} · {t.arrived}: {formatNumericDateTime(r.arrived, locale)}</span>
                    </span>
                  </span>
                  <span className={`text-sm font-semibold ${r.finished ? "text-green-700" : "text-amber-800"}`}>{r.finished ? t.finished : t.pending}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
