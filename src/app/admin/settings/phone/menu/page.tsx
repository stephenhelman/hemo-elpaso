import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { getAdminWithPermissions } from "@/lib/permissions";
import { getBoardLocale } from "@/lib/board/locale";
import { formatShortDate } from "@/lib/datetime";
import { menuPageView, type LineView, type MenuPageView } from "@/lib/phone/menu/view";
import type { Spoken } from "@/lib/phone/menu/script";
import { phoneMenuText } from "@/translation/phoneMenu";
import { phoneMenuReviewText } from "@/translation/phoneMenuReview";
import RollbackButton from "./RollbackButton";
import StartDraftButton from "./StartDraftButton";

export const dynamic = "force-dynamic";

type Text = (typeof phoneMenuText)["en"];
type Option = MenuPageView["sides"][number]["options"][number];

const card = "bg-white rounded-2xl border border-neutral-200 p-5";
const heading = "text-xs font-semibold uppercase tracking-wide text-neutral-500";
const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));

/** The words as the line says them, each marked with its own language. */
function Words({ lines }: { lines: Spoken[] }) {
  return (
    <div className="mt-1 space-y-1">
      {lines.map((l) => <p key={`${l.lang}:${l.text}`} lang={l.lang} className="text-sm text-neutral-900">{l.text}</p>)}
    </div>
  );
}

function Line({ line, t }: { line: LineView; t: Text }) {
  const hours = line.hours ? `${line.hours.days.map((d) => t.days[d]).join(", ")} · ${line.hours.start}–${line.hours.end}` : t.anyTime;
  const who = line.masked ? `${line.owner ?? "—"} ${line.masked}` : t.nobody;
  const problem = line.problem && line.problem !== "hours_unreadable" ? t.problems[line.problem] : null;
  return (
    <dl className="mt-3 space-y-2 border-t border-neutral-100 pt-3 text-sm">
      <div>
        <dt className={heading}>{t.whoAnswers}</dt>
        <dd className="text-neutral-900">{who} <span className="text-neutral-500">({t.sources[line.dutySource]})</span></dd>
        {problem && <dd className="text-amber-800">{problem}</dd>}
      </div>
      <div>
        <dt className={heading}>{t.hours}</dt>
        {line.hoursReadable
          ? <dd className="text-neutral-900">{hours} <span className="text-neutral-500">({t.sources[line.hoursSource]})</span></dd>
          : <dd className="text-amber-800">{t.hoursUnreadable}</dd>}
      </div>
    </dl>
  );
}

function OptionCard({ option, t }: { option: Option; t: Text }) {
  const o = option.outcome;
  return (
    <li className={card}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">{fill(t.key, { key: option.key })}</span>
        <h4 className="flex-1 font-semibold text-neutral-900" lang={option.choice.lang}>{option.label}</h4>
        <span className="rounded-full bg-neutral-100 px-2 py-1 text-xs font-semibold text-neutral-600">{t.types[o.type]}</span>
      </div>
      <p className={`${heading} mt-3`}>{t.callerHears}</p>
      <Words lines={[option.choice]} />
      {o.type === "ring" ? (
        <>
          <p className={`${heading} mt-3`}>{t.answererHears}</p>
          <p className="text-xs text-neutral-500">{t.answererNote}</p>
          <Words lines={[...o.answererHears.en, ...o.answererHears.es]} />
          <p className={`${heading} mt-3`}>{t.noAnswer}</p>
          <Words lines={o.unanswered} />
        </>
      ) : (
        <>
          <Words lines={o.says} />
          {o.type === "message" && <p className="mt-1 text-xs text-neutral-500">{t.thenMenu}</p>}
        </>
      )}
      {option.line && <Line line={option.line} t={t} />}
    </li>
  );
}

/**
 * The current menu version, who would answer it, the open draft and the history. Changes are on ./edit (the settings
 * admin account). The live phone line does not use any of it yet.
 */
export default async function PhoneMenuPage() {
  const admin = await getAdminWithPermissions();
  if (!admin) redirect("/");
  if (!admin.can("canManagePhoneRouting") && !admin.can("canSwapPhoneDuty")) redirect("/admin/dashboard");
  const canEdit = admin.can("canManagePhoneRouting");
  const locale = await getBoardLocale(admin);
  const t = phoneMenuText[locale];
  const r = phoneMenuReviewText[locale];
  const view = await menuPageView(new Date(), { settings: canEdit, rollback: admin.can("canRollBackPhoneMenu") });
  const v = view.version;
  const canReview = admin.can("canApprovePhoneMenu");

  return (
    <div className="space-y-8">
      <div>
        <Link href="/admin/settings/phone" className="text-sm text-primary hover:underline">{`← ${t.back}`}</Link>
        <h2 className="mt-2 text-xl font-semibold text-neutral-900">{t.title}</h2>
        <p className="mt-1 max-w-3xl text-neutral-600">{t.intro}</p>
        <p className="mt-3 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{t.notLive}
        </p>
      </div>

      {!v && <p className="text-sm text-neutral-600">{t.none}</p>}
      {v && (
        <p className="text-sm text-neutral-700">
          <span className="font-semibold">{fill(t.version, { number: v.number })}</span>{" · "}
          {v.origin === "migration" ? t.fromToday : fill(t.approvedOn, { date: formatShortDate(v.approvedAt, locale) })}
          {v.origin === "rollback" && v.restored !== null && ` ${fill(r.origins.rollback, { number: v.restored })}.`}
          {v.by && ` ${v.by}.`}
        </p>
      )}
      {view.rollback && (
        <section className={`${card} space-y-2`}>
          <h3 className="text-lg font-semibold text-neutral-900">{r.rollbackTitle}</h3>
          <RollbackButton currentId={view.rollback.currentId} toNumber={view.rollback.toNumber} nobody={view.rollback.nobody} locale={locale} />
        </section>
      )}
      {view.damaged && <p role="alert" className="text-sm text-red-700">{t.damaged}</p>}

      {(view.draft || canEdit || canReview) && (
        <section className={card}>
          <p className="text-sm text-neutral-900">{!view.draft ? t.noDraft : view.draft.status === "submitted" ? fill(r.waiting, { number: view.draft.number }) : fill(t.openDraft, { number: view.draft.number })}</p>
          {view.draft?.status === "submitted" && view.draft.submittedBy && <p className="text-sm text-neutral-600">{fill(r.sentBy, { name: view.draft.submittedBy })}</p>}
          {view.draft?.status === "draft" && <p className={`text-sm ${view.draft.tested ? "text-green-800" : "text-amber-800"}`}>{view.draft.tested ? t.draftTested : t.draftUntested}</p>}
          {view.draft?.status === "submitted" && canReview && <Link href="/admin/settings/phone/menu/review" className="mt-2 inline-block text-sm font-medium text-primary hover:underline">{r.reviewLink}</Link>}
          {canEdit && <Link href="/admin/settings/phone/menu/edit" className="mt-2 inline-block text-sm font-medium text-primary hover:underline">{t.edit}</Link>}
        </section>
      )}

      <section className={card}>
        <h3 className="text-lg font-semibold text-neutral-900">{t.opening}</h3>
        <p className="text-sm text-neutral-600">{t.openingNote}</p>
        <Words lines={view.opening} />
      </section>

      {view.sides.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-2">
          {view.sides.map((side) => (
            <section key={side.lang} className="space-y-4">
              <h3 className="text-lg font-semibold text-neutral-900">{t.sides[side.lang]}</h3>
              <ol className="space-y-4">
                {side.options.map((o) => <OptionCard key={o.id} option={o} t={t} />)}
              </ol>
            </section>
          ))}
        </div>
      )}

      {view.history.length > 0 && (
        <section className={card}>
          <h3 className="text-lg font-semibold text-neutral-900">{t.history}</h3>
          <ul className="mt-2 divide-y divide-neutral-100">
            {view.history.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center gap-3 py-2 text-sm text-neutral-700">
                <span className="flex-1">
                  {`${fill(t.version, { number: h.number })} · ${t.status[h.status] ?? h.status} · ${formatShortDate(h.date, locale)}`}
                  {h.by && ` · ${h.by}`}
                  {h.origin === "rollback" && h.restored !== null && ` · ${fill(r.origins.rollback, { number: h.restored })}`}
                  {h.origin === "migration" && ` · ${r.origins.migration}`}
                  {h.reason && <span className="mt-1 block text-neutral-600">{fill(r.reasonShown, { reason: h.reason })}</span>}
                </span>
                {canEdit && !view.draft && <StartDraftButton fromId={h.id} label={t.copy} locale={locale} />}
              </li>
            ))}
          </ul>
        </section>
      )}

      {v?.origin === "migration" && (
        <section className={card}>
          <h3 className="text-lg font-semibold text-neutral-900">{t.differencesTitle}</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-neutral-700">
            {t.differences.map((d) => <li key={d}>{d}</li>)}
          </ul>
        </section>
      )}
    </div>
  );
}
