/**
 * Server errors reach board screens as short CODES; the screen words them in the reader's language. PURE.
 *
 *   server:  return NextResponse.json({ error: "not_found" }, { status: 404 })
 *   screen:  toast.error(errorText(locale, data.error, MY_ERRORS[locale]))
 *
 * A screen's own codes go in its own list; the ones every screen shares are here. Anything unknown (including an old
 * English sentence) is worded as the general message, so an English server message never reaches a Spanish screen.
 */
import type { BoardLang } from "./language";

export const COMMON_ERRORS: Record<BoardLang, Record<string, string>> = {
  en: {
    unauthorized: "You are not signed in. Reload the page and sign in.",
    forbidden: "You don’t have permission to do that.",
    not_found: "That record wasn’t found. Reload the page.",
    bad_request: "Something is missing. Reload the page and try again.",
    bad_language: "Choose Spanish or English.",
    network: "The website couldn’t be reached. Check your connection.",
    generic: "Something went wrong.",
  },
  es: {
    unauthorized: "No ha iniciado sesión. Recargue la página e inicie sesión.",
    forbidden: "No tiene permiso para hacer eso.",
    not_found: "No se encontró ese registro. Recargue la página.",
    bad_request: "Falta algo. Recargue la página e intente de nuevo.",
    bad_language: "Elija español o inglés.",
    network: "No se pudo comunicar con el sitio web. Revise su conexión.",
    generic: "Algo salió mal.",
  },
};

export function errorText(locale: BoardLang, code: unknown, own: Record<string, string> = {}, fallback?: string): string {
  const pick = (list: Record<string, string>) => (typeof code === "string" && Object.prototype.hasOwnProperty.call(list, code) ? list[code] : undefined);
  return pick(own) ?? pick(COMMON_ERRORS[locale]) ?? fallback ?? COMMON_ERRORS[locale].generic;
}
