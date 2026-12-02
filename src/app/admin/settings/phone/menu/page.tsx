import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { getAdminWithPermissions } from "@/lib/permissions";
import { getBoardLocale } from "@/lib/board/locale";
import { formatShortDate } from "@/lib/datetime";
import { menuLaunched } from "@/lib/phone/menu/launch";
import { mayReview } from "@/lib/phone/menu/rules";
import { menuPageView, type LineView, type MenuPageView } from "@/lib/phone/menu/view";
import type { Spoken } from "@/lib/phone/menu/script";
import { phoneMenuText } from "@/translation/phoneMenu";
import { phoneMenuReviewText } from "@/translation/phoneMenuReview";
import { phoneMenuV2Text, phonePreflightText } from "@/translation/phoneMenuV2";
import { menuV2View, type MenuV2View } from "@/lib/phone/menu-v2";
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

/** "Would it ring right now?" for every ring line and language of the current menu. Warns; never blocks the switch. */
function Preflight({ v2, locale }: { v2: MenuV2View; locale: "en" | "es" }) {
  const t = phonePreflightText[locale];
  const s = phoneMenuV2Text[locale];
  const p = v2.preflight;
  return (
    <section id="preflight" className={card}>
      <h3 className="text-lg font-semibold text-neutral-900">{t.title}</h3>
      <p className="mt-1 text-sm text-neutral-600">{t.intro}</p>
      {!p || p.lines.length === 0 ? (
        <p className="mt-3 text-sm text-neutral-700">{p ? t.none : s.noVersion}</p>
      ) : (
        <ul className="mt-3 divide-y divide-neutral-100">
          {p.lines.map((l) => (
            <li key={`${l.optionId}:${l.language}`} className="py-2 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex-1 font-medium text-neutral-900">{fill(t.line, { label: l.label[l.language], language: t.languages[l.language] })}</span>
                <span className={`rounded-full px-2 py-1 text-xs font-semibold ${l.would ? "bg-green-100 text-green-900" : l.structural ? "bg-amber-100 text-amber-900" : "bg-neutral-100 text-neutral-700"}`}>{l.would ? t.yes : t.no}</span>
              </div>
              {l.why && <p className={l.structural ? "text-amber-800" : "text-neutral-600"}>{t.whys[l.why] ?? l.why} {l.structural ? t.fix : t.timing}</p>}
              {l.backupsDamaged && <p className="text-amber-800">{t.backupsDamaged}</p>}
              {l.backups.length > 0 && (
                <div className="mt-1">
                  <p className={heading}>{t.backups}</p>
                  <ul className="mt-1 space-y-0.5">
                    {l.backups.map((b) => (
                      <li key={b.name + (b.why ?? "")} className="flex flex-wrap items-center gap-2 text-neutral-700">
                        <span className="font-medium text-neutral-900">{b.name}</span>
                        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${b.would ? "bg-green-100 text-green-900" : b.structural ? "bg-amber-100 text-amber-900" : "bg-neutral-100 text-neutral-700"}`}>{b.would ? t.yes : t.no}</span>
                        {b.why && <span className={b.structural ? "text-amber-800" : "text-neutral-600"}>{t.whys[b.why] ?? b.why}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {v2.limits && (
        <div className="mt-4 border-t border-neutral-100 pt-3 text-sm text-neutral-700">
          <p className={heading}>{t.limitsTitle}</p>
          <p className="mt-1">{fill(t.limitsCounts, { calls: v2.limits.calls, legs: v2.limits.legs, max: v2.limits.legLimit })}</p>
          <p>{fill(t.limitsCallers, { count: v2.limits.callersAtLimit })}{v2.limits.hiddenAtLimit ? ` ${t.limitsHidden}` : ""}</p>
          <p className="text-neutral-500">{t.limitsNote}</p>
        </div>
      )}
    </section>
  );
}

/**
 * The current menu version, who would answer it, the open draft and the history. Changes are on ./edit (the settings
 * admin account). The live phone line plays the newest approved version while the New phone menu switch is on.
 */
export default async function PhoneMenuPage() {
  const admin = await getAdminWithPermissions();
  if (!admin) redirect("/");
  if (!admin.can("canManagePhoneRouting") && !admin.can("canSwapPhoneDuty")) redirect("/admin/dashboard");
  const canEdit = admin.can("canManagePhoneRouting");
  const locale = await getBoardLocale(admin);
  const t = phoneMenuText[locale];
  const r = phoneMenuReviewText[locale];
  const [view, v2, launched] = await Promise.all([menuPageView(new Date(), { settings: canEdit, rollback: admin.can("canRollBackPhoneMenu") }), menuV2View(), menuLaunched()]);
  const live = v2.state === "on" && !!v2.version;
  const v = view.version;
  const canReview = mayReview(admin, !launched);

  return (
    <div className="space-y-8">
      <div>
        <Link href="/admin/settings/phone" className="text-sm text-primary hover:underline">{`← ${t.back}`}</Link>
        <h2 className="mt-2 text-xl font-semibold text-neutral-900">{t.title}</h2>
        <p className="mt-1 max-w-3xl text-neutral-600">{t.intro}</p>
        {live ? (
          <p className="mt-3 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-900">{t.live}</p>
        ) : (
          <p className="mt-3 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{t.notLive}
          </p>
        )}
        <p className="mt-2 max-w-3xl text-sm text-neutral-600">{t.pinned}</p>
        {!launched && <p className="mt-2 max-w-3xl text-sm text-neutral-600">{r.preLaunchNote}</p>}
      </div>

      {!v && <p className="text-sm text-neutral-600">{t.none}</p>}
      {v && (
        <p className="text-sm text-neutral-700">
          <span className="font-semibold">{fill(t.version, { number: v.number })}</span>{" · "}
          {v.origin === "migration" ? t.fromToday : fill(t.approvedOn, { date: formatShortDate(v.approvedAt, locale) })}
          {v.origin === "rollback" && v.restored !== null && ` ${fill(r.origins.rollback, { number: v.restored })}.`}
          {v.by && ` ${v.by}.`}
          {v.preLaunchVp && ` ${r.approvedPreLaunch}.`}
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

      <Preflight v2={v2} locale={locale} />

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
                  {h.preLaunchVp && ` · ${r.approvedPreLaunch}`}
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
