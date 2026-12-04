/**
 * The board side stays bilingual. Run: npm run check:board-i18n   (offline: reads source files only)
 *  - no NEW English-only text on board pages, components or admin APIs. What is still English is listed in
 *    board-i18n-baseline.json, which only ever shrinks: after translating something, npm run board-i18n:prune
 *  - Spanish that exists is shown: no screen reads the .en side of a pair, or formats a date in English
 *  - every admin page takes its language from lib/board/locale.ts, never the cookie alone
 *  - every English entry has its Spanish, and board Spanish uses the agreed words (translation/terms.ts)
 *  - the resolver, the error-code words, and the sign-in page's language
 *  - the shared dialog and buttons, and the admin error page, in both languages
 */
import "./_react-global";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createElement as h, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { boardFiles, englishOnly } from "./board-i18n-scan";
import { baselineDiff, readBaseline } from "./board-i18n-baseline";
import { resolveBoardLocale } from "../src/lib/board/language";
import { COMMON_ERRORS, errorText } from "../src/lib/board/errors";
import { formatNumericDate, formatShortDate } from "../src/lib/datetime";
import { loginAuthParams } from "../src/lib/auth0-login-params";
import BoardLocaleProvider from "../src/components/admin/BoardLocaleProvider";
import PrintButton from "../src/components/admin/PrintButton";
import ConfirmModal from "../src/components/ui/ConfirmModal";
import ExportButton from "../src/components/ui/ExportButton";
import AdminError from "../src/app/admin/error";
import { adminAttendanceBreakdownTranslation, adminAttendanceTableTranslation } from "../src/translation/adminPages";

const files = boardFiles();
const source = new Map(files.map((f) => [f, readFileSync(f, "utf8")]));
const parse = (f: string, s: string) => ts.createSourceFile(f, s, ts.ScriptTarget.Latest, true, f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);

test("no new English-only text on the board side", () => {
  const { added } = baselineDiff(files.flatMap((f) => englishOnly(f, source.get(f))), readBaseline());
  assert.deepEqual(added, [], "Put these in a translation (English and Spanish), or see the header of this file:\n" + added.join("\n"));
});

test("the list of what is still English holds nothing already translated", () => {
  const { stale } = baselineDiff(files.flatMap((f) => englishOnly(f, source.get(f))), readBaseline());
  assert.deepEqual(stale, [], "Translated or removed: run npm run board-i18n:prune\n" + stale.join("\n"));
});

test("the scan itself sees English, and passes pairs", () => {
  const found = (code: string) => englishOnly("x.tsx", code).map((f) => f.text);
  assert.deepEqual(found(`export const A = () => <div title="Save changes"><p>Hello there</p></div>;`), ["Save changes", "Hello there"]);
  assert.deepEqual(found(`toast.error("Could not save"); setError(x ?? "Try again");`), ["Could not save", "Try again"]);
  assert.deepEqual(found(`const statusLabel = { pending: "Waiting now" };`), ["Waiting now"]);
  assert.deepEqual(found(`const T = { en: { title: "Phone line" }, es: { title: "Línea" } }; const x = <p>{locale === "es" ? "Hola amigo" : "Hello friend"}</p>;`), []);
});

test("Spanish that exists is shown: no .en read, no English-only dates", () => {
  const bad: string[] = [];
  for (const [f, s] of Array.from(source)) {
    s.split("\n").forEach((line, i) => {
      const forced = /\]\??\.en\b/.test(line) || /(TEXT|Text|LABELS?|Labels?)(\.\w+)?\??\.en\b/.test(line) || /\bformat\w*\([^()]*,\s*"en"\s*[,)]/.test(line);
      // a locale tag written by hand: dates and numbers go through lib/datetime.ts, which takes the language
      const englishDate = /"(en-US|es-US|es-MX)"/.test(line) || /toLocale(Date|Time)?String\(/.test(line);
      if (forced || englishDate) bad.push(`${f}:${i + 1}  ${line.trim()}`);
    });
    (function visit(n: ts.Node) {
      // these default to English when the language is left out
      if (ts.isCallExpression(n) && /^format(EventDate|EventTime|EventDateTime|ShortDate)$/.test(n.expression.getText()) && n.arguments.length < 2) bad.push(`${f}: ${n.getText()} has no language`);
      ts.forEachChild(n, visit);
    })(parse(f, s));
  }
  assert.deepEqual(bad, [], bad.join("\n"));
});

test("admin pages take their language from getBoardLocale, not the cookie", () => {
  for (const [f, s] of Array.from(source)) if (f.startsWith("src/app/admin/")) assert.ok(!s.includes("getLocaleCookie"), f);
  assert.match(source.get("src/app/admin/layout.tsx")!, /await getBoardLocale\(admin\)/);
});

/** Spanish board text lives in these files and in board files' own dictionaries. */
const SPANISH_FILES = [
  ...["adminPages", "adminPatients", "adminSettings", "adminSidebar", "boardCommon", "boardRoles", "dialer", "myPhone", "phoneMenu", "phoneMenuEdit", "phoneMenuReview", "roleAddresses", "languageQuestion", "door"].map((n) => `src/translation/${n}.ts`),
  "src/lib/permission-catalog.ts", "src/lib/permission-rules.ts", "src/lib/features/registry.ts", "src/lib/email-routing/definitions.ts",
  "src/lib/phone/notify.ts", "src/lib/phone/prompts.ts", "src/lib/phone/definitions.ts", "src/lib/phone/menu/version-one.ts", "src/lib/phone/menu/notify.ts", "src/lib/identity/settings.ts", "src/lib/identity/merge-notice.ts",
  "src/messages/BoardRoleAssigned.tsx", ...files,
];
/** Words the board replaced (docs/overhaul/ES_GLOSSARY.md). */
const REPLACED: [RegExp, string][] = [
  [/\boficial(es)?\b/i, "directivo"], [/reservaci[oó]n/i, "confirmación"], [/Comunicando/, "Conectando"],
  [/registro de auditor[ií]a/i, "historial de actividad"], [/registros? de entrada/i, "llegada"], [/\bborr(ar|ado|ada|en|an)\b/i, "eliminar"], [/\bMedica\b/, "Médica"],
];

test("every English entry has its Spanish", () => {
  const missing: string[] = [];
  for (const f of Array.from(new Set(SPANISH_FILES))) {
    const sf = parse(f, readFileSync(f, "utf8"));
    const keys = (o: ts.ObjectLiteralExpression) => new Map(o.properties.filter(ts.isPropertyAssignment).map((p) => [p.name.getText(sf).replace(/["']/g, ""), p.initializer]));
    const compare = (en: ts.Expression, es: ts.Expression, at: string) => {
      if (ts.isAsExpression(en)) en = en.expression;
      if (ts.isAsExpression(es)) es = es.expression;
      if (!ts.isObjectLiteralExpression(en) || !ts.isObjectLiteralExpression(es)) return;
      const there = keys(es);
      for (const [k, v] of Array.from(keys(en))) there.has(k) ? compare(v, there.get(k)!, `${at}.${k}`) : missing.push(`${f}: ${at}.${k}`);
    };
    (function visit(n: ts.Node) {
      if (ts.isObjectLiteralExpression(n)) { const m = keys(n); if (m.has("en") && m.has("es")) compare(m.get("en")!, m.get("es")!, "es"); }
      ts.forEachChild(n, visit);
    })(sf);
  }
  assert.deepEqual(missing, []);
});

test("board Spanish uses the agreed words", () => {
  const bad: string[] = [];
  for (const f of Array.from(new Set(SPANISH_FILES))) {
    const sf = parse(f, readFileSync(f, "utf8"));
    (function visit(n: ts.Node) {
      // strings only: comments may name the old word
      if (ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n) || ts.isJsxText(n)) {
        for (const [old, use] of REPLACED) if (old.test(n.text)) bad.push(`${f}: use “${use}” in: ${n.text.slice(0, 100)}`);
      }
      ts.forEachChild(n, visit);
    })(sf);
  }
  assert.deepEqual(bad, [], bad.join("\n"));
});

test("the language: saved choice, then the cookie, then English", () => {
  assert.equal(resolveBoardLocale("es", "en"), "es");
  assert.equal(resolveBoardLocale("en", "es"), "en");
  assert.equal(resolveBoardLocale(null, "es"), "es");
  assert.equal(resolveBoardLocale(undefined, undefined), "en");
  assert.equal(resolveBoardLocale("fr", "de"), "en", "anything else is ignored");
});

test("error codes are worded in the reader's language, and unknown text never shows through", () => {
  assert.deepEqual(Object.keys(COMMON_ERRORS.es).sort(), Object.keys(COMMON_ERRORS.en).sort());
  assert.equal(errorText("es", "not_found"), COMMON_ERRORS.es.not_found);
  assert.equal(errorText("es", "mine", { mine: "Lo mío" }), "Lo mío");
  for (const unknown of ["Something in English", undefined, 500, "toString"]) assert.equal(errorText("es", unknown), COMMON_ERRORS.es.generic);
  assert.equal(errorText("es", "x", {}, "Otro"), "Otro");
});

test("dates follow the language, in El Paso time", () => {
  const when = "2026-01-05T03:00:00Z"; // still January 4 in El Paso
  assert.equal(formatNumericDate(when, "en"), "1/4/2026");
  assert.match(formatShortDate(when, "es"), /^4 de ene\.? de 2026$|^4 ene\.? 2026$|^ene\.? 4,? 2026$/);
  assert.notEqual(formatShortDate(when, "es"), formatShortDate(when, "en"));
});

test("what someone attended as is a “tipo”; “cargo” is a board position", () => {
  const table = adminAttendanceTableTranslation.es;
  assert.equal(table.tableHeaders.role, "Tipo");
  assert.equal(table.exportHeaders[5], "Tipo");
  for (const s of [table.allRoles, adminAttendanceBreakdownTranslation.es.title, adminAttendanceBreakdownTranslation.es.breakdownNote]) assert.ok(/tipo/.test(s) && !/cargo/i.test(s), s);
});

test("sign-in: the page's language comes from the cookie, and only known values are sent", () => {
  assert.deepEqual(loginAuthParams(null, "es"), { ui_locales: "es" });
  assert.deepEqual(loginAuthParams("login", "en"), { prompt: "login", ui_locales: "en" });
  assert.deepEqual(loginAuthParams(null, undefined), {}, "no cookie: Auth0 chooses");
  for (const bad of ["fr", "es es-MX", "es&screen_hint=signup", ""]) assert.deepEqual(loginAuthParams(null, bad), {}, bad);
  for (const bad of ["none", "consent", "login consent"]) assert.deepEqual(loginAuthParams(bad, undefined), {}, bad);
});

test("shared dialog and buttons, and the error page, in both languages", () => {
  const render = (lang: "en" | "es", child: ReactElement) => renderToStaticMarkup(h(BoardLocaleProvider, { locale: lang, saved: lang, children: child }));
  const failure = Object.assign(new Error("Patient Jane Example has no phone"), { digest: "abc123" });
  const screens: [ReactElement, string[], string[]][] = [
    [h(ConfirmModal, { isOpen: true, onClose() {}, onConfirm() {}, title: "T", message: "M" }), ["Confirm", "Cancel"], ["Confirmar", "Cancelar"]],
    [h(ConfirmModal, { isOpen: true, onClose() {}, onConfirm() {}, title: "T", message: "M", loading: true }), ["Processing..."], ["Procesando..."]],
    [h(ExportButton, { filename: "x.csv" }), ["Export CSV"], ["Exportar CSV"]],
    [h(PrintButton), ["Print"], ["Imprimir"]],
    [h(AdminError, { error: failure, reset() {} }), ["Something went wrong", "Try again", "Go to the dashboard", "abc123"], ["Algo salió mal", "Intentar de nuevo", "Ir al panel", "abc123"]],
  ];
  for (const [screen, en, es] of screens) {
    for (const [lang, words] of [["en", en], ["es", es]] as const) {
      const html = render(lang, screen);
      for (const w of words) assert.ok(html.includes(w), `${lang}: ${w}`);
      assert.ok(!html.includes("Jane"), "an error's message is never shown");
    }
  }
  assert.ok(render("es", h(ConfirmModal, { isOpen: true, onClose() {}, onConfirm() {}, title: "T", message: "M", confirmText: "Quitar" })).includes("Quitar"), "a screen's own word wins");
});
