"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { DIAGNOSIS_VALUES, diagnosisLabels } from "@/lib/patients/diagnoses";
import { ageGroupLabels, relationshipLabels, type AgeGroup, type Relationship } from "@/lib/households/constants";
import { pendingText } from "@/translation/doorStaff";

type Member = { id: string; name: string; relationship: string; ageGroup: string; mayAnswer: boolean; diagnoses: string[] };
type Family = { id: string; name: string; diagnoses: string[]; members: Member[] };

export default function FinishForm({ family, locale, back }: { family: Family; locale: "en" | "es"; back: string }) {
  const t = pendingText[locale];
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [own, setOwn] = useState(family.diagnoses);
  const [members, setMembers] = useState<Record<string, string[]>>(Object.fromEntries(family.members.filter((m) => m.mayAnswer).map((m) => [m.id, m.diagnoses])));

  const boxes = (value: string[], set: (v: string[]) => void) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      {DIAGNOSIS_VALUES.map((d) => (
        <label key={d} className="flex items-center gap-3 min-h-11 text-base text-neutral-800 px-3 rounded-lg border border-neutral-200 bg-white">
          <input type="checkbox" className="h-5 w-5" checked={value.includes(d)} onChange={() => set(value.includes(d) ? value.filter((x) => x !== d) : [...value, d])} />
          {diagnosisLabels[d][locale]}
        </label>
      ))}
    </div>
  );

  const save = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/door-pending/${family.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ diagnoses: own, members }) });
      if (res.ok) { toast.success(t.saved); router.push(back); router.refresh(); return; }
      toast.error(t.failed);
    } catch {
      toast.error(t.failed);
    }
    setBusy(false);
  };

  return (
    <div className="space-y-4">
      <fieldset className="space-y-2 rounded-xl border border-neutral-200 bg-white p-4">
        <legend className="font-semibold text-neutral-900 px-1">{family.name} · {t.primary}</legend>
        {boxes(own, setOwn)}
      </fieldset>
      {family.members.map((m) => (
        <fieldset key={m.id} className="space-y-2 rounded-xl border border-neutral-200 bg-white p-4">
          <legend className="font-semibold text-neutral-900 px-1">
            {m.name} · {relationshipLabels[m.relationship as Relationship]?.[locale] ?? m.relationship} · {ageGroupLabels[m.ageGroup as AgeGroup]?.[locale] ?? m.ageGroup}
          </legend>
          <p className="text-sm text-neutral-500">{m.ageGroup === "18_plus" ? t.adult : t.child}</p>
          {m.mayAnswer
            ? boxes(members[m.id] ?? [], (v) => setMembers((s) => ({ ...s, [m.id]: v })))
            : <p className="text-sm text-amber-800">{t.absent}</p>}
        </fieldset>
      ))}
      <p className="text-sm text-neutral-600">{t.none}</p>
      <button type="button" disabled={busy} onClick={() => void save()} className="w-full px-5 py-3 rounded-full bg-primary text-white font-semibold disabled:opacity-50">{t.save}</button>
    </div>
  );
}
