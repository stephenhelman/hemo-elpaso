"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import type { BoardLang } from "@/lib/board/language";
import type { BackupChoice, DutyChoice, LineEdit } from "@/lib/phone/menu/view";
import { phoneMenuEditText } from "@/translation/phoneMenuEdit";
import { button, card, input, useMenuRequest } from "../useMenuRequest";
import BackupPanel from "./BackupPanel";

type Text = (typeof phoneMenuEditText)["en"]["lines"];

const dutyValue = (l: LineEdit) => {
  const { dutySource, numberId } = l.settings;
  return dutySource === "menu" ? numberId ?? "nobody" : dutySource === "damaged" ? "" : "inherit";
};
const hoursMode = (l: LineEdit) => {
  const { hoursSource, hours } = l.settings;
  return hoursSource === "menu" ? (hours ? "custom" : "any") : hoursSource === "damaged" ? "" : "inherit";
};

function LineRow({ line, numbers, people, locale }: { line: LineEdit; numbers: DutyChoice[]; people: BackupChoice[]; locale: BoardLang }) {
  const all = phoneMenuEditText[locale];
  const t: Text = all.lines;
  const { busy, send } = useMenuRequest(locale);
  const s = line.settings;
  const [duty, setDuty] = useState(dutyValue(line));
  const [mode, setMode] = useState(hoursMode(line));
  const [days, setDays] = useState<number[]>(s.hours?.days ?? [1, 2, 3, 4, 5]);
  const [start, setStart] = useState(s.hours?.start ?? "09:00");
  const [end, setEnd] = useState(s.hours?.end ?? "17:00");

  const tags = (n: DutyChoice) => [n.speaksEn && t.speaks.en, n.speaksEs && t.speaks.es].filter(Boolean).join(", ") || t.noLanguage;
  const name = (n: DutyChoice) => `${n.owner ?? "—"} ${n.masked} · ${tags(n)}`;
  const current = numbers.find((n) => n.id === s.numberId);
  const hoursText = !s.hoursReadable ? t.gaps.hours_unreadable : s.hours ? `${s.hours.days.map((d) => t.days[d]).join(", ")} · ${s.hours.start}–${s.hours.end}` : t.anyTime;
  const inheritLabel = line.inheritable ? t.follow : t.notSet;
  const title = `${line.label[locale]} · ${all.draft.sides[line.language]}`;

  async function save(path: "duty" | "hours", value: unknown) {
    if (await send(path, "PUT", { optionId: line.optionId, language: line.language, [path]: value })) toast.success(all.savedEmailing);
  }

  return (
    <div className="border-t border-neutral-100 pt-3 first:border-t-0 first:pt-0">
      <p className="font-medium text-neutral-900">{all.draft.sides[line.language]}</p>
      <p className="mt-1 text-sm text-neutral-700">
        {`${t.now}: ${current ? `${current.owner ?? "—"} ${current.masked}` : t.nobody} (${t.sources[s.dutySource]}) · ${hoursText} (${t.sources[s.hoursSource]})`}
      </p>
      {line.gaps.map((g) => <p key={g} className="text-sm text-amber-800">{t.gaps[g]}</p>)}

      <div className="mt-2 flex flex-wrap items-center gap-3">
        <select aria-label={`${t.who}: ${title}`} className={`${input} min-w-[18rem]`} value={duty} onChange={(e) => setDuty(e.target.value)}>
          {duty === "" && <option value="" disabled>{t.sources.damaged}</option>}
          <option value="inherit">{inheritLabel}</option>
          <option value="nobody">{t.nobody}</option>
          {numbers.map((n) => <option key={n.id} value={n.id}>{name(n)}</option>)}
        </select>
        <button type="button" className={button} disabled={busy || !duty || duty === dutyValue(line)} onClick={() => save("duty", duty === "nobody" ? null : duty)}>{t.saveWho}</button>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-neutral-700">
        <select aria-label={`${t.hours}: ${title}`} className={input} value={mode} onChange={(e) => setMode(e.target.value)}>
          {mode === "" && <option value="" disabled>{t.sources.damaged}</option>}
          <option value="inherit">{inheritLabel}</option>
          <option value="any">{t.anyTime}</option>
          <option value="custom">{t.custom}</option>
        </select>
        {mode === "custom" && (
          <>
            <fieldset className="flex flex-wrap gap-2">
              <legend className="sr-only">{t.hours}</legend>
              {t.days.map((d, i) => (
                <label key={d} className="flex items-center gap-1">
                  <input type="checkbox" checked={days.includes(i)} onChange={() => setDays((v) => (v.includes(i) ? v.filter((x) => x !== i) : [...v, i].sort()))} />{d}
                </label>
              ))}
            </fieldset>
            <label className="flex items-center gap-2">{t.from}<input type="time" className={input} value={start} onChange={(e) => setStart(e.target.value)} /></label>
            <label className="flex items-center gap-2">{t.to}<input type="time" className={input} value={end} onChange={(e) => setEnd(e.target.value)} /></label>
          </>
        )}
        <button type="button" className={button} disabled={busy || !mode}
          onClick={() => save("hours", mode === "inherit" ? "inherit" : mode === "any" ? null : { days, start, end })}>
          {t.saveHours}
        </button>
      </div>

      <BackupPanel key={`${line.language}:${line.backups.items.map((i) => i.id).join("|")}`} line={line} people={people} locale={locale} />
    </div>
  );
}

export default function LineSettingsPanel({ lines, numbers, people, locale }: { lines: LineEdit[]; numbers: DutyChoice[]; people: BackupChoice[]; locale: BoardLang }) {
  const t: Text = phoneMenuEditText[locale].lines;
  const ids = Array.from(new Set(lines.map((l) => l.optionId)));
  return (
    <section className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-neutral-900">{t.title}</h3>
        <p className="max-w-3xl text-sm text-neutral-600">{t.intro}</p>
        <p className="text-sm text-neutral-600">{t.saveToAdd}</p>
      </div>
      {ids.length === 0 && <p className="text-sm text-neutral-500">{t.none}</p>}
      {ids.map((id) => {
        const mine = lines.filter((l) => l.optionId === id);
        return (
          <div key={id} className={`${card} space-y-3`}>
            <h4 className="font-semibold text-neutral-900">
              {mine[0].label[locale]}
              {!mine[0].inCurrent && <span className="ml-2 rounded-full bg-neutral-100 px-2 py-1 text-xs font-semibold text-neutral-600">{t.onlyDraft}</span>}
            </h4>
            {/* the key resets a row's choices when its saved setting changes */}
            {mine.map((l) => <LineRow key={`${l.language}:${JSON.stringify(l.settings)}`} line={l} numbers={numbers} people={people} locale={locale} />)}
          </div>
        );
      })}
    </section>
  );
}
