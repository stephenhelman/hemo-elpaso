/**
 * "Board sign in" on /sign-in. PURE. Someone who comes through that link and picks a personal account is refused at the
 * callback: no session is made, so the account is never linked to a family record, and they are told why. This is only
 * about the link's intent; who may open /admin is still decided per request (lib/identity/rules.ts).
 */
import { isOrgIdentity, providerOf } from "@/lib/identity/rules";

export const BOARD_LOGIN_HREF = "/api/auth/login?board=1";
/** Kept in Auth0's signed login state from the board link to the callback. */
export const BOARD_STATE = "boardSignIn";
export const BOARD_REFUSED_PATH = "/access-denied?reason=board";

export function boardSignInRefused(
  state: Record<string, unknown> | null | undefined,
  user: { sub?: unknown; email?: unknown; email_verified?: unknown },
  domain: string,
): boolean {
  if (state?.[BOARD_STATE] !== true) return false;
  return !isOrgIdentity({ provider: providerOf(String(user.sub ?? "")), email: String(user.email ?? ""), emailVerified: user.email_verified === true }, domain);
}
