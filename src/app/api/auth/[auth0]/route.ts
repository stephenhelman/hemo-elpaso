import { NextRequest, NextResponse } from "next/server";
import type { HandlerError } from "@auth0/nextjs-auth0";
import { handleAuth, handleLogin } from "@/lib/auth0";
import { loginAuthParams } from "@/lib/auth0-login-params";
import { HINT_COOKIE, hintCookieOptions, openHint } from "@/lib/signin/hint";
import { socialProviders } from "@/lib/signin/config";

/**
 * Auth0 handlers with a friendlier failure mode: when the Post-Login Action
 * denies a login (error=access_denied) the SDK's callback handler throws and
 * Next returns a bare 400. Redirect those to /access-denied instead.
 */
export const GET = handleAuth({
  // ?prompt=login forces Auth0 to re-authenticate, and the locale cookie picks
  // the sign-in page's language (lib/auth0-login-params.ts: whitelisted only).
  login: async (req: NextRequest, ctx: { params: Record<string, string | string[]> }) => {
    // The email typed on /sign-in arrives ONLY in the encrypted httpOnly cookie (never the query), and is used once.
    const hasHint = req.cookies.has(HINT_COOKIE);
    const res = await handleLogin(req, ctx, {
      authorizationParams: loginAuthParams(req.nextUrl.searchParams.get("prompt"), req.cookies.get("locale")?.value, {
        connection: req.nextUrl.searchParams.get("connection"),
        hintEmail: openHint(req.cookies.get(HINT_COOKIE)?.value),
        socialAllowed: socialProviders(),
      }),
    });
    if (!hasHint) return res;
    const out = new NextResponse(res.body, res); // headers of the SDK's redirect, kept; add the cookie clearing
    out.cookies.set(HINT_COOKIE, "", { ...hintCookieOptions(), maxAge: 0 });
    return out;
  },
  onError(req: NextRequest, error: HandlerError) {
    const { pathname, searchParams } = req.nextUrl;
    if (!pathname.endsWith("/callback")) return; // keep default behavior

    const code = searchParams.get("error");
    const denied =
      code === "access_denied" ||
      (error.message ?? "").includes("access_denied");

    // Log without PII: no email, no query string, no error_description.
    console.error("Auth0 callback error", {
      code: code ?? "none",
      name: error.name,
      status: error.status,
    });

    const base = process.env.AUTH0_BASE_URL || req.url;
    const target = new URL("/access-denied", base);
    if (!denied) target.searchParams.set("reason", "error");
    return NextResponse.redirect(target);
  },
});
