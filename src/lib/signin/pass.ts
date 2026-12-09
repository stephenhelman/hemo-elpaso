import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyTurnstile } from "@/lib/turnstile";
import { asLang } from "@/lib/board/language";
import { PASS_MINUTES, PASS_SENDS, signinLimits } from "./config";
import { HINT_COOKIE, hintCookieOptions, sealHint } from "./hint";
import { clientIp, hmacOf, normalizeAddress } from "./keys";
import { countSince, HOUR, logEvent } from "./events";
import { safeReturnTo } from "./return-to";

/**
 * POST /api/signin/pass: the sign-in page's "Email me a code".
 * Order: honeypot (fake success) -> address looks valid -> Turnstile -> per-IP and per-address limits -> upsert the pass
 * -> hint cookie -> the redirect to /api/auth/login. It never looks the address up: the answer is the same for a
 * household we know and one we don't. The email travels only in the encrypted httpOnly cookie, never in a URL.
 */
export async function handlePassRequest(req: NextRequest): Promise<NextResponse> {
  try {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== "object") return NextResponse.json({ error: "bad_request" }, { status: 400 });

    const email = normalizeAddress(body.email);
    const emailHmac = hmacOf("email", email || (typeof body.email === "string" ? body.email.trim().toLowerCase().slice(0, 254) : ""));
    const ipHash = hmacOf("ip", clientIp(req.headers));
    const returnTo = safeReturnTo(body.returnTo);
    const q = new URLSearchParams({ returnTo });
    if (body.prompt === "login") q.set("prompt", "login");
    const redirect = `/api/auth/login?${q}`;

    // A hidden field no person fills in. The bot is told it worked and gets nothing.
    if (typeof body.website === "string" && body.website.trim() !== "") {
      await logEvent("honeypot", emailHmac, ipHash);
      return NextResponse.json({ ok: true, redirect });
    }
    if (!email) return NextResponse.json({ error: "invalid_email" }, { status: 400 });

    if (!(await verifyTurnstile(body.turnstileToken))) {
      await logEvent("captcha_failed", emailHmac, ipHash);
      return NextResponse.json({ error: "captcha_failed" }, { status: 400 });
    }

    const lim = signinLimits();
    const [byIp, byAddr] = await Promise.all([
      countSince({ ipHash, outcomes: ["pass_issued"] }, HOUR),
      countSince({ emailHmac, outcomes: ["pass_issued"] }, HOUR),
    ]);
    if (byIp >= lim.passIpPerHour || byAddr >= lim.passAddrPerHour) {
      await logEvent("limited", emailHmac, ipHash);
      return NextResponse.json({ error: "limited" }, { status: 429 });
    }

    const now = new Date();
    const lang = asLang(typeof body.lang === "string" ? body.lang : undefined) ?? "en";
    const expiresAt = new Date(now.getTime() + PASS_MINUTES * 60_000);
    await prisma.signinPass.deleteMany({ where: { expiresAt: { lt: now } } }); // a pass is kept 15 minutes, not until the daily job
    await prisma.signinPass.upsert({
      where: { emailHmac },
      create: { emailHmac, lang, ipHash, sendsLeft: PASS_SENDS, expiresAt },
      update: { lang, ipHash, sendsLeft: PASS_SENDS, expiresAt, createdAt: now },
    });
    await logEvent("pass_issued", emailHmac, ipHash);

    const res = NextResponse.json({ ok: true, redirect });
    res.cookies.set(HINT_COOKIE, sealHint(email), hintCookieOptions());
    return res;
  } catch (e) {
    console.error("signin pass: failed", { error: e instanceof Error ? e.name : "unknown" }); // never the body or the address
    return NextResponse.json({ error: "signin_error" }, { status: 500 });
  }
}
