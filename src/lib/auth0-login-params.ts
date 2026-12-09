/**
 * What /api/auth/login adds to the Auth0 request. Only whitelisted values: nothing from the query or a cookie is
 * passed through as it came. PURE.
 *   prompt=login   re-authenticate ("Sign in with a different account" on /access-denied)
 *   connection     a social button on /sign-in (whitelist: lib/signin/config.ts socialProviders), or "email" with login_hint from the hint cookie
 *   ui_locales     the sign-in page in the language of this browser's locale cookie. Without a cookie it is left out
 *                  and Auth0 chooses. A language must also be enabled in the tenant (docs/overhaul/AUTH0_PRODUCTION.md).
 */
import { asLang } from "@/lib/board/language";

export function loginAuthParams(
  prompt: string | null,
  localeCookie: string | undefined,
  extra: { connection?: string | null; hintEmail?: string | null; socialAllowed?: readonly string[] } = {},
): Record<string, string> {
  const lang = asLang(localeCookie);
  // A social button names its connection; only providers enabled for the site are honored (never "email" from the query).
  // The email code path comes ONLY from the decrypted hint cookie, never from a URL. A button wins over a stale hint.
  const social = extra.connection && extra.socialAllowed?.includes(extra.connection) ? extra.connection : null;
  const hint = !social && extra.hintEmail && extra.hintEmail.length <= 254 && extra.hintEmail.includes("@") ? extra.hintEmail : null;
  return {
    ...(prompt === "login" ? { prompt: "login" } : {}),
    ...(lang ? { ui_locales: lang } : {}),
    ...(social ? { connection: social } : {}),
    ...(hint ? { connection: "email", login_hint: hint } : {}),
  };
}
