/**
 * Sign-in gate settings, all from env with safe defaults. PURE (reads the env object it is given).
 *   SIGNIN_GATE_MODE         observe (default: every code is sent, the outcome the gate WOULD give is logged) | enforce (drops)
 *   SIGNIN_GATE_SECRET       bearer secret the Auth0 Action sends (constant-time compared)
 *   SIGNIN_HMAC_KEY          keys the hashes of emails and network addresses (NOT AUTH0_SECRET)
 *   SIGNIN_COOKIE_KEY        64 hex chars; encrypts the short-lived email hint cookie
 *   SIGNIN_CAP_KNOWN_DAILY / SIGNIN_CAP_PASS_DAILY      sends per 24h across everyone (tune to the Resend plan)
 *   SIGNIN_KNOWN_PER_HOUR / _PER_DAY, SIGNIN_PASS_PER_HOUR / _PER_DAY   per address
 *   SIGNIN_PASS_IP_PER_HOUR / SIGNIN_PASS_ADDR_PER_HOUR  passes issued per network address / per email address
 *   SIGNIN_SOCIAL_PROVIDERS  Auth0 connections that get a button on /sign-in (default google-oauth2)
 */
export type GateMode = "observe" | "enforce";
type Env = Record<string, string | undefined>;

export const gateMode = (env: Env = process.env): GateMode => (env.SIGNIN_GATE_MODE?.trim().toLowerCase() === "enforce" ? "enforce" : "observe");

const int = (v: string | undefined, d: number) => {
  const n = Number.parseInt(v ?? "", 10);
  return Number.isFinite(n) && n >= 0 ? n : d;
};

export const PASS_MINUTES = 15;
export const PASS_SENDS = 3;

export function signinLimits(env: Env = process.env) {
  return {
    capKnownDaily: int(env.SIGNIN_CAP_KNOWN_DAILY, 300),
    capPassDaily: int(env.SIGNIN_CAP_PASS_DAILY, 100),
    knownPerHour: int(env.SIGNIN_KNOWN_PER_HOUR, 3),
    knownPerDay: int(env.SIGNIN_KNOWN_PER_DAY, 5),
    passPerHour: int(env.SIGNIN_PASS_PER_HOUR, 5),
    passPerDay: int(env.SIGNIN_PASS_PER_DAY, 10),
    passIpPerHour: int(env.SIGNIN_PASS_IP_PER_HOUR, 10),
    passAddrPerHour: int(env.SIGNIN_PASS_ADDR_PER_HOUR, 5),
  };
}
export type SigninLimits = ReturnType<typeof signinLimits>;

export const SOCIAL_PROVIDERS = ["google-oauth2", "apple", "facebook"] as const;
export type SocialProvider = (typeof SOCIAL_PROVIDERS)[number];

/** Only providers actually enabled in Auth0 get a button. Unknown names are ignored; empty/missing = Google only. */
export function socialProviders(env: Env = process.env): SocialProvider[] {
  const wanted = (env.SIGNIN_SOCIAL_PROVIDERS ?? "").split(",").map((s) => s.trim());
  const list = SOCIAL_PROVIDERS.filter((p) => wanted.includes(p));
  return list.length ? list : ["google-oauth2"];
}
