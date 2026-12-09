/** Run: npm run check:legal (pure, no DB). Policy content rules: versions, toggle binding, placeholders, consent v3, notices, phone. */
import "./_react-global";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import RichText from "../src/components/legal/RichText";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PLACEHOLDERS, PLACEHOLDER_KEYS, LEGAL_EFFECTIVE_DATES, LIVE_POLICY_VERSION } from "../src/content/legal/meta";
import { placeholdersBlocking, unitsOf, unknownStatusTokens, unresolvedPlaceholders } from "../src/content/legal/analyze";
import { statusKeys, statusLabel, tokenStatus, type StatusMap } from "../src/content/legal/status";
import { CALL_RECORD_DAYS, VOICEMAIL_RECORD_DAYS, VOICEMAIL_RETENTION_DAYS } from "../src/lib/phone/definitions";
import { privacy } from "../src/content/legal/privacy";
import { terms } from "../src/content/legal/terms";
import { children } from "../src/content/legal/children";
import { FEATURE_KEYS, FEATURES, type FeatureKey } from "../src/lib/features/registry";
import { toggleFeature } from "../src/lib/features/change";

const docs = { privacy, terms, children };
const units = Object.entries(docs).flatMap(([n, d]) => unitsOf(n, d));

test("privacy policy v3 is live; the terms and children's policy are unchanged at v2", () => {
  assert.equal(privacy.version, "3");
  assert.equal(terms.version, "2");
  assert.equal(children.version, "2");
  assert.equal(LIVE_POLICY_VERSION, 3);
  assert.ok(LEGAL_EFFECTIVE_DATES.privacy >= "2026-12-02", "v3 as it reads now can't be dated before it was written");
  // each page carries its own date: a privacy change never re-dates the other two
  assert.deepEqual([LEGAL_EFFECTIVE_DATES.terms, LEGAL_EFFECTIVE_DATES.children], ["2026-11-28", "2026-11-28"]);
  for (const [name, doc] of Object.entries(docs)) {
    assert.equal(doc.effectiveDate, LEGAL_EFFECTIVE_DATES[name as keyof typeof docs], name);
    assert.match(doc.effectiveDate, /^\d{4}-\d{2}-\d{2}$/, name);
  }
  for (const f of Object.values(FEATURES)) assert.ok(f.coveredByPolicy <= 3);
});

test("phone paragraphs, vendor and retention rows: both languages, bound to their switches, and matching the code", () => {
  assert.equal(PLACEHOLDERS.VOICEMAIL_RETENTION.value?.en, `${VOICEMAIL_RETENTION_DAYS} days`);
  assert.equal(PLACEHOLDERS.VOICEMAIL_RETENTION.value?.es, `${VOICEMAIL_RETENTION_DAYS} días`);
  assert.deepEqual([CALL_RECORD_DAYS, VOICEMAIL_RECORD_DAYS], [365, 365], "the policy says 1 year");
  assert.deepEqual(placeholdersBlocking(units, "phone_system"), []);
  const of = (lang: "en" | "es", re: RegExp) => { const u = units.filter((x) => x.doc === "privacy" && x.lang === lang && re.test(x.text)); assert.equal(u.length, 1, `${lang} ${re}`); return u[0]; };
  const statements: [RegExp, RegExp, FeatureKey, RegExp[], RegExp[]][] = [
    [/^\*\*Phone calls\.\*\*/, /^\*\*Llamadas telefónicas\.\*\*/, "phone_system",
      [/receive your number/, /may ring several board members in turn; the first to accept it answers/, /first sign a confidentiality pledge/, /We don’t record live calls/],
      [/recibimos su número/, /puede sonar a varios miembros de la junta, uno tras otro; contesta el primero que la acepte/, /firman antes un compromiso de confidencialidad/, /No grabamos las llamadas en vivo/]],
    [/^\*\*Returning your call\.\*\*/, /^\*\*Devolución de llamadas\.\*\*/, "phone_dialer",
      [/President or Vice President may ask another board member to return your call/, /cannot hear your message or see your number/],
      [/La presidencia o la vicepresidencia pueden pedir a otro miembro de la junta/, /no puede escuchar su mensaje ni ver su número/]],
    [/^\*\*Voicemail\.\*\*/, /^\*\*Mensajes de voz\.\*\*/, "phone_system",
      [/Only the President and Vice President can listen/, /so we can return your call/, /Only the President and Vice President can see your number, and we record each time/, /\{VOICEMAIL_RETENTION\} or sooner/, /don’t transcribe it or attach it to email/, /leave out medical details\. In an emergency, call 911/],
      [/Solo la presidencia y la vicepresidencia pueden escucharla/, /para devolverle la llamada/, /Solo la presidencia y la vicepresidencia pueden ver su número, y anotamos cada vez/, /\{VOICEMAIL_RETENTION\} o antes/, /No la transcribimos ni la adjuntamos/, /no incluya detalles médicos\. En una emergencia, llame al 911/]],
    [/^\*\*Calls from our board\.\*\*/, /^\*\*Llamadas de nuestra junta\.\*\*/, "phone_dialer", [/using HOEP’s number/, /who called, when and the result/], [/usando el número de HOEP/, /quién llamó, cuándo y el resultado/]],
  ];
  for (const [en, es, key, wantEn, wantEs] of statements) {
    for (const [lang, head, want] of [["en", en, wantEn], ["es", es, wantEs]] as const) {
      const u = of(lang, head);
      assert.deepEqual(u.features, [key]);
      for (const re of want) assert.match(u.text, re);
      assert.ok(readFileSync("docs/legal/POLICY_V3_DRAFT.md", "utf8").includes(u.text), `${lang} ${head}: the draft and the page say the same`);
    }
  }
  assert.deepEqual(of("en", /^Twilio \|/).features.sort(), ["phone_dialer", "phone_system", "sms"]);
  assert.deepEqual(of("es", /^Twilio \|/).features.sort(), ["phone_dialer", "phone_system", "sms"]);
  for (const re of [/^Voicemail recordings .*\| No more than \{VOICEMAIL_RETENTION\}/, /^Call records .*\| 1 year/]) of("en", re);
  for (const re of [/^Grabaciones de mensajes de voz .*\| No más de \{VOICEMAIL_RETENTION\}/, /^Registros de llamadas .*\| 1 año/]) of("es", re);
  for (const [lang, head, want] of [["en", /^\*\*Text messages\.\*\*/, /Sign-in codes are sent by email, not by text\./], ["es", /^\*\*Mensajes de texto\.\*\*/, /Los códigos para iniciar sesión se envían por correo electrónico, no por mensaje de texto\./]] as const) {
    const u = of(lang, head);
    assert.match(u.text, want);
    assert.ok(readFileSync("docs/legal/POLICY_V3_DRAFT.md", "utf8").includes(u.text), `${lang} text messages: the draft and the page say the same`);
  }
});

test("the phone paragraphs and rows added or changed in v3: in the draft word for word, in the same order and behind the same switch in both languages", () => {
  const draft = readFileSync("docs/legal/POLICY_V3_DRAFT.md", "utf8");
  const heads: Record<"en" | "es", [RegExp, FeatureKey[]][]> = {
    en: [[/^\*\*Phone calls\./, ["phone_system"]], [/^\*\*Limits on repeat calls\./, ["phone_system"]], [/^\*\*Voicemail\./, ["phone_system"]], [/^\*\*Calls from our board\./, ["phone_dialer"]], [/^\*\*Returning your call\./, ["phone_dialer"]], [/^\*\*Board members who answer calls\./, []]],
    es: [[/^\*\*Llamadas telefónicas\./, ["phone_system"]], [/^\*\*Límite de llamadas repetidas\./, ["phone_system"]], [/^\*\*Mensajes de voz\./, ["phone_system"]], [/^\*\*Llamadas de nuestra junta\./, ["phone_dialer"]], [/^\*\*Devolución de llamadas\./, ["phone_dialer"]], [/^\*\*Miembros de la junta que contestan llamadas\./, []]],
  };
  for (const lang of ["en", "es"] as const) {
    const own = units.filter((u) => u.doc === "privacy" && u.lang === lang);
    const at = heads[lang].map(([head, features]) => {
      const i = own.findIndex((u) => head.test(u.text));
      assert.ok(i >= 0, `${lang} ${head}`);
      assert.deepEqual(own[i].features, features, `${lang} ${head}`);
      assert.ok(draft.includes(own[i].text), `${lang} ${head}: the draft and the page say the same`);
      return i;
    });
    assert.deepEqual(at, at.map((_, i) => at[0] + i), `${lang}: one after another, in this order`);
    const rows = own.filter((u) => /^(Twilio \||Call records |Registros de llamadas |Ring-limit records |Registros del límite de llamadas |To answer your phone calls|Para contestar sus llamadas)/.test(u.text));
    assert.equal(rows.length, 4, `${lang}: use line, vendor row, two retention rows`);
    for (const u of rows) assert.ok(draft.includes(u.text.replace(/^Twilio \| /, "").replace(/ \| (1 year|1 año)$/, "")), `${lang}: in the draft: ${u.text.slice(0, 40)}`);
  }
});

test("board calls about events: what callers see, its own paragraph under Who can see it, behind the dialer switch, in the draft too", () => {
  const draft = readFileSync("docs/legal/POLICY_V3_DRAFT.md", "utf8");
  for (const [lang, section, calls, own] of [
    ["en", /^Only HOEP board members who need it for their role/, [/first signs a confidentiality pledge/, /other than the President, Vice President, Secretary and Treasurer call only about events/, /not your phone number or health information/, /Only the President or Vice President call about events meant for people with a particular diagnosis/], /^\{STATUS:phone_dialer\} Board members who call you about an event see your name, your language, the number of people in your household and the event\.$/],
    ["es", /^Solo los miembros de la junta de HOEP que la necesitan/, [/firman antes un compromiso de confidencialidad/, /solo llaman sobre eventos/, /pero no su número de teléfono ni información de salud/, /Solo la presidencia o la vicepresidencia llaman sobre eventos dirigidos a personas con un diagnóstico en particular/], /^\{STATUS:phone_dialer\} Los miembros de la junta que le llaman sobre un evento ven su nombre, su idioma, el número de personas en su hogar y el evento\.$/],
  ] as const) {
    const all = units.filter((u) => u.doc === "privacy" && u.lang === lang);
    const board = all.find((u) => /^\*\*(Calls from our board|Llamadas de nuestra junta)\./.test(u.text))!;
    for (const re of calls) assert.match(board.text, re);
    const at = all.findIndex((u) => section.test(u.text));
    assert.deepEqual(all[at].features, [], `${lang}: the existing paragraph stays always on`);
    assert.match(all[at + 1].text, own);
    assert.deepEqual(all[at + 1].features, ["phone_dialer"], lang);
    assert.ok(draft.includes(all[at + 1].text) && draft.includes(board.text), `${lang}: the draft and the page say the same`);
  }
});

test("registering in person: a paragraph before the adults one, which says present adults confirm there; in the draft too", () => {
  const draft = readFileSync("docs/legal/POLICY_V3_DRAFT.md", "utf8");
  for (const [lang, head, adults, wantReg, wantAdults] of [
    ["en", /^\*\*Registering in person\.\*\*/, /^\*\*Adults in your household\*\*/, [/write down your spoken answer \(we don’t audio-record it\), with their name as witness and the event/, /don’t send you a confirmation email or text/], [/If an adult is with you, they can confirm for themselves in person, and may tell us their own health information/, /Otherwise we email or call them once\./]],
    ["es", /^\*\*Registro en persona\.\*\*/, /^\*\*Los adultos de su hogar\*\*/, [/anota su respuesta de palabra \(no la grabamos\), con el nombre de quien la presenció y el evento/, /No le enviamos correo ni mensaje de texto de confirmación/], [/Si un adulto está con usted, puede confirmar sus datos en persona/, /Si no, le enviamos un correo o lo llamamos una sola vez\./]],
  ] as const) {
    const own = units.filter((u) => u.doc === "privacy" && u.lang === lang);
    const at = own.findIndex((u) => head.test(u.text));
    assert.ok(at > 0, lang);
    assert.match(own[at + 1].text, adults);
    for (const re of wantReg) assert.match(own[at].text, re);
    for (const re of wantAdults) assert.match(own[at + 1].text, re);
    for (const u of [own[at], own[at + 1]]) {
      assert.deepEqual(u.features, [], "always on: the door is not behind a switch");
      assert.ok(draft.includes(u.text), `${lang}: the draft and the page say the same`);
    }
  }
});

test("counting actions: one paragraph in each language, right after website visits, behind its switch, in the draft too", () => {
  const draft = readFileSync("docs/legal/POLICY_V3_DRAFT.md", "utf8");
  const cases = [
    ["en", /^\*\*When you visit the website:\*\*/, /^\*\*Counting actions on public pages\.\*\* \{STATUS:analytics_events\} We also count a few actions/, [/use no cookies/, /never include your name, contact details, health information or anything you type/, /not collected on your family page or on personal links/]],
    ["es", /^\*\*Cuando visita el sitio web:\*\*/, /^\*\*Conteo de acciones en las páginas públicas\.\*\* \{STATUS:analytics_events\} También contamos algunas acciones/, [/no usan cookies/, /nunca incluyen su nombre, datos de contacto, información de salud ni nada que usted escriba/, /no se recogen en su página familiar ni en enlaces personales/]],
  ] as const;
  for (const [lang, before, head, want] of cases) {
    const own = units.filter((u) => u.doc === "privacy" && u.lang === lang);
    const at = own.findIndex((u) => head.test(u.text));
    assert.ok(at > 0 && own.filter((u) => head.test(u.text)).length === 1, lang);
    assert.match(own[at - 1].text, before);
    assert.deepEqual(own[at].features, ["analytics_events"], "reads Not yet available until the toggle is on");
    for (const re of want) assert.match(own[at].text, re);
    assert.ok(draft.includes(own[at].text), `${lang}: the draft and the page say the same`);
  }
});

test("every {STATUS:key} names a real feature; every feature has a privacy section; EN and ES bind the same features", () => {
  for (const [n, d] of Object.entries(docs)) assert.deepEqual(unknownStatusTokens(n, d), [], n);
  const used = (lang: "en" | "es") => new Set(units.filter((u) => u.doc === "privacy" && u.lang === lang).flatMap((u) => u.features));
  for (const k of FEATURE_KEYS) {
    assert.ok(used("en").has(k), `privacy EN binds ${k}`);
    assert.ok(used("es").has(k), `privacy ES binds ${k}`);
  }
  for (const n of Object.keys(docs)) {
    const set = (lang: "en" | "es") => Array.from(new Set(units.filter((u) => u.doc === n && u.lang === lang).flatMap((u) => u.features))).sort();
    assert.deepEqual(set("en"), set("es"), n);
  }
});

test("placeholders: EN and ES use the same ones; unknown {TOKENS} are not left in the text", () => {
  for (const n of Object.keys(docs)) {
    const set = (lang: "en" | "es") => Array.from(new Set(units.filter((u) => u.doc === n && u.lang === lang).flatMap((u) => u.placeholders))).sort();
    assert.deepEqual(set("en"), set("es"), n);
  }
  const known = new Set(["EMAIL", "PHONE", "HOST", ...PLACEHOLDER_KEYS]);
  for (const d of Object.values(docs)) for (const lang of ["en", "es"] as const) {
    for (const m of Array.from(JSON.stringify(d[lang].blocks).matchAll(/\{([A-Z_]+)(?::[a-z_|]+)?\}/g))) {
      assert.ok(known.has(m[1]) || m[1] === "STATUS", `unknown token {${m[1]}}`);
    }
  }
});

test("placeholder rule: with every toggle off nothing blocks; with a feature ON its placeholders must be set", () => {
  assert.deepEqual(unresolvedPlaceholders(units, () => false), []);
  assert.deepEqual(unresolvedPlaceholders(units, (k) => k === "live_captions"), []); // TRANSCRIPT is set
  const donations = unresolvedPlaceholders(units, (k) => k === "donations");
  assert.ok(donations.length > 0 && donations.every((u) => u.placeholder === "PROCESSOR"));
  assert.ok(unresolvedPlaceholders(units, (k) => k === "assistance").every((u) => u.placeholder === "ASSISTANCE_RETENTION"));
  assert.deepEqual(placeholdersBlocking(units, "donations"), ["PROCESSOR"]);
  assert.deepEqual(placeholdersBlocking(units, "assistance"), ["ASSISTANCE_RETENTION"]);
  assert.deepEqual(placeholdersBlocking(units, "sms"), []);
});

test("an always-on unresolved placeholder always fails (simulated)", () => {
  const values = { ...PLACEHOLDERS, BACKUP: { value: null, optional: false } } as unknown as typeof PLACEHOLDERS;
  const bad = unresolvedPlaceholders(units, () => false, values);
  assert.ok(bad.some((b) => b.placeholder === "BACKUP"));
  // the optional mailing address never fails
  const noAddr = { ...PLACEHOLDERS, ADDRESS: { value: null, optional: true } } as unknown as typeof PLACEHOLDERS;
  assert.ok(!unresolvedPlaceholders(units, () => false, noAddr).some((b) => b.placeholder === "ADDRESS"));
});

test("defaults: backup window is the existing value, transcripts 90 days, address unset", () => {
  assert.equal(PLACEHOLDERS.BACKUP.value?.en, "up to 14 days");
  assert.equal(PLACEHOLDERS.TRANSCRIPT.value?.en, "90 days");
  assert.equal(PLACEHOLDERS.ADDRESS.value, null);
});

test("status labels: Not yet available / Available since <date>, in both languages", () => {
  assert.equal(statusLabel({ enabled: false, since: null }, "en"), "Not yet available");
  assert.equal(statusLabel(undefined, "es"), "Aún no disponible");
  assert.equal(statusLabel({ enabled: true, since: "2027-03-05" }, "en"), "Available since March 5, 2027");
  assert.equal(statusLabel({ enabled: true, since: "2027-03-05" }, "es"), "Disponible desde 5 de marzo de 2027");
});

const drawn = (text: string, locale: "en" | "es", statuses?: StatusMap) =>
  renderToStaticMarkup(createElement(RichText, { text, locale, statuses })).replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'");

test("no raw {TOKEN} reaches a reader: every legal paragraph, bullet and row, as drawn", () => {
  for (const u of units) assert.deepEqual(drawn(u.text, u.lang).match(/\{[A-Z_]+(:[a-z_|]+)?\}/g), null, `${u.doc}.${u.lang}: ${u.text.slice(0, 60)}`);
  const voicemail = units.filter((u) => u.placeholders.includes("VOICEMAIL_RETENTION"));
  assert.equal(voicemail.length, 4);
  for (const u of voicemail) assert.ok(drawn(u.text, u.lang).includes(PLACEHOLDERS.VOICEMAIL_RETENTION.value![u.lang]), u.text.slice(0, 60));
});

test("the call records row is always in use: no switch, because calls are logged by hand with both phone switches off", () => {
  for (const [lang, head, kept] of [["en", /^Call records /, [/including calls logged by hand/, /\| 1 year$/]], ["es", /^Registros de llamadas /, [/incluidas las anotadas a mano/, /\| 1 año$/]]] as const) {
    const rows = units.filter((u) => u.doc === "privacy" && u.lang === lang && head.test(u.text));
    assert.equal(rows.length, 1, lang);
    assert.deepEqual(rows[0].features, [], `${lang}: bound to no switch`);
    for (const re of kept) assert.match(rows[0].text, re);
    assert.ok(!/Not yet available|Aún no disponible/.test(drawn(rows[0].text, lang)), lang);
    assert.ok(readFileSync("docs/legal/POLICY_V3_DRAFT.md", "utf8").includes(rows[0].text.replace(/ \| 1 (year|año)$/, "")), `${lang}: in the draft`);
  }
  assert.deepEqual(units.filter((u) => u.text.includes("|phone_dialer}")), [], "no text is shared between the two phone switches");
});

test("{STATUS:a|b} is available while either switch is on, since the earlier date", () => {
  const token = "{STATUS:phone_system|phone_dialer}";
  assert.deepEqual(statusKeys(token), ["phone_system", "phone_dialer"]);
  const on = (since: string) => ({ enabled: true, since }), off = { enabled: false, since: null };
  const map = (system: { enabled: boolean; since: string | null }, dialer: typeof system) => ({ phone_system: system, phone_dialer: dialer }) as StatusMap;
  assert.deepEqual(tokenStatus(token, map(off, off)), off);
  assert.deepEqual(tokenStatus(token, map(on("2027-01-05"), off)), on("2027-01-05"));
  assert.deepEqual(tokenStatus(token, map(off, on("2027-02-01"))), on("2027-02-01"));
  assert.deepEqual(tokenStatus(token, map(on("2027-03-01"), on("2027-02-01"))), on("2027-02-01"));
  assert.deepEqual(tokenStatus(token, undefined), off);
});

test("the legal page, print view and RichText all render statuses from the live toggles", () => {
  const doc = readFileSync("src/components/legal/LegalDocument.tsx", "utf8");
  assert.ok(doc.includes("getFeatureStates()") && doc.includes("statuses={statuses}"));
  assert.ok(readFileSync("src/components/legal/RichText.tsx", "utf8").includes("statusLabel("));
  for (const p of ["privacy", "terms", "children"]) assert.ok(readFileSync(`src/app/(public)/${p}/page.tsx`, "utf8").includes("autoPrint")); // same component = same labels in print
});

test("toggleFeature refuses to enable a feature whose legal placeholders are unresolved", async () => {
  const calls: string[] = [];
  const d = {
    liveVersion: 3, unresolvedPlaceholders: (k: FeatureKey) => (k === "donations" ? ["PROCESSOR"] : []),
    readEnabled: async () => false, persist: async () => { calls.push("persist"); }, invalidate: () => {}, notifyOfficers: async () => true,
  };
  // donations is also "not built", so the placeholder rule is checked with a registry that has it built:
  FEATURES.donations.implemented = true;
  try {
    const r = await toggleFeature(d, "donations", true, { id: "a", name: "A" });
    assert.deepEqual(r, { ok: false, error: "placeholders", placeholders: ["PROCESSOR"] });
    assert.deepEqual(calls, []);
  } finally { FEATURES.donations.implemented = false; }
});

test("the production build runs the placeholder check with the toggles", () => {
  const b = readFileSync("scripts/vercel-build.mjs", "utf8");
  assert.ok(b.includes('"scripts/check-legal-placeholders.ts", "--db"'));
});

// ── Consent v3 ───────────────────────────────────────────────────────────────
import { CONSENT_TEXT_VERSION, consentText, consentTextVersions, eventNotices } from "../src/content/consent";

test("consent v3: version, replaced media text, new sms/newsletter/verification, EN and ES", () => {
  assert.equal(CONSENT_TEXT_VERSION, "v5");
  assert.equal(consentText, consentTextVersions.v5);
  assert.equal(consentTextVersions.v3.media.en, consentText.media.en, "v4 changes nothing but the new guardian text");
  // v5 corrects the texting statement only: sign-in codes go by email
  assert.deepEqual(Object.keys(consentTextVersions.v4).filter((k) => JSON.stringify(consentTextVersions.v4[k as "sms"]) !== JSON.stringify(consentTextVersions.v5[k as "sms"])), ["sms"]);
  assert.ok(!/sign-in codes/.test(consentText.sms.en) && !/iniciar sesión/.test(consentText.sms.es));
  assert.ok(consentText.member_guardian_attestation.en.length > 10 && consentText.member_guardian_attestation.es.length > 10);
  assert.match(consentText.media.en, /recordings and live streams/);
  assert.match(consentText.sms.en, /Reply STOP to stop, HELP for help/);
  assert.match(consentText.newsletter.en, /unsubscribe/);
  assert.match(consentText.verification.en, /President or Vice President/);
  for (const k of ["media", "member_media", "sms", "newsletter", "verification"] as const) {
    assert.ok(consentText[k].en.length > 20 && consentText[k].es.length > 20, k);
    assert.ok(!/DRAFT|BORRADOR/.test(consentText[k].en + consentText[k].es), k);
  }
});

test("consent v3: data/contact and the 18+ attestation carry over from v2 unchanged; v1 and v2 media are untouched", () => {
  const { v2, v3, v1 } = consentTextVersions;
  assert.deepEqual(v3.data_and_contact, v2.data_and_contact);
  assert.deepEqual(v3.age_guardian_attestation, v2.age_guardian_attestation);
  assert.deepEqual(v3.member_data_and_contact, v2.member_data_and_contact);
  assert.deepEqual(v3.member_adult_attestation, v2.member_adult_attestation);
  assert.deepEqual(v2.media, v1.media);
  assert.match(v1.media.en, /^I agree that HOEP may use photos or video that include me or the minors/);
});

test("registration records sms and newsletter consents (append-only rows) and validates them", () => {
  const src = readFileSync("src/lib/patients/create.ts", "utf8");
  assert.ok(src.includes('{ type: "sms", granted: v.consentSms }') && src.includes('{ type: "newsletter", granted: v.consentNewsletter }'));
  assert.ok(src.includes('field: "consentSms"') && src.includes('field: "consentNewsletter"'));
});

test("event notices: quotes always, recording line only for recorded events with the toggle (wired in the event page)", () => {
  assert.match(eventNotices.quotes.en, /without names/);
  assert.match(eventNotices.recorded.en, /recorded and streamed/);
  assert.match(eventNotices.recordedWithCaptions.en, /live English and Spanish captions/);
  const page = readFileSync("src/app/(public)/events/[slug]/page.tsx", "utf8");
  assert.ok(page.includes('event.isRecorded && (await isFeatureEnabled("recordings"))'));
  const form = readFileSync("src/components/rsvp/RsvpModal.tsx", "utf8");
  assert.ok(form.includes("notices.recorded") && form.includes("eventNotices.quotes"));
});

test("only canEditEvents holders can set the recorded flag (event routes are gated)", () => {
  for (const f of ["src/app/api/admin/events/route.ts", "src/app/api/admin/events/[id]/route.ts"]) {
    assert.ok(readFileSync(f, "utf8").includes('requirePermission("canEditEvents")'), f);
  }
});
