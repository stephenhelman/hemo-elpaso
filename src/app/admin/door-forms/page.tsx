import { redirect } from "next/navigation";
import Link from "next/link";
import PrintButton from "@/components/admin/PrintButton";
import RichText from "@/components/legal/RichText";
import { getBoardLocale } from "@/lib/board/locale";
import { getAdminWithPermissions, isBoardMember } from "@/lib/permissions";
import { consentText, CONSENT_TEXT_VERSION } from "@/content/consent";
import { doorAddendum, paperFormText } from "@/content/door-forms";
import { AGE_GROUPS, RELATIONSHIPS, ageGroupLabels, relationshipLabels } from "@/lib/households/constants";
import { doorTranslation } from "@/translation/door";
import { doorFormsText } from "@/translation/doorStaff";

export const dynamic = "force-dynamic";

type Lang = "en" | "es";
const LANGS: Lang[] = ["en", "es"];

const Line = ({ label, wide }: { label: string; wide?: boolean }) => (
  <div className={`field ${wide ? "wide" : ""}`}><span>{label}</span></div>
);
const Box = ({ label }: { label: string }) => <span className="choice"><span className="box" /> {label}</span>;

function Statement({ lang, heading, text }: { lang: Lang; heading: string; text: string }) {
  const t = paperFormText[lang];
  return (
    <div className="statement">
      <p><strong>{heading}.</strong> <RichText text={text} locale={lang} /></p>
      <p><Box label={t.agreed} /> <Box label={t.declined} /></p>
    </div>
  );
}

function Form({ lang }: { lang: Lang }) {
  const t = paperFormText[lang];
  const d = doorTranslation[lang];
  const c = consentText;
  return (
    <>
      <section className="paper" lang={lang}>
        <h1>{t.title}</h1>
        <p className="note">{t.note}</p>
        <div className="row"><Line label={t.event} wide /><Line label={t.time} /></div>
        <div className="row"><Line label={`${t.first} (${t.required})`} /><Line label={`${t.last} (${t.required})`} /></div>
        <div className="row"><Line label={t.email} /><Line label={t.phone} /></div>
        <p className="small">{t.atLeast} {t.canText} <Box label={t.yes} /> <Box label={t.no} /> <Box label={t.unsure} /></p>
        <div className="row"><Line label={t.street} wide /><Line label={t.apt} /></div>
        <div className="row"><Line label={t.city} wide /><Line label={t.state} /><Line label={t.zip} /></div>
        <p className="small">{t.language}: <Box label="English" /> <Box label="Español" /></p>
        <p className="small">{t.flyers}: <Box label={t.flyerEmail} /> <Box label={t.flyerMail} /> <Box label={t.flyerNone} /></p>
        <h2>{t.consents}</h2>
        <Statement lang={lang} heading={d.labels.confirm} text={c.age_guardian_attestation[lang]} />
        <Statement lang={lang} heading={d.labels.required} text={c.data_and_contact[lang]} />
        <Statement lang={lang} heading={d.labels.optional} text={c.media[lang]} />
        <Statement lang={lang} heading={d.labels.optional} text={c.sms[lang]} />
        <Statement lang={lang} heading={d.labels.optional} text={c.newsletter[lang]} />
        <p className="small">{CONSENT_TEXT_VERSION}</p>
      </section>
      <section className="paper" lang={lang}>
        <div className="row"><Line label={t.size} /><Line label={t.guests} /></div>
        <h2>{t.members}</h2>
        {[1, 2, 3].map((n) => (
          <div key={n} className="member">
            <div className="row"><Line label={`${n}. ${t.first}`} /><Line label={t.last} /></div>
            <p className="small">{t.relationship}: {RELATIONSHIPS.map((r) => <Box key={r} label={relationshipLabels[r][lang]} />)}</p>
            <p className="small">{t.age}: {AGE_GROUPS.map((a) => <Box key={a} label={ageGroupLabels[a][lang]} />)}</p>
            <div className="row"><Line label={t.adultEmail} wide /></div>
            <p className="small"><Box label={t.here} /> <Box label={t.away} /></p>
            <p className="tiny">{d.labels.confirm}: <RichText text={c.member_adult_attestation[lang]} locale={lang} /> <Box label={t.agreed} /> <Box label={t.declined} /></p>
            <p className="tiny">{d.labels.required}: <RichText text={c.member_data_and_contact[lang]} locale={lang} /> <Box label={t.agreed} /> <Box label={t.declined} /></p>
            <p className="tiny">{d.labels.optional}: <RichText text={c.member_media[lang]} locale={lang} /> <Box label={t.agreed} /> <Box label={t.declined} /></p>
          </div>
        ))}
        <div className="row"><Line label={t.staffName} wide /><Line label={t.ticket} /></div>
        <div className="row"><Line label={t.entered} wide /></div>
      </section>
    </>
  );
}

/** One sheet: the English text, the Spanish text, then one signature block for both. */
function Addendum() {
  const both = (pick: (t: (typeof doorAddendum)[Lang]) => string) => LANGS.map((l) => pick(doorAddendum[l])).join(" / ");
  return (
    <section className="paper addendum">
      {LANGS.map((lang) => {
        const t = doorAddendum[lang];
        return (
          <div key={lang} lang={lang}>
            <h1>{t.title}</h1>
            <p>{t.intro}</p>
            <ul>{t.promises.map((p) => <li key={p}>{p}</li>)}</ul>
            <p>{t.after}</p>
          </div>
        );
      })}
      {[1, 2, 3, 4].map((n) => (
        <div key={n} className="row"><Line label={both((t) => t.printName)} wide /><Line label={both((t) => t.signature)} wide /><Line label={both((t) => t.date)} /></div>
      ))}
      <div className="row"><Line label={both((t) => t.received)} wide /><Line label={both((t) => t.date)} /></div>
    </section>
  );
}

/** Blank paper for the door: any board member may print it. It holds no family data. */
export default async function DoorFormsPage({ searchParams }: { searchParams: { doc?: string } }) {
  const admin = await getAdminWithPermissions();
  if (!admin) redirect("/");
  if (!isBoardMember(admin)) redirect("/admin/dashboard");
  const t = doorFormsText[await getBoardLocale(admin)];
  const doc = searchParams.doc === "addendum" ? "addendum" : "form";

  return (
    <div className="p-4 md:p-8 bg-neutral-100 min-h-screen">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="no-print max-w-[8.5in] mx-auto mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav className="flex gap-2">
          {([["form", t.form], ["addendum", t.addendum]] as const).map(([k, label]) => (
            <Link key={k} href={`/admin/door-forms?doc=${k}`} aria-current={doc === k ? "page" : undefined}
              className={`px-4 py-2.5 rounded-lg text-sm font-semibold ${doc === k ? "bg-primary text-white" : "border border-neutral-300 bg-white text-neutral-700"}`}>{label}</Link>
          ))}
        </nav>
        <PrintButton />
      </div>
      {doc === "form" ? LANGS.map((lang) => <Form key={lang} lang={lang} />) : <Addendum />}
    </div>
  );
}

const CSS = `
.paper { box-sizing: border-box; width: 8.5in; max-width: 100%; margin: 0 auto 24px; padding: 0.5in; background: #fff; color: #2A2426; font-size: 10pt; line-height: 1.3; }
.paper h1 { font-size: 16pt; font-weight: 700; color: #8B1538; margin: 0 0 6px; }
.paper h2 { font-size: 11pt; font-weight: 700; color: #8B1538; margin: 10px 0 4px; }
.paper p { margin: 4px 0; }
.paper .note { font-weight: 600; }
.paper .row { display: flex; gap: 12px; }
.paper .field { flex: 1; border-bottom: 1px solid #2A2426; height: 0.38in; display: flex; align-items: flex-start; font-size: 8pt; color: #555; padding-top: 2px; }
.paper .field.wide { flex: 2; }
.paper .small { font-size: 9pt; }
.paper .tiny { font-size: 8pt; margin: 2px 0; }
.paper .statement { font-size: 9pt; border-bottom: 1px solid #ddd; padding: 2px 0; }
.paper .member { border: 1px solid #2A2426; border-radius: 6px; padding: 4px 8px; margin-bottom: 6px; }
.paper .choice { display: inline-block; margin-right: 10px; white-space: nowrap; }
.paper .box { display: inline-block; width: 0.14in; height: 0.14in; border: 1.5px solid #2A2426; border-radius: 2px; vertical-align: -2px; }
.paper.addendum { font-size: 10.5pt; line-height: 1.35; }
.paper.addendum h1 { font-size: 13pt; margin-top: 8px; }
.paper.addendum ul { list-style: disc; padding-left: 20px; }
.paper.addendum .row { margin-top: 8px; }
@page { size: letter; margin: 0; }
@media print {
  aside, header.sticky, [data-admin-chrome], .no-print { display: none !important; }
  main { margin: 0 !important; padding: 0 !important; }
  html, body { background: #fff !important; }
  .paper { margin: 0; break-after: page; page-break-after: always; }
  .paper:last-child { break-after: auto; page-break-after: auto; }
}
`;
