/**
 * Who may be dialed, looked up on the server. The caller names a household (and maybe an adult member) by id; the number
 * comes from the record and from nowhere else.
 *
 * Reviewers use this, so every query SELECTs only the columns below: names, phone, consent, merge and review state.
 * No health column is ever selected (npm run check:phone-dialer-ui reads this file).
 */
import { prisma } from "@/lib/db";
import { PATIENT_ONLY, currentConsents } from "@/lib/patients/query";
import { checkDutyNumber } from "@/lib/phone/definitions";
import { hoepNumber } from "@/lib/twilio/config";

export type TargetError = "not_found" | "merged" | "no_consent" | "no_phone" | "bad_number";
export interface Target { name: string; number: string; reviewStatus: string }

const consent = { where: { type: "data_and_contact" }, select: { type: true, granted: true, createdAt: true } } as const;
const fullName = (first?: string | null, last?: string | null) => `${first ?? ""} ${last ?? ""}`.trim() || "—";

export async function resolveTarget(householdId: string, memberId: string | null = null): Promise<({ ok: true } & Target) | { ok: false; error: TargetError }> {
  const home = await prisma.patient.findUnique({
    where: { id: householdId },
    select: { role: true, mergedIntoId: true, reviewStatus: true, contactProfile: { select: { firstName: true, lastName: true, phone: true } }, consentRecords: consent },
  });
  if (!home) return { ok: false, error: "not_found" };
  if (home.mergedIntoId || home.role === "merged") return { ok: false, error: "merged" };
  if ((await prisma.patient.count({ where: { id: householdId, ...PATIENT_ONLY } })) === 0) return { ok: false, error: "not_found" };
  // "yes" and nothing else: never recorded counts as no
  if (currentConsents(home.consentRecords).data_and_contact !== true) return { ok: false, error: "no_consent" };

  let name = fullName(home.contactProfile?.firstName, home.contactProfile?.lastName);
  let phone = home.contactProfile?.phone ?? null;
  if (memberId !== null) {
    const m = await prisma.householdMember.findFirst({
      where: { id: memberId, patientId: householdId },
      select: { firstName: true, lastName: true, phone: true, status: true, ageGroup: true, consentRecords: consent },
    });
    if (!m || m.status !== "confirmed" || m.ageGroup !== "18_plus") return { ok: false, error: "not_found" };
    if (currentConsents(m.consentRecords).data_and_contact !== true) return { ok: false, error: "no_consent" };
    name = fullName(m.firstName, m.lastName);
    phone = m.phone;
  }
  if (!phone) return { ok: false, error: "no_phone" };
  // strict: stored exactly as +1 and ten digits, a US area code, not a service number and not HOEP's own
  const checked = checkDutyNumber(phone, hoepNumber());
  if (!checked.ok || checked.number !== phone) return { ok: false, error: "bad_number" };
  return { ok: true, name, number: checked.number, reviewStatus: home.reviewStatus };
}

/** The name on a call record, for its owner's screen. */
export async function targetName(householdId: string, memberId: string | null): Promise<string> {
  if (memberId) {
    const m = await prisma.householdMember.findUnique({ where: { id: memberId }, select: { firstName: true, lastName: true } });
    if (m) return fullName(m.firstName, m.lastName);
  }
  const p = await prisma.patient.findUnique({ where: { id: householdId }, select: { contactProfile: { select: { firstName: true, lastName: true } } } });
  return fullName(p?.contactProfile?.firstName, p?.contactProfile?.lastName);
}
