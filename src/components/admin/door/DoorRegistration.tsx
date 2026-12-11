"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import AddressFields from "@/components/form/AddressFields";
import AttendeeChecklist, { allChecked, attendeesValid, type AttendeeOption, type AttendeeState } from "@/components/household/AttendeeChecklist";
import HouseholdSection, { membersPayload, type MemberDraft } from "@/components/household/HouseholdSection";
import RichText from "@/components/legal/RichText";
import { consentText, CONSENT_TEXT_VERSION } from "@/content/consent";
import { emptyAddress, type AddressDraft } from "@/lib/address/draft";
import { errorText } from "@/lib/board/errors";
import { defaultFlyerDelivery, type FlyerDelivery } from "@/lib/flyers";
import { flyerText } from "@/lib/flyers/text";
import { isAdultGroup } from "@/lib/households/constants";
import { DIAGNOSIS_VALUES, diagnosisLabels } from "@/lib/patients/diagnoses";
import type { DoorDuplicate, DoorFamily } from "@/lib/door/search";
import { doorTranslation } from "@/translation/door";
import { staffRegisterText, ticketText } from "@/translation/doorStaff";

type Lang = "en" | "es";
type Detail = DoorFamily & { primaryName: string; options: AttendeeOption[]; guests: number };
type Saved = { householdId?: string; rsvpId: string; callList: string[]; emailed: string[]; code?: string | null };
type Step = { at: "search" } | { at: "family"; family: Detail } | { at: "new" } | { at: "saved"; saved: Saved };

const input = "w-full px-3 py-2.5 border border-neutral-300 rounded-lg text-base";
const label = "block text-sm font-medium text-neutral-700 mb-1";
const card = "rounded-xl border border-neutral-200 bg-white p-4 space-y-3";
const primary = "inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-primary text-white font-semibold disabled:opacity-60";
const secondary = "inline-flex items-center justify-center px-5 py-3 rounded-full border border-neutral-300 text-neutral-800 font-medium";

/** A member the door can save: named, placed, and (an adult who is here) agreed to the two required statements. */
const doorMemberComplete = (m: MemberDraft) =>
  !!(m.firstName.trim() && m.relationship && m.ageGroup) && (!isAdultGroup(m.ageGroup) || !m.presentHere || !!(m.consentData && m.adultAttestation));

async function call<T>(url: string, body?: unknown): Promise<{ ok: true; data: T } | { ok: false; error: string; field?: string }> {
  try {
    const res = await fetch(url, body === undefined ? undefined : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (res.ok) return { ok: true, data: data as T };
    return { ok: false, error: res.status === 401 ? "unauthorized" : res.status === 403 ? "forbidden" : String(data.error ?? "generic"), field: data.field };
  } catch {
    return { ok: false, error: "network" };
  }
}

/** One statement, in the family's language, to be read aloud. */
function Statement({ text, heading, lang, checked, onChange, note }: { text: string; heading: string; lang: Lang; checked: boolean; onChange: (v: boolean) => void; note?: string }) {
  return (
    <label className={`flex items-start gap-3 text-base ${note ? "text-neutral-400" : "text-neutral-800"}`} lang={lang}>
      <input type="checkbox" className="mt-1.5 h-5 w-5" checked={checked && !note} disabled={!!note} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <strong>{heading}.</strong> <RichText text={text} locale={lang} newTab />
        {note && <span className="block text-sm">{note}</span>}
      </span>
    </label>
  );
}

/** One person's own answer about themselves (the main contact, or an adult who is here). Shown to canViewPHI only. */
function OwnDiagnoses({ locale, value, onChange }: { locale: Lang; value: string[]; onChange: (v: string[]) => void }) {
  const t = doorTranslation[locale];
  return (
    <fieldset className="space-y-2">
      <legend className={label}>{t.ownDxTitle}</legend>
      <p className="text-sm text-neutral-500">{t.ownDxHint}</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {DIAGNOSIS_VALUES.map((d) => (
          <label key={d} className="flex items-center gap-2 text-base text-neutral-800 p-2 rounded-lg border border-neutral-200 bg-white">
            <input type="checkbox" checked={value.includes(d)} onChange={() => onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d])} />
            {diagnosisLabels[d][locale]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function DoorRegistration({ eventId, locale, canViewPHI, addressAutocomplete, staff = false }: { eventId: string; locale: Lang; canViewPHI: boolean; addressAutocomplete: boolean; /** a door staff member: no health information, a ticket code at the end */ staff?: boolean }) {
  const t = doorTranslation[locale];
  const s2 = staffRegisterText[locale];
  const say = (code: unknown) => (code === "see_officer" ? s2.seeOfficerHold : code === "health" ? s2.healthRefused : errorText(locale, code, t.errors));
  const router = useRouter();
  const [step, setStep] = useState<Step>({ at: "search" });
  const [busy, setBusy] = useState(false);
  const back = (rsvpId?: string) => `/admin/checkin?event=${eventId}&tab=guests${rsvpId ? `&family=${rsvpId}` : ""}`;

  // ── search ──
  const [q, setQ] = useState("");
  const [families, setFamilies] = useState<DoorFamily[] | null>(null);
  const [searching, setSearching] = useState(false);
  const seq = useRef(0);
  useEffect(() => {
    const mine = ++seq.current;
    if (q.trim().length < 2) { setFamilies(null); setSearching(false); return; }
    setSearching(true);
    const h = setTimeout(async () => {
      const r = await call<{ families: DoorFamily[] }>("/api/admin/door/search", { eventId, q });
      if (mine !== seq.current) return;
      setSearching(false);
      if (r.ok) setFamilies(r.data.families);
      else toast.error(errorText(locale, r.error, t.errors));
    }, 400);
    return () => clearTimeout(h);
  }, [q, eventId, locale, t.errors]);

  // ── a family on file ──
  const [sel, setSel] = useState<AttendeeState>({ primary: true, memberIds: [], guests: 0 });
  const open = async (householdId: string) => {
    setBusy(true);
    const r = await call<{ family: Detail }>(`/api/admin/door/household?eventId=${eventId}&householdId=${householdId}`);
    setBusy(false);
    if (!r.ok) { toast.error(say(r.error)); return; }
    setSel({ ...allChecked(r.data.family.options), guests: r.data.family.guests });
    setStep({ at: "family", family: r.data.family });
    window.scrollTo(0, 0);
  };
  const addRsvp = async (householdId: string) => {
    setBusy(true);
    const r = await call<{ rsvpId: string }>("/api/admin/door/rsvp", { eventId, householdId, selection: sel });
    if (!r.ok) { setBusy(false); toast.error(say(r.error === "invalid" ? r.field : r.error)); return; }
    router.push(back(r.data.rsvpId));
  };

  // ── a new family ──
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [canText, setCanText] = useState<"yes" | "no" | "">("");
  const [address, setAddress] = useState<AddressDraft>(emptyAddress());
  const [badField, setBadField] = useState<string | null>(null);
  const [language, setLanguage] = useState<Lang>(locale);
  const [flyerChoice, setFlyerChoice] = useState<FlyerDelivery | null>(null);
  const [members, setMembers] = useState<MemberDraft[]>([]);
  const [diagnoses, setDiagnoses] = useState<string[]>([]);
  const [attestation, setAttestation] = useState(false);
  const [consentData, setConsentData] = useState(false);
  const [consentMedia, setConsentMedia] = useState(false);
  const [consentSms, setConsentSms] = useState(false);
  const [consentNewsletter, setConsentNewsletter] = useState(false);
  const [partyAsked, setPartyAsked] = useState<number | null>(null); // null = the household's size
  const [source, setSource] = useState<"" | "paper" | "in_person">(staff ? "in_person" : ""); // door staff never enter from paper
  const [matches, setMatches] = useState<DoorDuplicate[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const autoFlyer = defaultFlyerDelivery({ email, address: { addressLine1: address.line1, city: address.city, state: address.state, zipCode: address.zip } });
  const flyerDelivery: FlyerDelivery = flyerChoice && !(flyerChoice === "email" && !email.trim()) ? flyerChoice : autoFlyer;
  const paper = source === "paper";
  const householdSize = members.length + 1;
  const party = partyAsked ?? householdSize;
  const family = doorTranslation[language]; // labels of the statements read to the family
  const ft = flyerText[locale];

  const payload = () => ({
    eventId,
    firstName, lastName, email, phone,
    phoneCanText: phone.trim() ? (canText === "yes" ? true : canText === "no" ? false : null) : null,
    address, language, flyerDelivery,
    familySize: members.length + 1,
    members: membersPayload(members, canViewPHI).map((m, i) => ({
      ...m,
      email: isAdultGroup(m.ageGroup) ? members[i].email : "",
      // an adult's diagnoses are sent only when they are here to state them
      diagnoses: !isAdultGroup(m.ageGroup) ? m.diagnoses : canViewPHI && members[i].presentHere ? members[i].diagnoses : [],
      presentHere: !!members[i].presentHere,
      consentDataAndContact: !!members[i].consentData,
      consentMedia: !!members[i].consentMedia,
      adultAttestation: !!members[i].adultAttestation,
    })),
    diagnoses: canViewPHI ? diagnoses : [],
    attestation,
    consentDataAndContact: consentData,
    consentMedia,
    consentSms: consentSms && !!phone.trim(),
    consentNewsletter: consentNewsletter && !!email.trim(),
    partySize: party,
    consentSource: source || undefined,
  });

  const showError = (code: string, field?: string) => {
    const address = field === "addressLine1" || field === "city" || field === "state" || field === "zip";
    setBadField(address ? field! : null);
    setError(say(code === "invalid" ? (address ? "address" : field) : code));
  };

  const save = async (anyway: boolean) => {
    setError(null); setBadField(null); setBusy(true);
    const body = payload();
    if (!anyway) {
      // names and numbers travel in the body; diagnoses are not part of this question
      const d = await call<{ matches: DoorDuplicate[] }>("/api/admin/door/duplicates", {
        eventId, firstName, lastName, email, phone, address, members: body.members.map((m) => ({ email: m.email })),
      });
      if (!d.ok) { setBusy(false); showError(d.error, d.field); return; }
      if (d.data.matches.length) { setBusy(false); setMatches(d.data.matches); return; }
    }
    const r = await call<Saved>("/api/admin/door/register", body);
    if (!r.ok) { setBusy(false); setMatches(null); showError(r.error, r.field); return; }
    // nothing left to do for anyone: straight back to check-in
    // door staff always see the ticket code first
    if (!staff && !r.data.callList.length) { router.push(back(r.data.rsvpId)); return; }
    setBusy(false);
    setStep({ at: "saved", saved: r.data });
    window.scrollTo(0, 0);
  };

  // a reload or closing the tab asks first while a new family is half filled
  const dirty = step.at === "new" && !!(firstName || lastName || email || phone || members.length);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const spinner = busy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : null;

  const row = (f: DoorFamily, extra: React.ReactNode, action: string) => (
    <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-4">
      <div>
        <p className="font-semibold text-neutral-900">{f.name}</p>
        <p className="text-sm text-neutral-600">{[f.phone, t.people(f.size)].filter(Boolean).join(" · ")}</p>
        {f.member && <p className="text-sm text-neutral-600">{t.matchedMember(f.member)}</p>}
        {f.rsvp && <p className="text-sm font-medium text-emerald-800">{f.rsvp.virtual ? t.hasVirtualRsvp : t.hasRsvp(f.rsvp.partySize)}</p>}
        {extra}
      </div>
      <button type="button" className={secondary} disabled={busy} onClick={() => void open(f.id)}>{action}</button>
    </li>
  );

  if (step.at === "saved") {
    const s = step.saved;
    return (
      <div className="space-y-4">
        <div className={card}>
          <h2 className="font-display font-bold text-xl text-neutral-900">{t.savedTitle}</h2>
          {s.code && (
            <div className="rounded-xl border-4 border-primary p-5 text-center">
              <p className="font-display font-bold text-neutral-900 text-7xl sm:text-8xl tracking-wide whitespace-nowrap">{s.code}</p>
              {/* Both languages on purpose: the family reads this, whatever the screen's language. */}
              {(["en", "es"] as const).map((l) => <p key={l} className="mt-3 text-xl text-neutral-900" lang={l}>{ticketText[l]}</p>)}
            </div>
          )}
          {s.callList.length > 0 && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3">
              <p className="font-semibold text-amber-900">{staff ? s2.callTitle : t.callTitle}</p>
              <ul className="list-disc pl-5 text-neutral-900">{s.callList.map((n, i) => <li key={i}>{n}</li>)}</ul>
              <p className="text-sm text-amber-900 mt-1">{staff ? s2.callHint : t.callHint}</p>
            </div>
          )}
          {s.emailed.length > 0 && <p className="text-sm text-neutral-700">{t.emailedTitle}: {s.emailed.join(", ")}</p>}
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href={back(s.rsvpId)} className={primary}>{t.goCheckin}</Link>
          {s.householdId && <Link href={`/admin/patients/${s.householdId}`} target="_blank" className={secondary}>{t.openRecord}</Link>}
        </div>
      </div>
    );
  }

  if (step.at === "family") {
    const f = step.family;
    return (
      <div className="space-y-4">
        <div className={card}>
          <div>
            <p className="font-display font-bold text-xl text-neutral-900">{f.name}</p>
            <p className="text-sm text-neutral-600">{[f.phone, t.people(f.size)].filter(Boolean).join(" · ")}</p>
            {f.rsvp && <p className="text-sm font-medium text-emerald-800">{f.rsvp.virtual ? `${t.hasVirtualRsvp}. ${t.switchNote}` : t.hasRsvp(f.rsvp.partySize)}</p>}
          </div>
          <AttendeeChecklist
            locale={locale} primaryName={f.primaryName} options={f.options} value={sel} onChange={setSel}
            copy={{ attendeesTitle: t.whoTitle, attendeesHint: t.whoHint, youLabel: (n) => n, guestsHint: t.guestsHint, attendeesNone: t.none }}
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" className={primary} disabled={busy || !attendeesValid(sel)} onClick={() => void addRsvp(f.id)}>{spinner}{t.addRsvp}</button>
          <button type="button" className={secondary} disabled={busy} onClick={() => setStep({ at: "search" })}>{t.otherSearch}</button>
        </div>
      </div>
    );
  }

  if (step.at === "search") {
    return (
      <div className="space-y-4">
        <div>
          <label className={label} htmlFor="door-search">{t.searchTitle}</label>
          <input id="door-search" className={input} value={q} maxLength={100} autoComplete="off" autoFocus placeholder={t.searchPlaceholder} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div aria-live="polite">
          {searching ? <p className="text-sm text-neutral-600">{t.searching}</p> : families && families.length === 0 ? <p className="text-sm text-neutral-700">{t.noFamily}</p> : null}
        </div>
        {!!families?.length && <ul className="space-y-2">{families.map((f) => row(f, null, t.choose))}</ul>}
        <button type="button" className={primary} onClick={() => setStep({ at: "new" })}>{t.registerNew}</button>
      </div>
    );
  }

  const ready = !!firstName.trim() && !!lastName.trim() && !!(email.trim() || phone.trim()) && attestation && consentData && !!source && members.every(doorMemberComplete);

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save(false); }} onChange={() => setMatches(null)}>
      <button type="button" className="min-h-11 text-sm font-medium text-primary underline" onClick={() => setStep({ at: "search" })}>{t.otherSearch}</button>
      {staff && <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900">{s2.seeOfficerDx}</p>}

      <fieldset className={card}>
        <legend className="sr-only">{t.contact}</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className={label}>{t.firstName} *<input className={input} value={firstName} required maxLength={100} autoComplete="off" onChange={(e) => setFirstName(e.target.value)} /></label>
          <label className={label}>{t.lastName} *<input className={input} value={lastName} required maxLength={100} autoComplete="off" onChange={(e) => setLastName(e.target.value)} /></label>
          <label className={label}>{t.email}<input type="email" className={input} value={email} maxLength={254} autoComplete="off" onChange={(e) => setEmail(e.target.value)} /></label>
          <label className={label}>{t.phone}<input type="tel" className={input} value={phone} maxLength={40} autoComplete="off" onChange={(e) => setPhone(e.target.value)} /></label>
        </div>
        <p className="text-sm text-neutral-500">{t.contactHint}</p>
        {phone.trim() && (
          <fieldset>
            <legend className={label}>{t.canText}</legend>
            <div className="flex flex-wrap gap-4 text-base text-neutral-800">
              {([["yes", t.canTextYes], ["no", t.canTextNo], ["", t.canTextUnsure]] as const).map(([v, text]) => (
                <label key={v || "unsure"} className="inline-flex items-center gap-2">
                  <input type="radio" name="canText" checked={canText === v} onChange={() => setCanText(v)} />{text}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <div>
          <p className={label}>{t.address}</p>
          <AddressFields value={address} onChange={setAddress} locale={locale} autocomplete={addressAutocomplete} invalidField={badField} />
        </div>
        <label className={label}>{t.language}
          <select className={input} value={language} onChange={(e) => setLanguage(e.target.value === "es" ? "es" : "en")}>
            <option value="es">Español</option>
            <option value="en">English</option>
          </select>
        </label>
        <fieldset>
          <legend className={label}>{ft.question}</legend>
          <div className="space-y-2">
            {([["email", ft.email], ["mail", ft.mail], ["none", ft.none]] as const).map(([v, text]) => (
              <label key={v} className={`flex items-start gap-2 text-base ${v === "email" && !email.trim() ? "text-neutral-400" : "text-neutral-800"}`}>
                <input type="radio" name="flyerDelivery" className="mt-1.5" checked={flyerDelivery === v} disabled={v === "email" && !email.trim()} onChange={() => setFlyerChoice(v)} />
                <span>{text}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </fieldset>

      <div className={card}>
        <HouseholdSection
          locale={locale} members={members} onChange={(m) => { setMembers(m); setMatches(null); }} showDiagnoses={canViewPHI}
          copy={t.household} complete={doorMemberComplete}
          adultSlot={(m, patch) => (
            <div className="space-y-3">
              <label className={label}>{t.adultEmail}
                <input type="email" className={input} value={m.email} maxLength={254} autoComplete="off" onChange={(e) => patch({ email: e.target.value })} />
              </label>
              <label className="flex items-center gap-2 text-base font-medium text-neutral-800">
                <input type="checkbox" className="h-5 w-5" checked={!!m.presentHere} onChange={(e) => patch({ presentHere: e.target.checked, consentData: false, consentMedia: false, adultAttestation: false, diagnoses: [] })} />
                {paper ? t.paperPresentHere : t.presentHere}
              </label>
              {m.presentHere ? (
                <div className="space-y-3 rounded-lg bg-neutral-50 p-3">
                  <p className="text-sm text-neutral-700">{t.readAloud}</p>
                  <Statement lang={language} heading={family.labels.confirm} text={consentText.member_adult_attestation[language]} checked={!!m.adultAttestation} onChange={(v) => patch({ adultAttestation: v })} />
                  <Statement lang={language} heading={family.labels.required} text={consentText.member_data_and_contact[language]} checked={!!m.consentData} onChange={(v) => patch({ consentData: v })} />
                  <Statement lang={language} heading={family.labels.optional} text={consentText.member_media[language]} checked={!!m.consentMedia} onChange={(v) => patch({ consentMedia: v })} />
                  {canViewPHI && <OwnDiagnoses locale={locale} value={m.diagnoses} onChange={(v) => patch({ diagnoses: v })} />}
                </div>
              ) : (
                <p className="text-sm text-neutral-600">{paper ? t.paperAdultAway : t.adultAwayEmail}</p>
              )}
            </div>
          )}
        />
      </div>

      {canViewPHI && (
        <div className={card}>
          <OwnDiagnoses locale={locale} value={diagnoses} onChange={(v) => { setDiagnoses(v); setMatches(null); }} />
        </div>
      )}

      <fieldset className={card}>
        <legend className="sr-only">{t.consentTitle}</legend>
        {!staff && <fieldset className="space-y-1">
          <legend className="font-semibold text-neutral-900">{t.sourceTitle} *</legend>
          <p className="text-sm text-neutral-600">{t.sourceHint}</p>
          <div className="flex flex-wrap gap-4 text-base text-neutral-800">
            {([["paper", t.sourcePaper], ["in_person", t.sourceInPerson]] as const).map(([v, text]) => (
              <label key={v} className="inline-flex items-center gap-2">
                <input type="radio" name="consentSource" className="h-5 w-5" checked={source === v} onChange={() => setSource(v)} />{text}
              </label>
            ))}
          </div>
          {!source && <p className="text-sm text-amber-800">{t.sourceNeeded}</p>}
        </fieldset>}
        <p className="font-semibold text-neutral-900">{paper ? t.paperReadAloud : t.readAloud}</p>
        <p className="text-sm text-neutral-600">{paper ? t.paperWitness : t.witness}</p>
        <Statement lang={language} heading={family.labels.confirm} text={consentText.age_guardian_attestation[language]} checked={attestation} onChange={setAttestation} />
        <Statement lang={language} heading={family.labels.required} text={consentText.data_and_contact[language]} checked={consentData} onChange={setConsentData} />
        <Statement lang={language} heading={family.labels.optional} text={consentText.media[language]} checked={consentMedia} onChange={setConsentMedia} />
        <Statement lang={language} heading={family.labels.optional} text={consentText.sms[language]} checked={consentSms} onChange={setConsentSms} note={phone.trim() ? undefined : t.needsPhone} />
        <Statement lang={language} heading={family.labels.optional} text={consentText.newsletter[language]} checked={consentNewsletter} onChange={setConsentNewsletter} note={email.trim() ? undefined : t.needsEmail} />
        <p className="text-xs text-neutral-400">{CONSENT_TEXT_VERSION}</p>
      </fieldset>

      <div className={card}>
        <label className={label}>{t.partySize}
          <input type="number" inputMode="numeric" min={1} max={30} value={party} className="block w-24 px-3 py-2.5 border border-neutral-300 rounded-lg text-base"
            onChange={(e) => setPartyAsked(Math.min(30, Math.max(1, Math.floor(Number(e.target.value) || 1))))} />
        </label>
        <p className="text-sm text-neutral-700">{t.partySizeNote(party, householdSize)}</p>
      </div>

      {error && <p className="text-base text-red-700" role="alert">{error}</p>}

      {matches ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3" role="alert">
          <p className="font-semibold text-amber-900">{t.dupTitle}</p>
          <ul className="space-y-2">
            {matches.map((m) => row(m, <p className="text-sm text-amber-900">{m.reasons.map((r) => t.dupReason[r]).join(", ")}</p>, t.useFamily))}
          </ul>
          <button type="button" className={secondary} disabled={busy} onClick={() => void save(true)}>{spinner}{t.anyway}</button>
        </div>
      ) : (
        <button type="submit" className={`${primary} w-full`} disabled={busy || !ready}>{spinner}{busy ? t.saving : staff ? s2.save : t.save}</button>
      )}
    </form>
  );
}
