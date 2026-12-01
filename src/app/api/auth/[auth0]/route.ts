import { NextRequest, NextResponse } from "next/server";
import type { HandlerError } from "@auth0/nextjs-auth0";
import { handleAuth, handleLogin } from "@/lib/auth0";
import { loginAuthParams } from "@/lib/auth0-login-params";

/**
 * Auth0 handlers with a friendlier failure mode: when the Post-Login Action
 * denies a login (error=access_denied) the SDK's callback handler throws and
 * Next returns a bare 400. Redirect those to /access-denied instead.
 */
export const GET = handleAuth({
  // ?prompt=login forces Auth0 to re-authenticate, and the locale cookie picks
  // the sign-in page's language (lib/auth0-login-params.ts: whitelisted only).
  login: (req: NextRequest, ctx: { params: Record<string, string | string[]> }) =>
    handleLogin(req, ctx, {
      authorizationParams: loginAuthParams(req.nextUrl.searchParams.get("prompt"), req.cookies.get("locale")?.value),
    }),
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
