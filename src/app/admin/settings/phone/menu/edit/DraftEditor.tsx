"use client";

import { useEffect, useId, useState } from "react";
import toast from "react-hot-toast";
import type { BoardLang } from "@/lib/board/language";
import { LIMITS, MAX_OPTIONS, MENU_LANGS, checkMenu, type Issue, type MenuDefinition, type MenuLang, type MenuOption, type OptionType } from "@/lib/phone/menu/definition";
import { moveOption, newOption, newOptionId, withType } from "@/lib/phone/menu/editing";
import { warningsFor } from "@/lib/phone/menu/warnings";
import { phoneMenuText } from "@/translation/phoneMenu";
import { phoneMenuEditText } from "@/translation/phoneMenuEdit";
import { button, card, fill, input, primaryButton, useMenuRequest } from "../useMenuRequest";
import Preview from "./Preview";

const TYPES: OptionType[] = ["ring", "message", "voicemail"];
type Text = (typeof phoneMenuEditText)["en"];
type Side = { label: string; menuText: string; text?: string; screen?: { en: string; es: string }; noAnswer?: string };

function Field({ title, help, note, value, max, spoken, long, lang, issues, t, onChange }: {
  title: string; help?: string; note?: string; value: string; max: number; spoken?: boolean; long?: boolean; lang?: MenuLang; issues: Issue[]; t: Text; onChange: (v: string) => void;
}) {
  const id = useId();
  const warnings = spoken ? warningsFor(value) : [];
  const shared = { id, lang, value, maxLength: max, className: `${input} mt-1 block w-full`, "aria-describedby": `${id}-notes` };
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-neutral-800">{title}</label>
      {note && <p className="mt-1 rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs font-medium text-amber-900">{note}</p>}
      {long
        ? <textarea {...shared} rows={4} onChange={(e) => onChange(e.target.value)} />
        : <input {...shared} type="text" autoComplete="off" onChange={(e) => onChange(e.target.value)} />}
      <div id={`${id}-notes`} className="mt-1 space-y-0.5 text-xs">
        <p className="flex justify-between gap-2 text-neutral-500"><span>{help}</span><span>{fill(t.draft.count, { used: value.length, max })}</span></p>
        {issues.map((i) => <p key={i.code} className={i.code === "required" ? "text-amber-800" : "text-red-700"}>{t.issues[i.code]}</p>)}
        {warnings.map((w) => <p key={w} className="text-amber-800">{t.warnings[w]}</p>)}
      </div>
    </div>
  );
}

export interface DraftProps {
  draft: { id: string; number: number; revision: number; definition: MenuDefinition; testedAt: string | null };
  /** Formatted for the reader; null when this revision hasn't been tested. */
  testedOn: string | null;
  testNumber: { verified: boolean; mine: boolean } | null;
  capturedCounts: boolean;
  locale: BoardLang;
  /** The test number panel, shown above the test call. */
  children: React.ReactNode;
}

/** The draft builder and the test call. Remounted (by its key) when a save makes a new revision. */
export default function DraftEditor({ draft, testedOn, testNumber, capturedCounts, locale, children }: DraftProps) {
  const t = phoneMenuEditText[locale], words = phoneMenuText[locale];
  const { busy, send, router } = useMenuRequest(locale);
  const [menu, setMenu] = useState(draft.definition);
  const [adding, setAdding] = useState<OptionType>("ring");
  const [called, setCalled] = useState<string | null>(null);
  /** The ring lines that stopped a submit: option, side and the words for what is missing. */
  const [stuck, setStuck] = useState<string[]>([]);

  const dirty = JSON.stringify(menu) !== JSON.stringify(draft.definition);
  const asDraft = checkMenu(menu, "draft"), complete = checkMenu(menu, "complete");
  const issuesAt = (path: string) => (complete.ok ? [] : complete.issues.filter((i) => i.path === path));
  // problems that belong to a whole option or menu, not to one field
  const loose = (prefix: string) => (complete.ok ? [] : complete.issues.filter((i) => i.path === prefix || i.path === `${prefix}.id`));

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const setOption = (index: number, option: MenuOption) => setMenu((m) => ({ ...m, options: m.options.map((o, i) => (i === index ? option : o)) }));
  const setSide = (index: number, lang: MenuLang, change: Partial<Side>) =>
    setOption(index, { ...menu.options[index], [lang]: { ...menu.options[index][lang], ...change } } as MenuOption);

  const blockedBecause = dirty ? t.test.saveFirst : !complete.ok ? t.test.incomplete : !testNumber ? t.test.needNumber
    : !testNumber.mine ? t.errors.test_number_not_yours : !testNumber.verified && !capturedCounts ? t.test.needVerified : null;

  async function save() {
    if (await send("draft", "PUT", { versionId: draft.id, revision: draft.revision, definition: menu })) toast.success(t.saved);
  }
  async function discard() {
    if (window.confirm(t.draft.confirmDiscard)) await send("draft", "DELETE", { versionId: draft.id });
  }
  async function submit() {
    setStuck([]);
    const failed = (data: Record<string, unknown>) => {
      const list = (Array.isArray(data.targets) ? data.targets : []) as { label: { en: string; es: string }; language: MenuLang; gaps: string[] }[];
      setStuck(list.map((x) => fill(t.approval.target, { name: x.label[locale] || x.label.en, side: t.draft.sides[x.language], problems: x.gaps.map((g) => t.lines.gaps[g as keyof typeof t.lines.gaps]).join(" ") })));
    };
    if (await send("submit", "POST", { versionId: draft.id, revision: draft.revision }, {}, failed)) toast.success(t.approval.sent);
  }
  async function test() {
    setCalled(null);
    const r = await send<{ captured: boolean; counted: boolean }>("test", "POST", { versionId: draft.id, revision: draft.revision });
    if (r) setCalled(r.captured ? (r.counted ? t.test.capturedCounted : t.test.capturedNotCounted) : t.test.calling);
  }

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <h3 className="text-lg font-semibold text-neutral-900">{fill(t.draft.title, { number: draft.number })}</h3>
        {loose("options").map((i) => <p key={i.code} className="text-sm text-amber-800">{t.issues[i.code]}</p>)}

        <ol className="space-y-4">
          {menu.options.map((option, i) => (
            <li key={option.id} className={card}>
              <div className="flex flex-wrap items-end gap-3">
                <h4 className="flex-1 font-semibold text-neutral-900">{fill(t.draft.key, { key: i + 1 })}</h4>
                <label className="text-sm text-neutral-700">{t.draft.type}
                  <select className={`${input} ml-2`} value={option.type} onChange={(e) => setOption(i, withType(option, e.target.value as OptionType))}>
                    {TYPES.map((type) => <option key={type} value={type}>{words.types[type]}</option>)}
                  </select>
                </label>
                <button type="button" className={button} disabled={i === 0} onClick={() => setMenu((m) => moveOption(m, i, -1))}>{t.draft.moveUp}</button>
                <button type="button" className={button} disabled={i === menu.options.length - 1} onClick={() => setMenu((m) => moveOption(m, i, 1))}>{t.draft.moveDown}</button>
                <button type="button" className="text-sm text-red-700 hover:underline"
                  onClick={() => { if (window.confirm(t.draft.confirmRemove)) setMenu((m) => ({ ...m, options: m.options.filter((o) => o.id !== option.id) })); }}>
                  {t.draft.remove}
                </button>
              </div>
              {loose(`options.${i}`).map((x) => <p key={x.code} className="mt-2 text-sm text-red-700">{t.issues[x.code]}</p>)}
              <div className="mt-4 grid gap-6 lg:grid-cols-2">
                {MENU_LANGS.map((lang) => {
                  const side = option[lang] as Side, at = `options.${i}.${lang}`;
                  return (
                    <fieldset key={lang} className="space-y-3">
                      <legend className="mb-2 text-sm font-semibold uppercase tracking-wide text-neutral-500">{t.draft.sides[lang]}</legend>
                      <Field t={t} lang={lang} title={t.draft.label} help={t.draft.labelHelp} value={side.label} max={LIMITS.label} issues={issuesAt(`${at}.label`)} onChange={(label) => setSide(i, lang, { label })} />
                      <Field t={t} lang={lang} spoken title={t.draft.menuText} help={fill(t.draft.menuHelp, { key: i + 1 })} value={side.menuText} max={LIMITS.menuText} issues={issuesAt(`${at}.menuText`)} onChange={(menuText) => setSide(i, lang, { menuText })} />
                      {option.type === "ring" && MENU_LANGS.map((answerer) => (
                        <Field key={answerer} t={t} lang={answerer} spoken title={answerer === "es" ? t.draft.screenEs : t.draft.screenEn} help={t.draft.screenHelp} value={side.screen![answerer]} max={LIMITS.screen}
                          issues={issuesAt(`${at}.screen.${answerer}`)} onChange={(v) => setSide(i, lang, { screen: { ...side.screen!, [answerer]: v } })} />
                      ))}
                      {option.type !== "message" && (
                        <Field t={t} lang={lang} spoken long title={t.draft.noAnswer} help={t.draft.noAnswerHelp} note={t.draft.messagePublic} value={side.noAnswer ?? ""} max={LIMITS.noAnswer}
                          issues={issuesAt(`${at}.noAnswer`)} onChange={(v) => setSide(i, lang, { noAnswer: v || undefined })} />
                      )}
                      {option.type === "message" && (
                        <Field t={t} lang={lang} spoken long title={t.draft.message} note={t.draft.messagePublic} value={side.text!} max={LIMITS.message} issues={issuesAt(`${at}.text`)} onChange={(text) => setSide(i, lang, { text })} />
                      )}
                    </fieldset>
                  );
                })}
              </div>
            </li>
          ))}
        </ol>

        {menu.options.length < MAX_OPTIONS ? (
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-sm text-neutral-700">{t.draft.newType}
              <select className={`${input} ml-2`} value={adding} onChange={(e) => setAdding(e.target.value as OptionType)}>
                {TYPES.map((type) => <option key={type} value={type}>{words.types[type]}</option>)}
              </select>
            </label>
            <button type="button" className={button} onClick={() => setMenu((m) => ({ ...m, options: [...m.options, newOption(adding, newOptionId())] }))}>{t.draft.add}</button>
          </div>
        ) : <p className="text-sm text-neutral-600">{fill(t.draft.full, { max: MAX_OPTIONS })}</p>}

        <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t border-neutral-200 bg-white py-3">
          <button type="button" className={primaryButton} disabled={busy || !dirty || !asDraft.ok} onClick={save}>{t.draft.save}</button>
          <button type="button" className="text-sm text-red-700 hover:underline disabled:opacity-40" disabled={busy} onClick={discard}>{t.draft.discard}</button>
          {dirty && <span role="status" className="text-sm text-amber-800">{t.draft.unsaved}</span>}
          {dirty && !asDraft.ok && <span className="text-sm text-red-700">{t.errors.invalid}</span>}
        </div>
      </section>

      {/* the cleaned text, as it would be saved and played */}
      <Preview menu={asDraft.ok ? asDraft.menu : menu} locale={locale} />

      {children}

      <section className={`${card} space-y-3`}>
        <h3 className="text-lg font-semibold text-neutral-900">{t.test.title}</h3>
        <p className="text-sm text-neutral-600">{t.test.intro}</p>
        <p className={`text-sm font-medium ${testedOn ? "text-green-800" : "text-amber-800"}`}>{testedOn ? fill(t.test.testedOn, { date: testedOn }) : t.test.untested}</p>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={primaryButton} disabled={busy || !!blockedBecause} onClick={test}>{t.test.button}</button>
          <button type="button" className={button} disabled={busy} onClick={() => router.refresh()}>{t.test.refresh}</button>
          {blockedBecause && <span className="text-sm text-neutral-600">{blockedBecause}</span>}
        </div>
        {called && <p role="status" className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">{called}</p>}
      </section>

      <section className={`${card} space-y-3`}>
        <h3 className="text-lg font-semibold text-neutral-900">{t.approval.title}</h3>
        <p className="text-sm text-neutral-600">{t.approval.help}</p>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={primaryButton} disabled={busy || dirty || !complete.ok || !testedOn} onClick={submit}>{t.approval.submit}</button>
          {dirty ? <span className="text-sm text-neutral-600">{t.test.saveFirst}</span>
            : !complete.ok ? <span className="text-sm text-neutral-600">{t.test.incomplete}</span>
              : !testedOn && <span className="text-sm text-neutral-600">{t.approval.needTest}</span>}
        </div>
        {stuck.length > 0 && (
          <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <p className="font-medium">{t.approval.targetsTitle}</p>
            <ul className="mt-1 list-disc space-y-1 pl-5">{stuck.map((line) => <li key={line}>{line}</li>)}</ul>
          </div>
        )}
      </section>
    </div>
  );
}
