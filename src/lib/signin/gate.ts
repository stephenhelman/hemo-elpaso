import { NextRequest, NextResponse } from "next/server";
import { render } from "@react-email/render";
import { prisma } from "@/lib/db";
import { isOrgEmail } from "@/lib/identity/rules";
import { emailDomain } from "@/lib/site";
import { sendLoggedEmail } from "@/lib/email/send";
import SigninCodeEmail, { signinSubject } from "@/messages/SigninCodeEmail";
import { gateMode, signinLimits, type SigninLimits } from "./config";
import { bearerMatches, hmacOf, normalizeAddress } from "./keys";
import { COUNTED, countSince, HOUR, logEvent, type LoggedOutcome } from "./events";
import { knownAddress } from "./known";

const DAY = 24 * HOUR;

export interface GateBody { to: string; code: string; messageType: string; locale: string; ip: string; test: boolean }

/** Shape check only. A test email needs no real code. null = reject with 400 (the Action drops on 4xx). */
export function parseGateBody(raw: unknown): GateBody | null {
  if (!raw || typeof raw !== "object") return null;
  const b = raw as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === "string" && v.length <= max ? v : null);
  const to = str(b.to, 254), messageType = str(b.messageType, 64);
  if (to === null || messageType === null) return null;
  const test = b.test === true || /^test/i.test(messageType);
  const code = str(b.code, 32) ?? "";
  if (!test && !/^[A-Za-z0-9]{4,32}$/.test(code)) return null;
  return { to, code, messageType, test, locale: str(b.locale, 16) ?? "", ip: str(b.ip, 64) ?? "unknown" };
}

export type Kind = "known" | "pass";
export type Decision = { send: true; kind: Kind; outcome: "sent" | "sent_pass" } | { send: false; outcome: "unknown" | "limited" | "capped" };

/** PURE: the rules after the facts are in. Org addresses and unknown addresses never reach the counts. */
export function decide(f: { org: boolean; known: boolean; usablePass: boolean; counts: { dayAll: number; hour: number; day: number } }, lim: SigninLimits): Decision {
  const kind: Kind | null = f.org ? null : f.usablePass ? "pass" : f.known ? "known" : null;
  if (!kind) return { send: false, outcome: "unknown" };
  const cap = kind === "pass" ? lim.capPassDaily : lim.capKnownDaily;
  if (f.counts.dayAll >= cap) return { send: false, outcome: "capped" };
  const [perHour, perDay] = kind === "pass" ? [lim.passPerHour, lim.passPerDay] : [lim.knownPerHour, lim.knownPerDay];
  if (f.counts.hour >= perHour || f.counts.day >= perDay) return { send: false, outcome: "limited" };
  return { send: true, kind, outcome: kind === "pass" ? "sent_pass" : "sent" };
}

const OK = () => NextResponse.json({ ok: true });

/**
 * POST /api/internal/signin-email: called by the Auth0 Action (custom email provider) for every sign-in code, with a bearer
 * secret. Always 200 for a normal outcome (so nothing says whether an address is known); 5xx only when something really
 * failed (the Action retries those). Never logs or stores the code, the address or the body.
 */
export async function handleSigninEmail(req: NextRequest): Promise<NextResponse> {
  try {
    if (!bearerMatches(req.headers.get("authorization"), process.env.SIGNIN_GATE_SECRET)) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
    const body = parseGateBody(await req.json().catch(() => null));
    if (!body) return NextResponse.json({ error: "bad_request" }, { status: 400 });
    if (body.test) return OK(); // "Send Test Email" in Auth0: proves the wiring, sends nothing

    const email = normalizeAddress(body.to);
    const emailHmac = hmacOf("email", email || body.to.trim().toLowerCase());
    const ipHash = hmacOf("ip", body.ip);
    const mode = gateMode();
    const lim = signinLimits();
    const now = new Date();

    // facts
    const org = !email || isOrgEmail(email, emailDomain()); // the board signs in with Google; an org address never gets a code
    const k = org ? { known: false, patientId: null, language: null } : await knownAddress(email);
    const pass = org ? null : await prisma.signinPass.findUnique({ where: { emailHmac } });
    const freshPass = pass && pass.expiresAt > now ? pass : null;
    const usablePass = !!freshPass && freshPass.sendsLeft > 0;
    const kindForCounts: Kind = usablePass ? "pass" : "known";
    const [dayAll, hour, day] = await Promise.all([
      countSince({ outcomes: COUNTED[kindForCounts] }, DAY),
      countSince({ emailHmac, outcomes: COUNTED[kindForCounts] }, HOUR),
      countSince({ emailHmac, outcomes: COUNTED[kindForCounts] }, DAY),
    ]);
    const d = decide({ org, known: k.known, usablePass, counts: { dayAll, hour, day } }, lim);

    // pass: take one send atomically (two requests can't both use the last one)
    let claimed = false;
    if (d.send && d.kind === "pass") {
      const c = await prisma.signinPass.updateMany({ where: { emailHmac, sendsLeft: { gt: 0 }, expiresAt: { gt: now } }, data: { sendsLeft: { decrement: 1 } } });
      claimed = c.count === 1;
    }
    const decision: Decision = d.send && d.kind === "pass" && !claimed ? { send: false, outcome: "unknown" } : d;

    const logged: LoggedOutcome = mode === "observe" ? (`would_${decision.outcome}` as LoggedOutcome) : decision.outcome;
    if (!decision.send && mode === "enforce") {
      await logEvent(logged, emailHmac, ipHash);
      return OK();
    }

    // send: enforce + allowed, or observe (every code goes out)
    const lang: "en" | "es" = k.language ?? (freshPass?.lang === "es" ? "es" : freshPass?.lang === "en" ? "en" : /^es/i.test(body.locale) ? "es" : "en");
    const res = await sendLoggedEmail({
      kind: "SIGNIN_CODE",
      sender: "signin",
      to: email || body.to.trim(),
      subject: signinSubject[lang],
      html: await render(SigninCodeEmail({ lang, code: body.code })),
      patientId: k.patientId,
    });
    if (!res.ok) {
      if (claimed) await prisma.signinPass.updateMany({ where: { emailHmac }, data: { sendsLeft: { increment: 1 } } });
      await logEvent("send_failed", emailHmac, ipHash).catch(() => {});
      return NextResponse.json({ error: "send_failed" }, { status: 502 });
    }
    // The code is out. A failure to write the log must not make Auth0 retry (that would send a second code).
    await logEvent(logged, emailHmac, ipHash).catch(() => console.error("signin gate: event log failed"));
    return OK();
  } catch (e) {
    console.error("signin gate: failed", { error: e instanceof Error ? e.name : "unknown" }); // fixed text: no body, address or code
    return NextResponse.json({ error: "signin_gate_error" }, { status: 500 });
  }
}
