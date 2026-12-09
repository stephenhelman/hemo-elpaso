/**
 * Header account button and menu. Run: npm run check:nav   (pure, no DB, no browser)
 * Covers the four session types: signed out, family, board, admin@ (board mode, no household), each in English and
 * Spanish, plus the desktop-vs-mobile placement of the sign-in button and the toggle-dependent label.
 * Also the language switchers: public and admin show the same thing (the CURRENT language, named action) and can't
 * drift apart.
 */
import "./_react-global";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createElement as h, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext, type AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";
import LanguageSwitcher from "../src/components/LanguageSwitcher";
import ServerLanguageSwitcher from "../src/components/ServerLanguageSwitcher";
import { LanguageProvider } from "../src/context/LanguageContext";
import { accountLinks, parseAccess, signInHref, signInLabel, type AccountState } from "../src/lib/nav/account";
import { accessHeaders } from "../src/lib/identity/access";
import { AccountMenuItems, SignInLink } from "../src/components/layout/UserMenu";

const FAMILY: AccountState = { mode: "family", hasHousehold: true };
const BOARD_HH: AccountState = { mode: "board", hasHousehold: true };
const BOARD_ONLY: AccountState = { mode: "board", hasHousehold: false };
const ADMIN: AccountState = { mode: "board", hasHousehold: false }; // admin@: board mode, never a household
const user = { name: "Pat Example", email: "pat@example.org" };
const menu = (access: AccountState, lang: "en" | "es" = "en") => renderToStaticMarkup(h(AccountMenuItems, { lang, user, access }));

test("link model: board -> Board (+ My household if linked); family -> My household only; unknown -> nothing", () => {
  assert.deepEqual(accountLinks(BOARD_HH).map((l) => l.key), ["board", "household"]);
  assert.deepEqual(accountLinks(BOARD_ONLY).map((l) => l.key), ["board"]);
  assert.deepEqual(accountLinks(ADMIN).map((l) => l.key), ["board"]);
  assert.deepEqual(accountLinks(FAMILY), [{ key: "household", href: "/portal" }]);
  assert.deepEqual(accountLinks({ mode: "family", hasHousehold: false }).map((l) => l.key), ["household"]);
  assert.deepEqual(accountLinks({ mode: "none", hasHousehold: false }).map((l) => l.key), ["household"]);
  assert.deepEqual(accountLinks({ mode: null, hasHousehold: false }), [], "no link flashes before the server answers");
  for (const m of ["family", "none", null] as const) assert.ok(!accountLinks({ mode: m, hasHousehold: true }).some((l) => l.key === "board"), `${m} never sees Board`);
});

test("family session: the menu has no board link and no Admin Dashboard text, in both languages", () => {
  for (const lang of ["en", "es"] as const) {
    const html = menu(FAMILY, lang);
    assert.ok(!html.includes("/admin"), "no /admin href");
    assert.ok(!/Admin Dashboard|Panel de administración|>Board<|>Junta</.test(html));
    assert.ok(html.includes('href="/portal"'));
    assert.ok(html.includes(lang === "en" ? "My household" : "Mi hogar"));
    assert.ok(html.includes("/api/auth/logout"));
  }
});
test("board session: Board link, and My household only when a household is linked", () => {
  const withHh = menu(BOARD_HH);
  assert.ok(withHh.includes('href="/admin/dashboard"') && withHh.includes(">Board<") && withHh.includes('href="/portal"') && withHh.includes("My household"));
  assert.ok(menu(BOARD_HH, "es").includes(">Junta<") && menu(BOARD_HH, "es").includes("Mi hogar"));
  const boardOnly = menu(BOARD_ONLY);
  assert.ok(boardOnly.includes('href="/admin/dashboard"') && !boardOnly.includes("/portal") && !boardOnly.includes("My household"));
});
test("admin@ session: Board only (it never has a household)", () => {
  const html = menu(ADMIN);
  assert.ok(html.includes(">Board<") && !html.includes("My household") && !html.includes("/portal"));
});
test("unknown mode (before the answer arrives) shows only Log out", () => {
  const html = menu({ mode: null, hasHousehold: false });
  assert.ok(!html.includes("/admin") && !html.includes("/portal") && html.includes("/api/auth/logout"));
});

test("signed out: the label is just Login / Iniciar sesión whatever the toggle; the destination follows it", () => {
  assert.equal(signInLabel("en"), "Login");
  assert.equal(signInLabel("es"), "Iniciar sesión");
  assert.equal(signInHref(false), "/api/auth/login?returnTo=/admin");
  assert.equal(signInHref(true), "/sign-in?returnTo=%2Fportal", "families: our own sign-in page, not Auth0's");
});
test("signed out: desktop button is hidden below lg; the mobile one is hidden at lg and up (never both on screen)", () => {
  const d = renderToStaticMarkup(h(SignInLink, { lang: "en", familyPortal: false, variant: "desktop" }));
  const m = renderToStaticMarkup(h(SignInLink, { lang: "en", familyPortal: false, variant: "mobile" }));
  assert.ok(/class="hidden lg:inline-flex /.test(d) && d.includes(">Login<") && d.includes('href="/api/auth/login?returnTo=/admin"'));
  assert.ok(/class="lg:hidden /.test(m) && m.includes(">Login<"));
  const on = renderToStaticMarkup(h(SignInLink, { lang: "es", familyPortal: true, variant: "desktop" }));
  assert.ok(on.includes("Iniciar sesión") && on.includes('href="/sign-in?returnTo=%2Fportal"'));
  assert.ok(renderToStaticMarkup(h(SignInLink, { lang: "en", familyPortal: true, variant: "desktop" })).includes(">Login<"));
});

test("access answer: headers for each session type, and how the menu parses them (never 'board' by accident)", () => {
  assert.deepEqual(accessHeaders({ mode: "board", hasHousehold: true }), { "x-hoep-mode": "board", "x-hoep-household": "1" });
  assert.deepEqual(parseAccess(200, "board", "1"), BOARD_HH);
  assert.deepEqual(parseAccess(200, "family", "1"), FAMILY);
  assert.deepEqual(parseAccess(200, "board", "0"), BOARD_ONLY);
  assert.equal(parseAccess(401, null, null), null, "signed out");
  assert.deepEqual(parseAccess(200, "garbage", "1"), { mode: "none", hasHousehold: true });
  assert.deepEqual(parseAccess(500, "board", "1"), { mode: "none", hasHousehold: false });
  assert.deepEqual(parseAccess(200, null, null), { mode: "none", hasHousehold: false });
});

// ── language switchers ──────────────────────────────────────────────────────────────────────────────────────────
const router = {} as AppRouterInstance; // rendering only: nothing navigates
const inApp = (child: ReactElement) => renderToStaticMarkup(h(AppRouterContext.Provider, { value: router }, child));
/** What a person sees and hears: the visible text, the accessible name and the tooltip. */
const reads = (html: string) => ({
  text: html.replace(/<[^>]+>/g, ""),
  label: /aria-label="([^"]*)"/.exec(html)?.[1],
  title: / title="([^"]*)"/.exec(html)?.[1],
});

test("public and admin language switchers show the CURRENT language and name the action, identically", () => {
  for (const [lang, action] of [["en", "Switch to Español"], ["es", "Cambiar a English"]] as const) {
    const expected = { text: lang, label: action, title: action };
    const all = {
      public: inApp(h(LanguageProvider, { initialLocale: lang, children: h(LanguageSwitcher) })),
      familyPage: inApp(h(ServerLanguageSwitcher, { currentLocale: lang })),
      adminDesktop: inApp(h(ServerLanguageSwitcher, { currentLocale: lang, tone: "dark", saveToRecord: true })),
      adminMobile: inApp(h(ServerLanguageSwitcher, { currentLocale: lang, saveToRecord: true })),
    };
    for (const [where, html] of Object.entries(all)) {
      assert.deepEqual(reads(html), expected, `${where}, ${lang}`);
      assert.match(html, /class="[^"]*\buppercase\b[^"]*">(en|es)</, `${where}: shown as EN / ES`);
    }
  }
});

test("neither switcher draws its own button or keeps its own copy of the language", () => {
  const src = (f: string) => readFileSync(`src/components/${f}`, "utf8");
  for (const [file, shown] of [["LanguageSwitcher.tsx", "locale"], ["ServerLanguageSwitcher.tsx", "currentLocale"]]) {
    assert.ok(src(file).includes(`<LanguageButton locale={${shown}}`), `${file} shows the page's language through LanguageButton`);
    assert.ok(!/<button|<Globe|aria-label|title=/.test(src(file)), `${file} adds nothing of its own`);
  }
  // an optimistic copy is what once showed the language being switched to, over a page still in the old one
  assert.ok(!/useState[^;\n]*(currentLocale|"en"|"es")/.test(src("ServerLanguageSwitcher.tsx")));
});

test("the admin switchers, desktop and mobile, save to the person's record", () => {
  for (const f of ["admin/AdminSidebar.tsx", "layout/AdminMobileNav.tsx"]) {
    const uses = readFileSync(`src/components/${f}`, "utf8").match(/<ServerLanguageSwitcher[^>]*>/g) ?? [];
    assert.equal(uses.length, 1, f);
    assert.match(uses[0], /currentLocale=\{locale\}[^>]*\bsaveToRecord\b/, f);
  }
  const saver = readFileSync("src/lib/board/language-client.ts", "utf8");
  assert.match(saver, /fetch\("\/api\/admin\/my-language", \{ method: "PUT"/);
});

