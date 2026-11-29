/**
 * Signing the confidentiality pledge (text: content/legal/pledge.ts). A board member signs their own, by typing their
 * name. Kept per member with the version, the language it was read in and the date; never edited, only voided
 * (./members.ts). All four officers are told.
 */
import { AuditAction } from "@prisma/client";
import { PLEDGE_VERSION } from "@/content/legal/pledge";
import { auditData } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { lockPerson } from "./members";
import { notifyPledgeSigned } from "./notify";
import { boardPeople } from "./store";

export type PledgeError = "not_agreed" | "bad_name" | "bad_input" | "stale" | "already_signed" | "not_board";
const NAME_MAX = 100;
const A_LETTER = new RegExp("\\p{L}", "u"); // any alphabet (built here: the compiler target predates the /u literal)

export function checkSignature(input: unknown): { ok: true; name: string; language: "en" | "es" } | { ok: false; error: PledgeError } {
  const { version, language, name, agreed } = (input ?? {}) as Record<string, unknown>;
  if (language !== "en" && language !== "es") return { ok: false, error: "bad_input" };
  if (version !== PLEDGE_VERSION) return { ok: false, error: "stale" }; // they read an older text
  if (agreed !== true) return { ok: false, error: "not_agreed" };
  const typed = typeof name === "string" ? name.replace(/\s+/g, " ").trim() : "";
  if (typed.length < 2 || typed.length > NAME_MAX || !A_LETTER.test(typed)) return { ok: false, error: "bad_name" };
  return { ok: true, name: typed, language };
}

export async function signPledge(userId: string, input: unknown, now = new Date()): Promise<{ ok: true; noticeSent: boolean } | { ok: false; error: PledgeError }> {
  const checked = checkSignature(input);
  if (!checked.ok) return checked;
  const saved = await prisma.$transaction(async (tx) => {
    await lockPerson(tx, userId);
    if (!(await boardPeople(tx)).some((p) => p.id === userId)) return "not_board" as const;
    if (await tx.confidentialityPledge.findFirst({ where: { patientId: userId, version: PLEDGE_VERSION, voidedAt: null }, select: { id: true } })) return "already_signed" as const;
    const row = await tx.confidentialityPledge.create({ data: { patientId: userId, version: PLEDGE_VERSION, language: checked.language, signedName: checked.name, signedAt: now } });
    await tx.auditLog.create({
      data: auditData({
        actorType: "board", actorPatientId: userId, action: AuditAction.PHONE_PLEDGE_SIGNED, resourceType: "ConfidentialityPledge", resourceId: row.id,
        details: "Confidentiality pledge signed", changes: { version: PLEDGE_VERSION, language: checked.language },
      }),
    });
    return "signed" as const;
  });
  if (saved !== "signed") return { ok: false, error: saved };
  return { ok: true, noticeSent: await notifyPledgeSigned(userId, PLEDGE_VERSION) };
}
