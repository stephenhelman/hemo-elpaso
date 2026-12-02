"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import type { BoardLang } from "@/lib/board/language";
import { BACKUP } from "@/lib/phone/menu/backups";
import type { BackupChoice, LineEdit } from "@/lib/phone/menu/view";
import { phoneMenuEditText } from "@/translation/phoneMenuEdit";
import { button, fill, input, useMenuRequest } from "../useMenuRequest";

/** The backups of one line and language: who is rung, in turn, when the person on duty doesn't take the call. */
export default function BackupPanel({ line, people, locale }: { line: LineEdit; people: BackupChoice[]; locale: BoardLang }) {
  const all = phoneMenuEditText[locale];
  const t = all.lines.backups;
  const { busy, send } = useMenuRequest(locale);
  const { items, damaged, dutyOwnerId } = line.backups;
  const saved = items.map((i) => i.id);
  const [ids, setIds] = useState<string[]>(saved);
  const [pick, setPick] = useState("");
  const byId = new Map(items.map((i) => [i.id, i]));
  const speaks = (p: BackupChoice) => (line.language === "es" ? p.speaksEs : p.speaksEn);
  const choices = people.filter((p) => speaks(p) && !ids.includes(p.id) && p.id !== dutyOwnerId);
  const nameOf = (id: string) => byId.get(id)?.name ?? people.find((p) => p.id === id)?.name ?? "—";
  const dirty = ids.join("|") !== saved.join("|");
  const title = `${line.label[locale]} · ${all.draft.sides[line.language]}`;

  async function save() {
    if (await send("backups", "PUT", { optionId: line.optionId, language: line.language, backups: ids })) toast.success(all.savedEmailing);
  }

  return (
    <div className="mt-3 border-t border-neutral-100 pt-3">
      <p className="text-sm font-medium text-neutral-900">{t.title} <span className="font-normal text-neutral-500">({fill(t.count, { count: ids.length, max: BACKUP.listed })})</span></p>
      <p className="mt-1 max-w-3xl text-sm text-neutral-600">{t.help}</p>
      {damaged && <p className="text-sm text-amber-800">{t.damaged}</p>}
      {ids.length === 0 && <p className="mt-1 text-sm text-neutral-500">{t.none}</p>}
      <ol className="mt-2 space-y-1">
        {ids.map((id, i) => {
          const item = byId.get(id);
          const person = people.find((p) => p.id === id);
          return (
            <li key={id} className="text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-neutral-500">{i + 1}.</span>
                <span className="font-medium text-neutral-900">{nameOf(id)}</span>
                <span className="text-neutral-500">{item ? (item.masked ? fill(t.ringsOn, { number: item.masked }) : t.noNumber) : person?.masked ? fill(t.ringsOn, { number: person.masked }) : t.noNumber}</span>
                <button type="button" className={button} disabled={busy} aria-label={`${t.remove}: ${nameOf(id)}, ${title}`} onClick={() => setIds(ids.filter((x) => x !== id))}>{t.remove}</button>
              </div>
              {item?.isDuty && <p className="text-amber-800">{t.onDuty}</p>}
              {item && !item.speaks && <p className="text-amber-800">{t.notLanguage}</p>}
              {item?.gaps.map((g) => <p key={g} className="text-amber-800">{t.gaps[g] ?? g}</p>)}
            </li>
          );
        })}
      </ol>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <select aria-label={`${t.add}: ${title}`} className={`${input} min-w-[16rem]`} value={pick} disabled={ids.length >= BACKUP.listed} onChange={(e) => setPick(e.target.value)}>
          <option value="">{t.choose}</option>
          {choices.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <button type="button" className={button} disabled={busy || !pick || ids.length >= BACKUP.listed} onClick={() => { setIds([...ids, pick]); setPick(""); }}>{t.add}</button>
        <button type="button" className={button} disabled={busy || !dirty} onClick={save}>{t.save}</button>
      </div>
    </div>
  );
}
