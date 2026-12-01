/** A board member saving their own language (the admin switcher and the first-visit question). */
import { AuditAction } from "@prisma/client";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { asLang } from "./language";

export type SaveLanguageResult = { ok: true } | { ok: false; error: "bad_language" };

/** Writes ONLY boardLanguage, only on the record given (the caller's own). Saving the same value again changes nothing. */
export async function saveBoardLanguage(patientId: string, input: unknown): Promise<SaveLanguageResult> {
  const lang = asLang(input);
  if (!lang) return { ok: false, error: "bad_language" };
  await prisma.$transaction(async (tx) => {
    const changed = await tx.patient.updateMany({ where: { id: patientId, OR: [{ boardLanguage: null }, { boardLanguage: { not: lang } }] }, data: { boardLanguage: lang } });
    if (changed.count === 0) return;
    await audit({
      actorType: "board", actorPatientId: patientId, action: AuditAction.PROFILE_UPDATED, resourceType: "Patient", resourceId: patientId,
      details: "Board language changed", changes: { boardLanguage: lang },
    }, tx);
  });
  return { ok: true };
}
