/**
 * Finds English-only text on the board side, from the TypeScript syntax tree. Used by check-board-i18n.ts.
 *
 * "English-only" = a visible string that is not part of an English/Spanish pair: not inside { en, es }, not an
 * `es ? … : …` choice, not a fooEn/fooEs value. It looks at page text, labelling attributes, toasts and dialogs,
 * error messages, text-like object properties, and English label lists. It is a guard, not a proof: text built in
 * unusual ways can slip past, so a new board screen still needs a look in Spanish.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

const walk = (path: string): string[] =>
  statSync(path).isDirectory() ? readdirSync(path).flatMap((n) => walk(join(path, n))) : /\.tsx?$/.test(path) ? [path] : [];

/** Everything a board member sees or receives an error from. Add a new board folder here. */
export const BOARD_PATHS = [
  "src/app/admin", "src/app/api/admin", "src/components/admin", "src/components/dialer", "src/lib/board",
  "src/components/layout/AdminMobileNav.tsx", "src/components/layout/UserMenu.tsx",
  "src/components/ui/ConfirmModal.tsx", "src/components/ui/ExportButton.tsx", "src/components/ui/dialog.tsx", "src/lib/auth0-login-params.ts",
  "src/components/form/BilingualInput.tsx", "src/hooks/useConfirm.tsx", "src/hooks/useTranslation.ts",
  "src/lib/rsvp/request-rules.ts", "src/lib/invitations/removal.ts", "src/lib/invitations/report.ts", "src/lib/identity/merge-plan.ts",
];
export const boardFiles = (): string[] => BOARD_PATHS.flatMap(walk).sort();

const UI_ATTRIBUTE = new Set(["placeholder", "title", "alt", "label", "aria-label", "description", "message", "confirmText", "cancelText", "confirmLabel", "cancelLabel", "heading", "subtitle", "emptyMessage", "text", "hint", "helpText", "buttonText", "searchPlaceholder", "header", "sublabel", "tooltip"]);
const UI_PROPERTY = new Set(["label", "title", "message", "description", "header", "heading", "subtitle", "placeholder", "text", "confirmText", "cancelText", "error", "success", "loading", "hint", "note", "confirmLabel", "subject", "name", "desc", "help"]);
const MESSAGE_CALL = /^(toast(\.(success|error|loading|custom))?|confirm|alert|window\.confirm|window\.alert|window\.prompt|prompt|set[A-Z]\w*(Error|Message|Msg|Notice|Status|Result)|setError|setMessage|setNotice|new Error)$/;
const LABEL_LIST = /(LABELS?|Labels?|labels?|TEXT|Text|STATUS|Status|REASONS?|Reasons?|MESSAGES?|^WHY)(_[A-Z]+)*$/;
const hasWords = (s: string) => /[A-Za-zÁÉÍÓÚÑáéíóúñ]{2,}/.test(s);
const looksLikeCode = (s: string) => /^[a-z0-9_./:#?=&%{}[\]-]+$/.test(s) || /^[A-Z0-9_]+$/.test(s) || /^(\/|https?:|#[0-9a-fA-F]{3,8}$)/.test(s) || /^[a-z]+[A-Z]\w*$/.test(s);
const looksLikeClasses = (s: string) => /(^|\s)(flex|grid|text-|bg-|px-|py-|p-|m[trblxy]?-|w-|h-|rounded|border|gap-|items-|justify-|font-|space-|hover:|sm:|md:|lg:|absolute|relative|fixed|hidden|block|inline)/.test(s);

export interface Found { file: string; text: string; line: number }

export function englishOnly(file: string, source = readFileSync(file, "utf8")): Found[] {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const out: Found[] = [];
  const seen = new Set<string>();
  const paired = (node: ts.Node): boolean => {
    for (let p: ts.Node | undefined = node; p; p = p.parent) {
      if (ts.isPropertyAssignment(p) && /^["']?(en|es)["']?$/.test(p.name.getText(sf)) && ts.isObjectLiteralExpression(p.parent)) {
        const keys = p.parent.properties.map((q) => q.name?.getText(sf).replace(/["']/g, ""));
        if (keys.includes("en") && keys.includes("es")) return true;
      }
      if (p.parent && ts.isConditionalExpression(p.parent) && p.parent.condition !== p && /\bes\b|isEs|isSpanish|["']es["']|["']en["']/.test(p.parent.condition.getText(sf))) return true;
      if ((ts.isPropertyAssignment(p) || ts.isJsxAttribute(p)) && /(En|Es)$/.test(p.name.getText(sf))) return true;
    }
    return false;
  };
  const add = (node: ts.Node, raw: string, isPageText: boolean) => {
    const text = raw.replace(/\s+/g, " ").trim();
    if (!text || !hasWords(text) || (!isPageText && (looksLikeCode(text) || looksLikeClasses(text))) || paired(node)) return;
    const key = `${node.pos}:${text}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ file, text, line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1 });
  };
  const literal = (n: ts.Node): string | null =>
    ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) ? n.text
      : ts.isTemplateExpression(n) ? n.head.text + n.templateSpans.map((s) => "{…}" + s.literal.text).join("") : null;
  /** Every string an expression can evaluate to through ?:, ||, ??, && and +. */
  const leaves = (n: ts.Node | undefined, use: (node: ts.Node, text: string) => void): void => {
    if (!n) return;
    const s = literal(n);
    if (s !== null) return use(n, s);
    if (ts.isConditionalExpression(n)) { leaves(n.whenTrue, use); leaves(n.whenFalse, use); }
    else if (ts.isParenthesizedExpression(n)) leaves(n.expression, use);
    else if (ts.isBinaryExpression(n)) {
      const op = n.operatorToken.kind;
      if (op === ts.SyntaxKind.AmpersandAmpersandToken) leaves(n.right, use);
      else if ([ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.PlusToken].includes(op)) { leaves(n.left, use); leaves(n.right, use); }
    }
  };
  const visit = (n: ts.Node): void => {
    if (ts.isJsxText(n)) add(n, n.text, true);
    else if (ts.isJsxExpression(n) && n.expression && (ts.isJsxElement(n.parent) || ts.isJsxFragment(n.parent))) leaves(n.expression, (m, s) => add(m, s, true));
    else if (ts.isJsxAttribute(n)) {
      const attr = n.name.getText(sf);
      if (UI_ATTRIBUTE.has(attr) && n.initializer) {
        if (ts.isStringLiteral(n.initializer)) add(n.initializer, n.initializer.text, false);
        else if (ts.isJsxExpression(n.initializer)) leaves(n.initializer.expression, (m, s) => add(m, s, false));
      }
    } else if (ts.isCallExpression(n) || ts.isNewExpression(n)) {
      const name = (ts.isNewExpression(n) ? "new " : "") + n.expression.getText(sf);
      if (MESSAGE_CALL.test(name) && n.arguments?.[0]) leaves(n.arguments[0], (m, s) => add(m, s, false));
    } else if (ts.isPropertyAssignment(n)) {
      const key = n.name.getText(sf).replace(/["']/g, "");
      if (UI_PROPERTY.has(key)) leaves(n.initializer, (m, s) => add(m, s, false));
    } else if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && LABEL_LIST.test(n.name.text) && n.initializer && ts.isObjectLiteralExpression(n.initializer)) {
      for (const p of n.initializer.properties) if (ts.isPropertyAssignment(p)) leaves(p.initializer, (m, s) => add(m, s, false));
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}
