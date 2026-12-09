import { prisma } from "@/lib/db";
import { sendLoggedEmail } from "@/lib/email/send";
import { mailbox, siteUrl } from "@/lib/site";
import { gateMode } from "./config";

const DAY = 864e5;

/** PURE: a gate that blocked people (unknown / limited) and sent nobody for a whole day is broken, not busy. */
export const gateLooksBroken = (c: { sent: number; blocked: number }) => c.sent === 0 && c.blocked > 0;

/** Counts of the last 24 hours. would_* (observe mode) counts as its plain outcome: a gate that WOULD lock everyone out is just as broken. */
export async function last24h(now = new Date()) {
  const rows = await prisma.signinCodeEvent.groupBy({ by: ["outcome"], where: { createdAt: { gte: new Date(now.getTime() - DAY) } }, _count: { _all: true } });
  const n = (...o: string[]) => rows.filter((r) => o.includes(r.outcome.replace(/^would_/, ""))).reduce((s, r) => s + r._count._all, 0);
  return { sent: n("sent", "sent_pass"), blocked: n("unknown", "limited") };
}

/**
 * Part of the daily retention job. One line to the officers, no addresses. Never throws.
 * Returns whether an alert went out.
 */
export async function checkSigninGateHealth(now = new Date()): Promise<boolean> {
  try {
    const c = await last24h(now);
    if (!gateLooksBroken(c)) return false;
    const link = `${siteUrl()}/sign-in`;
    const mode = gateMode();
    const res = await sendLoggedEmail({
      kind: "ADMIN_CHANGE_NOTICE", sender: "noreply", to: [mailbox("president"), mailbox("vicepresident")],
      subject: "Sign-in codes: none sent in 24 hours / Códigos de inicio de sesión: ninguno enviado en 24 horas",
      html:
        `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#222;max-width:560px">` +
        `<p>No sign-in codes were sent in the last 24 hours, but some requests were refused (mode: ${mode}). Families may be locked out. Check the sign-in gate: ${link}</p><hr/>` +
        `<p>No se envió ningún código de inicio de sesión en las últimas 24 horas, pero se rechazaron solicitudes (modo: ${mode}). Las familias podrían no poder entrar. Revise la verificación de inicio de sesión: ${link}</p></div>`,
    });
    return res.ok;
  } catch {
    console.error("signin gate health check failed");
    return false;
  }
}
