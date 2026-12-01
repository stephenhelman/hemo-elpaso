/**
 * What /api/auth/login adds to the Auth0 request. Only whitelisted values: nothing from the query or a cookie is
 * passed through as it came. PURE.
 *   prompt=login   re-authenticate ("Sign in with a different account" on /access-denied)
 *   ui_locales     the sign-in page in the language of this browser's locale cookie. Without a cookie it is left out
 *                  and Auth0 chooses. A language must also be enabled in the tenant (docs/overhaul/AUTH0_PRODUCTION.md).
 */
import { asLang } from "@/lib/board/language";

export function loginAuthParams(prompt: string | null, localeCookie: string | undefined): Record<string, string> {
  const lang = asLang(localeCookie);
  return { ...(prompt === "login" ? { prompt: "login" } : {}), ...(lang ? { ui_locales: lang } : {}) };
}
