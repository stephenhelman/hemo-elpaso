"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Loader2 } from "lucide-react";
import { flyerText } from "@/lib/flyers/text";
import AddressFields from "@/components/form/AddressFields";
import type { AddressDraft } from "@/lib/address/draft";
import { adminPatientsTranslation } from "@/translation/adminPatients";
import { DIAGNOSIS_VALUES, diagnosisLabels } from "@/lib/patients/diagnoses";
import HouseholdSection, {
  householdComplete,
  membersPayload,
  type MemberDraft,
} from "@/components/household/HouseholdSection";
import { householdTranslation } from "@/translation/household";
import RichText from "@/components/legal/RichText";
import { consentText } from "@/content/consent";
import { emailInputText } from "@/translation/emailInput";
import type { Lang } from "@/types";

export interface PatientFormValues {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: AddressDraft;
  /** Editing: the address on file is a one-line legacy entry (shown empty with a note; not auto-parsed). */
  addressUnstructured?: boolean;
  language: "en" | "es";
  /** "" = automatic (create only): email if any, else mail if the address is complete, else none. */
  flyerDelivery?: "" | "email" | "mail" | "none";
  familySize: number;
  diagnoses: string[]; // the PRIMARY's own
  members?: MemberDraft[]; // create mode only; edit mode manages members on the detail page
  consentData: boolean;
  consentMedia: boolean;
  attestation?: boolean;
}

const input =
  "w-full px-3 py-2.5 border border-neutral-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary";

export default function PatientForm({
  mode,
  patientId,
  initial,
  canViewPHI,
  locale,
  returnEventId,
  addressAutocomplete = false,
}: {
  returnEventId?: string;
  addressAutocomplete?: boolean;
  mode: "create" | "edit";
  patientId?: string;
  initial: PatientFormValues;
  canViewPHI: boolean;
  locale: Lang;
}) {
  const t = adminPatientsTranslation[locale];
  const h = householdTranslation[locale];
  const router = useRouter();
  const [v, setV] = useState<Required<PatientFormValues>>({ members: [], attestation: false, addressUnstructured: false, flyerDelivery: "", ...initial });
  const [saving, setSaving] = useState(false);
  const [badField, setBadField] = useState<string | null>(null);
  const set = <K extends keyof Required<PatientFormValues>>(k: K, val: Required<PatientFormValues>[K]) =>
    setV((cur) => ({ ...cur, [k]: val }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!v.email.trim() && !v.phone.trim()) return toast.error(t.contactError);
    if (mode === "create" && !householdComplete(v.members)) return toast.error(t.errMembers);
    if (mode === "create" && !v.attestation) return toast.error(t.errAttestation);
    setSaving(true); setBadField(null);
    try {
      const res = await fetch(
        mode === "create" ? "/api/admin/patients" : `/api/admin/patients/${patientId}`,
        {
          method: mode === "create" ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            firstName: v.firstName,
            lastName: v.lastName,
            email: v.email,
            phone: v.phone,
            address: v.address,
            language: v.language,
            ...(v.flyerDelivery ? { flyerDelivery: v.flyerDelivery } : {}),
            ...(mode === "create"
              ? {
                  familySize: v.members.length + 1,
                  members: membersPayload(v.members, canViewPHI),
                  attestation: v.attestation,
                }
              : {}),
            diagnoses: v.diagnoses,
            // Consents are only sent when creating. After that they change in the consent panel (reason required).
            ...(mode === "create" ? { consentDataAndContact: v.consentData, consentMedia: v.consentMedia } : {}),
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.field && !["contact", "members", "familySize", "attestation"].includes(data.field)) setBadField(data.field);
        toast.error(
          data.error === "role_address"
            ? t.roleAddressError
            : data.field === "emailHidden"
            ? emailInputText[locale].hidden
            : data.field === "contact"
            ? t.contactError
            : data.field === "members" || data.field === "familySize"
              ? t.errMembers
              : data.field === "attestation"
                ? t.errAttestation
                : `${t.genericError}${data.field ? ` (${data.field})` : ""}`,
        );
        return;
      }
      toast.success(mode === "create" ? t.created : t.saved);
      if (mode === "create")
        router.push(
          returnEventId
            ? `/admin/events/${returnEventId}/attendees?addPatient=${data.id}`
            : `/admin/patients/${data.id}`,
        );
      else router.refresh();
    } catch {
      toast.error(t.genericError);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-1.5">{t.firstName} *</label>
          <input className={input} required value={v.firstName} onChange={(e) => set("firstName", e.target.value)} />
        </div>
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-1.5">{t.lastName} *</label>
          <input className={input} required value={v.lastName} onChange={(e) => set("lastName", e.target.value)} />
        </div>
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-1.5">{t.email}</label>
          <input type="email" className={input} value={v.email} onChange={(e) => set("email", e.target.value)} />
        </div>
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-1.5">{t.phone}</label>
          <input type="tel" className={input} value={v.phone} onChange={(e) => set("phone", e.target.value)} />
        </div>
      </div>
      <div>
        <p className="block text-sm font-medium text-neutral-700 mb-1.5">{t.address}</p>
        <AddressFields value={v.address} onChange={(a) => set("address", a)} locale={locale} autocomplete={addressAutocomplete} invalidField={badField} unstructuredNote={!!v.addressUnstructured} inputClassName={input} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-1.5">{t.language}</label>
          <select className={input} value={v.language} onChange={(e) => set("language", e.target.value === "es" ? "es" : "en")}>
            <option value="en">English</option>
            <option value="es">Español</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-1.5">{flyerText[locale].question}</label>
          <select className={input} value={v.flyerDelivery} onChange={(e) => set("flyerDelivery", e.target.value as typeof v.flyerDelivery)}>
            {mode === "create" && <option value="">{locale === "es" ? "Automático" : "Automatic"}</option>}
            <option value="email">{flyerText[locale].email}</option>
            <option value="mail">{flyerText[locale].mail}</option>
            <option value="none">{flyerText[locale].none}</option>
          </select>
        </div>
      </div>
      {mode === "create" ? (
        <HouseholdSection
          locale={locale}
          members={v.members}
          onChange={(m) => set("members", m)}
          showDiagnoses={canViewPHI}
        />
      ) : (
        <p className="text-sm text-neutral-600">
          {t.familySize}: <strong>{v.familySize}</strong>
        </p>
      )}

      {canViewPHI && (
        <fieldset>
          <legend className="text-sm font-medium text-neutral-700">{t.primaryDxTitle}</legend>
          <p className="text-xs text-neutral-500 mb-2">{t.diagnosesNote}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {DIAGNOSIS_VALUES.map((d) => (
              <label key={d} className="flex items-center gap-2 text-sm text-neutral-700 p-2 rounded-lg border border-neutral-200">
                <input type="checkbox" checked={v.diagnoses.includes(d)}
                  onChange={() => set("diagnoses", v.diagnoses.includes(d) ? v.diagnoses.filter((x) => x !== d) : [...v.diagnoses, d])} />
                {diagnosisLabels[d][locale]}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <fieldset className="space-y-2">
        {mode === "create" && (
          <label className="flex items-start gap-2 text-sm text-neutral-700">
            <input type="checkbox" className="mt-1" checked={v.attestation} onChange={(e) => set("attestation", e.target.checked)} />
            <span><RichText text={consentText.age_guardian_attestation[locale]} locale={locale} newTab /></span>
          </label>
        )}
        {mode === "create" && (
          <>
            <label className="flex items-start gap-2 text-sm text-neutral-700">
              <input type="checkbox" className="mt-1" checked={v.consentData} onChange={(e) => set("consentData", e.target.checked)} />
              {t.consentData}
            </label>
            <label className="flex items-start gap-2 text-sm text-neutral-700">
              <input type="checkbox" className="mt-1" checked={v.consentMedia} onChange={(e) => set("consentMedia", e.target.checked)} />
              {t.consentMedia}
            </label>
          </>
        )}
      </fieldset>

      <div className="flex justify-end">
        <button type="submit" disabled={saving || (mode === "create" && !householdComplete(v.members))}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary-600 disabled:opacity-60">
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          {saving ? t.saving : mode === "create" ? t.create : t.save}
        </button>
      </div>
    </form>
  );
}
