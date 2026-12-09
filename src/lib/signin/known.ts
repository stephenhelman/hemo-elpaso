import { prisma } from "@/lib/db";
import { candidatesForEmail } from "@/lib/identity/link";

/**
 * Is this address one of ours? The same question sign-in asks (candidatesForEmail: primary email, alias, confirmed adult
 * member), plus a sign-in identity already linked to a household (never one a person with authority unlinked).
 * Returns the household too, for the email's language and its log row.
 */
export async function knownAddress(email: string): Promise<{ known: boolean; patientId: string | null; language: "en" | "es" | null }> {
  const candidates = await candidatesForEmail(email);
  const ids = new Set(candidates.map((c) => c.id));
  const identities = await prisma.userIdentity.findMany({
    where: { email, patientId: { not: null }, OR: [{ linkedVia: null }, { linkedVia: { not: "unlinked" } }] },
    select: { patientId: true },
  });
  for (const i of identities) if (i.patientId) ids.add(i.patientId);
  if (ids.size === 0) return { known: false, patientId: null, language: null };
  if (ids.size > 1) return { known: true, patientId: null, language: null };
  const patientId = Array.from(ids)[0];
  const p = await prisma.patient.findUnique({ where: { id: patientId }, select: { preferredLanguage: true } });
  const l = p?.preferredLanguage;
  return { known: true, patientId, language: l === "es" || l === "en" ? l : null };
}
