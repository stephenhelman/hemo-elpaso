import { prisma } from "@/lib/db";

/** What a request for a sign-in code ended as. would_* = observe mode: the code WAS sent, this is what enforce would have done. */
export type Outcome =
  | "sent" | "sent_pass" | "unknown" | "limited" | "capped" | "honeypot" | "captcha_failed" | "send_failed" | "pass_issued";
export type LoggedOutcome = Outcome | `would_${"sent" | "sent_pass" | "unknown" | "limited" | "capped"}`;

/** Outcomes that mean "a code went out, by the rules, for this kind of send". These feed the caps and per-address limits. */
export const COUNTED = { known: ["sent", "would_sent"], pass: ["sent_pass", "would_sent_pass"] } as const;

export async function logEvent(outcome: LoggedOutcome, emailHmac: string, ipHash: string) {
  await prisma.signinCodeEvent.create({ data: { outcome, emailHmac, ipHash } });
}

const HOUR = 36e5;
export const countSince = (where: { emailHmac?: string; ipHash?: string; outcomes: readonly string[] }, ms: number, now = Date.now()) =>
  prisma.signinCodeEvent.count({
    where: {
      createdAt: { gte: new Date(now - ms) },
      outcome: { in: [...where.outcomes] },
      ...(where.emailHmac ? { emailHmac: where.emailHmac } : {}),
      ...(where.ipHash ? { ipHash: where.ipHash } : {}),
    },
  });
export { HOUR };
