import { open, seal } from "./keys";

/**
 * The email the person typed on /sign-in, carried to /api/auth/login in a short-lived ENCRYPTED httpOnly cookie, never in
 * a URL (URLs end up in logs, history and referrers). The login route reads it, passes it to Auth0 as login_hint and clears it.
 */
export const HINT_COOKIE = "hoep_signin_hint";
export const HINT_TTL_SECONDS = 10 * 60;
/** Only the login route ever needs it. */
export const HINT_PATH = "/api/auth/login";

export const hintCookieOptions = () => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: HINT_PATH,
  maxAge: HINT_TTL_SECONDS,
});

export const sealHint = (email: string, now = Date.now()): string => seal(JSON.stringify({ e: email, x: now + HINT_TTL_SECONDS * 1000 }));

export function openHint(value: string | undefined, now = Date.now()): string | null {
  const plain = open(value);
  if (!plain) return null;
  try {
    const { e, x } = JSON.parse(plain) as { e?: unknown; x?: unknown };
    return typeof e === "string" && e.includes("@") && typeof x === "number" && x > now ? e : null;
  } catch {
    return null;
  }
}
