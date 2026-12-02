import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdminWithPermissions } from "@/lib/permissions";
import { getBoardLocale } from "@/lib/board/locale";
import { callerView } from "@/lib/dialer/caller-list";
import { formatEventDateTime, formatNumericDate } from "@/lib/datetime";
import CallButton from "@/components/dialer/CallButton";
import { callListText } from "@/translation/callList";
import { OUTCOME_TEXT } from "@/translation/dialer";

export const dynamic = "force-dynamic";

/** Families to invite or confirm by phone, for board members who dial. No phone numbers (lib/dialer/caller-list.ts). */
export default async function CallListPage({ searchParams }: { searchParams: { event?: string } }) {
  const admin = await getAdminWithPermissions();
  if (!admin) redirect("/");
  if (!admin.can("canUseDialer")) redirect("/admin/dashboard");
  const locale = await getBoardLocale(admin);
  const t = callListText[locale];
  const view = await callerView(admin, typeof searchParams.event === "string" ? searchParams.event : null);
  if (view.state === "forbidden") redirect("/admin/dashboard");

  return (
    <div className="mx-auto max-w-3xl space-y-5 p-4 sm:p-8">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">{t.title}</h1>
        <p className="mt-1 text-neutral-600">{t.intro}</p>
      </div>
      {view.state === "off" && <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{t.off}</p>}
      {view.state === "no_pledge" && (
        <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          {t.needPledge}{" "}
          <Link href="/admin/my-phone" className="font-semibold underline underline-offset-2">{t.goMyPhone}</Link>
        </p>
      )}
      {view.state === "ok" && (
        <>
          <section>
            <h2 className="mb-2 font-semibold text-neutral-900">{t.chooseEvent}</h2>
            {view.events.length === 0 && <p className="text-sm text-neutral-600">{t.noEvents}</p>}
            <ul className="space-y-2">
              {view.events.map((e) => (
                <li key={e.id}>
                  {/* no prefetch: opening an event's list is audited, so only a real visit may load it */}
                  <Link
                    href={`/admin/call-list?event=${e.id}`} prefetch={false} aria-current={view.event?.id === e.id ? "page" : undefined}
                    className={`block rounded-xl border p-4 ${view.event?.id === e.id ? "border-primary bg-primary/5" : "border-neutral-200 bg-white hover:bg-neutral-50"}`}
                  >
                    <span className="block font-semibold text-neutral-900">{locale === "es" ? e.titleEs : e.titleEn}</span>
                    <span className="block text-sm text-neutral-600">{formatEventDateTime(e.eventDate, locale)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          {view.event && (
            <section>
              <h2 className="mb-2 font-semibold text-neutral-900">{locale === "es" ? view.event.titleEs : view.event.titleEn} ({view.rows.length})</h2>
              {view.rows.length === 0 && <p className="text-sm text-neutral-600">{t.noRows}</p>}
              <ul className="space-y-3">
                {view.rows.map((r) => (
                  <li key={r.householdId} className="rounded-2xl border border-neutral-200 bg-white p-4">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span className="font-semibold text-neutral-900">{r.name}</span>
                      <CallButton target={{ householdId: r.householdId, purpose: r.purpose, eventId: view.event!.id, name: r.name }} />
                      <span className="text-xs text-neutral-600">{t.speaks[r.language]}</span>
                      <span className="text-xs text-neutral-600">{t.people(r.familySize)}</span>
                      <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-800">{t.purpose[r.purpose]}</span>
                      <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-semibold text-neutral-700">{t.attendance[r.attendanceType]}</span>
                    </div>
                    {/* what to tell them, in THEIR language */}
                    <div lang={r.language} className="mt-2 rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-sm text-neutral-800">
                      <p className="font-semibold">{r.script.title}</p>
                      <p>{callListText[r.language].when}: {r.script.when}</p>
                      {r.script.kind === "in_person" ? (
                        <p>{callListText[r.language].where}: {r.script.where}</p>
                      ) : (
                        <>
                          <p className="break-all">Google Meet: {r.script.meetUrl}</p>
                          <p className="break-all">YouTube: {r.script.youtubeUrl}</p>
                        </>
                      )}
                    </div>
                    {r.lastCall && <p className="mt-2 text-xs text-neutral-500">{t.lastCall(OUTCOME_TEXT[r.lastCall.outcome][locale], formatNumericDate(r.lastCall.calledAt, locale))}</p>}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
