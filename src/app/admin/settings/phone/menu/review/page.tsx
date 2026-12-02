import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { getAdminWithPermissions } from "@/lib/permissions";
import { getBoardLocale } from "@/lib/board/locale";
import { formatNumericDateTime } from "@/lib/datetime";
import { MENU_LANGS, type MenuOption } from "@/lib/phone/menu/definition";
import { menuLaunched } from "@/lib/phone/menu/launch";
import { mayReview } from "@/lib/phone/menu/rules";
import type { Spoken } from "@/lib/phone/menu/script";
import { menuReviewView, type ReviewLine, type ReviewOption } from "@/lib/phone/menu/view";
import { phoneMenuReviewText } from "@/translation/phoneMenuReview";
import ReviewActions from "./ReviewActions";

export const dynamic = "force-dynamic";

type Text = (typeof phoneMenuReviewText)["en"];

const card = "bg-white rounded-2xl border border-neutral-200 p-5";
const heading = "text-xs font-semibold uppercase tracking-wide text-neutral-500";
const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));

function Words({ lines }: { lines: Spoken[] }) {
  return (
    <div className="mt-1 space-y-1">
      {lines.map((l, i) => <p key={`${i}:${l.lang}`} lang={l.lang} className="text-sm text-neutral-900">{l.text}</p>)}
    </div>
  );
}

/** One side of one option as a list of labelled fields, the same fields for "now" and "would be". */
function fieldsOf(option: MenuOption, lang: "en" | "es", t: Text): { path: string; label: string; value: string }[] {
  const side = option[lang];
  const out = [
    { path: `${lang}.label`, label: t.fields.label, value: side.label },
    { path: `${lang}.menuText`, label: t.fields.menuText, value: side.menuText },
  ];
  if (option.type === "message") out.push({ path: `${lang}.text`, label: t.fields.text, value: (side as { text: string }).text });
  if (option.type === "ring") {
    const screen = (side as { screen: { en: string; es: string } }).screen;
    out.push({ path: `${lang}.screen.en`, label: t.fields.screenEn, value: screen.en }, { path: `${lang}.screen.es`, label: t.fields.screenEs, value: screen.es });
  }
  if (option.type !== "message") out.push({ path: `${lang}.noAnswer`, label: t.fields.noAnswer, value: (side as { noAnswer?: string }).noAnswer ?? "" });
  return out;
}

function Column({ title, option, lang, changed, t }: { title: string; option: MenuOption | null; lang: "en" | "es"; changed: Set<string>; t: Text }) {
  return (
    <div className="min-w-0 flex-1">
      <p className={heading}>{title}</p>
      {!option ? <p className="mt-1 text-sm text-neutral-500">{t.none}</p> : (
        <dl className="mt-1 space-y-2 text-sm">
          {fieldsOf(option, lang, t).map((f) => (
            <div key={f.path} className={changed.has(f.path) ? "rounded-lg bg-amber-50 p-2" : "p-2"}>
              <dt className="text-xs text-neutral-500">{f.label}</dt>
              <dd lang={f.path.includes("screen.es") ? "es" : f.path.includes("screen.en") ? "en" : lang} className="text-neutral-900">
                {f.value || (f.path.endsWith("noAnswer") ? t.standard : t.none)}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

function Who({ lines, t }: { lines: ReviewLine[]; t: Text }) {
  return (
    <div className="mt-3 grid gap-3 border-t border-neutral-100 pt-3 sm:grid-cols-2">
      {lines.map((l) => (
        <div key={l.language} className="text-sm">
          <p className={heading}>{`${t.whoTitle} · ${t.sides[l.language]}`}</p>
          <p className="text-neutral-900">{l.masked ? `${l.owner ?? "—"} ${l.masked}` : t.nobody}</p>
          {l.gaps.map((g) => <p key={g} className="text-red-700">{t.gaps[g]}</p>)}
          {l.available !== null && (
            <p className="text-neutral-500">
              {fill(t.available, { value: l.available ? t.yes : t.no })}
              {" · "}
              {fill(t.personalHours, { hours: l.personalHours ? `${l.personalHours.days.map((d) => t.days[d]).join(", ")} ${l.personalHours.start}–${l.personalHours.end}` : t.anyTime })}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

function OptionBlock({ o, t }: { o: ReviewOption; t: Text }) {
  const changed = new Set(o.fields.map((f) => f.field));
  const kind = (o.after ?? o.before)!.type;
  const name = (o.after ?? o.before)!.en.label || o.id;
  return (
    <li className={card}>
      <div className="flex flex-wrap items-center gap-2">
        {o.to !== null && <span className="rounded-full bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">{fill(t.key, { key: o.to })}</span>}
        <h4 className="flex-1 font-semibold text-neutral-900">{name}</h4>
        <span className="rounded-full bg-neutral-100 px-2 py-1 text-xs font-semibold text-neutral-600">{o.status === "added" ? t.added : o.status === "removed" ? t.removed : o.status === "unchanged" ? t.unchanged : t.changedMark}</span>
        <span className="rounded-full bg-neutral-100 px-2 py-1 text-xs font-semibold text-neutral-600">{t.kinds[kind]}</span>
      </div>
      {o.moved && o.from !== null && o.to !== null && <p className="mt-1 text-sm text-neutral-600">{fill(t.moves, { from: o.from, to: o.to })}</p>}
      {changed.has("type") && <p className="mt-1 text-sm text-amber-800">{`${t.fields.type}: ${o.before ? t.kinds[o.before.type] : t.none} → ${o.after ? t.kinds[o.after.type] : t.none}`}</p>}
      <div className="mt-3 grid gap-6 lg:grid-cols-2">
        {MENU_LANGS.map((lang) => (
          <div key={lang}>
            <p className="text-sm font-semibold text-neutral-900">{t.sides[lang]}</p>
            <div className="mt-1 flex gap-3">
              <Column title={t.now} option={o.before} lang={lang} changed={changed} t={t} />
              <Column title={t.would} option={o.after} lang={lang} changed={changed} t={t} />
            </div>
          </div>
        ))}
      </div>
      {o.lines.length > 0 && <Who lines={o.lines} t={t} />}
    </li>
  );
}

/** The President (before launch also the Vice President): what changes, how it would sound, who would answer, then approve or reject. Nothing here changes the live line. */
export default async function PhoneMenuReviewPage() {
  const admin = await getAdminWithPermissions();
  if (!admin) redirect("/");
  if (!mayReview(admin, !(await menuLaunched()))) redirect("/admin/settings/phone/menu");
  const locale = await getBoardLocale(admin);
  const t = phoneMenuReviewText[locale];
  const view = await menuReviewView({ id: admin.id, isSettingsAdmin: admin.isSettingsAdmin, boardRoles: admin.boardRoles });
  const d = view.draft;

  return (
    <div className="space-y-8">
      <div>
        <Link href="/admin/settings/phone/menu" className="text-sm text-primary hover:underline">{`← ${t.back}`}</Link>
        <h2 className="mt-2 text-xl font-semibold text-neutral-900">{t.title}</h2>
        <p className="mt-3 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{t.notLive}
        </p>
        {view.preLaunch && <p className="mt-2 text-sm text-neutral-600">{t.preLaunchNote}</p>}
        {view.current?.preLaunchVp && <p className="mt-2 text-sm text-neutral-600">{fill(t.currentPreLaunch, { number: view.current.number, mark: t.approvedPreLaunch })}</p>}
      </div>

      {!d && <p className="text-sm text-neutral-700">{t.nothing}</p>}
      {d && !d.definition && <p role="alert" className="text-sm text-red-700">{t.damaged}</p>}

      {d?.definition && (
        <>
          <section className={`${card} space-y-1`}>
            <p className="font-semibold text-neutral-900">{view.current ? fill(t.line, { number: d.number, current: view.current.number }) : fill(t.lineNoCurrent, { number: d.number })}</p>
            <p className="text-sm text-neutral-700">{fill(t.summary, view.summary)}</p>
            {d.submittedBy && d.submittedAt && <p className="text-sm text-neutral-600">{fill(t.submittedBy, { name: d.submittedBy, date: formatNumericDateTime(d.submittedAt, locale) })}</p>}
            {d.createdBy && <p className="text-sm text-neutral-600">{fill(t.createdBy, { name: d.createdBy })}</p>}
            <p className="text-sm text-neutral-600">{d.testedAt ? fill(t.testedBy, { name: d.testedBy ?? "—", date: formatNumericDateTime(d.testedAt, locale) }) : t.notTested}</p>
          </section>

          <section className="space-y-3">
            <h3 className="text-lg font-semibold text-neutral-900">{t.compare}</h3>
            <ol className="space-y-4">{view.options.map((o) => <OptionBlock key={o.id} o={o} t={t} />)}</ol>
          </section>

          <section className="space-y-3">
            <div>
              <h3 className="text-lg font-semibold text-neutral-900">{t.spokenTitle}</h3>
              <p className="text-sm text-neutral-600">{t.spokenHelp}</p>
            </div>
            <div className={card}><Words lines={view.opening} /></div>
            <div className="grid gap-6 lg:grid-cols-2">
              {view.sides.map((side) => (
                <div key={side.lang} className="space-y-3">
                  <h4 className="font-semibold text-neutral-900">{t.sides[side.lang]}</h4>
                  {side.options.map((o) => (
                    <div key={o.id} className={card}>
                      <p className={heading}>{`${fill(t.key, { key: o.key })} · ${t.kinds[o.outcome.type]}`}</p>
                      <Words lines={[o.choice]} />
                      {o.outcome.type === "ring" ? (
                        <>
                          <Words lines={[...o.outcome.answererHears.en, ...o.outcome.answererHears.es]} />
                          <p className={`${heading} mt-3`}>{t.fields.noAnswer}</p>
                          <Words lines={o.outcome.unanswered} />
                        </>
                      ) : <Words lines={o.outcome.says} />}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </section>

          {view.blocked > 0 && <p role="alert" className="text-sm font-medium text-red-700">{fill(t.blocked, { count: view.blocked })}</p>}
          {view.decide !== "ok" ? (
            <p role="alert" className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-sm text-neutral-800">{t.cannot[view.decide] ?? t.cannot.not_president}</p>
          ) : view.current ? (
            <ReviewActions versionId={d.id} number={d.number} revision={d.revision} currentId={view.current.id} locale={locale} blocked={view.blocked > 0} />
          ) : null}
        </>
      )}
    </div>
  );
}
