import { prisma } from "@/lib/db";
import { PATIENT_ONLY } from "@/lib/patients/query";
import { cleanText, normalizeEmail, normalizePhone } from "@/lib/patients/normalize";
import { addressKey } from "@/lib/address/validate";
import { selectableMembers } from "@/lib/rsvp/attendees";
import { staffPhoneQuery } from "./rules";

/**
 * Finding a family at the door. Names are matched in memory, accent-insensitive ("Jose" finds "José"): the registry is
 * small and Postgres has no unaccent here. Callers use POST so names and numbers never sit in a URL.
 * Display fields only: nothing health-related is read.
 */

/** Lower case, no accents, single spaces. */
export const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

const SELECT = (eventId: string) => ({
  id: true,
  email: true,
  familySize: true,
  contactProfile: { select: { firstName: true, lastName: true, phone: true, addressLine1: true, addressLine2: true, zipCode: true } },
  householdMembers: { where: { status: { notIn: ["declined", "expired"] } }, select: { firstName: true, lastName: true, email: true } },
  rsvps: { where: { eventId, cancelledAt: null }, select: { attendeeCount: true, attendanceType: true } },
});

const households = (eventId: string) => prisma.patient.findMany({ where: PATIENT_ONLY, select: SELECT(eventId), orderBy: { createdAt: "desc" } });
type Row = Awaited<ReturnType<typeof households>>[number];

export interface DoorFamily {
  id: string;
  name: string;
  phone: string | null;
  size: number;
  /** The household member whose name matched, when it wasn't the main contact. */
  member: string | null;
  rsvp: { partySize: number; virtual: boolean } | null;
}

const fullName = (first: string | null | undefined, last: string | null | undefined) => `${first ?? ""} ${last ?? ""}`.trim();

const familyRow = (r: Row, member: string | null = null): DoorFamily => ({
  id: r.id,
  name: fullName(r.contactProfile?.firstName, r.contactProfile?.lastName) || "—",
  phone: r.contactProfile?.phone ?? null,
  size: r.familySize,
  member,
  rsvp: r.rsvps[0] ? { partySize: r.rsvps[0].attendeeCount, virtual: r.rsvps[0].attendanceType === "virtual" } : null,
});

export const MAX_RESULTS = 20;

/**
 * Every word must be in one person's first or last name (the main contact or a household member; a member without a last
 * name carries the family's). A search made of digits and phone punctuation matches phone numbers.
 */
export async function searchFamilies(eventId: string, q: unknown, opts: { staffPhone?: boolean } = {}): Promise<DoorFamily[]> {
  const text = cleanText(q, 100);
  if (text.length < 2) return [];
  const digits = text.replace(/\D/g, "");
  const byPhone = /^[\d\s()+.-]+$/.test(text);
  if (byPhone && digits.length < 4) return [];
  // door staff: the last 4 digits or the whole number only
  const staffQ = byPhone && opts.staffPhone ? staffPhoneQuery(text) : null;
  if (byPhone && opts.staffPhone && !staffQ) return [];
  const words = fold(text).split(" ").filter(Boolean);
  const has = (name: string) => words.every((w) => fold(name).includes(w));

  const found: DoorFamily[] = [];
  for (const r of await households(eventId)) {
    const cp = r.contactProfile;
    if (byPhone) {
      const number = (cp?.phone ?? "").replace(/\D/g, "");
      if (staffQ ? number.endsWith("last4" in staffQ ? staffQ.last4 : staffQ.full) : number.includes(digits)) found.push(familyRow(r));
    } else if (has(fullName(cp?.firstName, cp?.lastName))) {
      found.push(familyRow(r));
    } else {
      const m = r.householdMembers.find((x) => has(fullName(x.firstName, x.lastName ?? cp?.lastName)));
      if (m) found.push(familyRow(r, fullName(m.firstName, m.lastName ?? cp?.lastName)));
    }
    if (found.length >= MAX_RESULTS) break;
  }
  return found;
}

export type DuplicateReason = "email" | "phone" | "name_address";
export type DoorDuplicate = DoorFamily & { reasons: DuplicateReason[] };

/** Before saving a new family: who on file shares an email (members included), the phone, or the name at that address. A warning only. */
export async function findPossibleDuplicates(
  eventId: string,
  input: { firstName?: unknown; lastName?: unknown; email?: unknown; phone?: unknown; address?: unknown; members?: unknown },
): Promise<DoorDuplicate[]> {
  const members = Array.isArray(input.members) ? (input.members as { email?: unknown }[]) : [];
  const emails = new Set([input.email, ...members.map((m) => m?.email)].map(normalizeEmail).filter((e): e is string => !!e));
  const phone = normalizePhone(input.phone);
  const name = fold(fullName(cleanText(input.firstName, 100), cleanText(input.lastName, 100)));
  const a = (input.address ?? {}) as { line1?: unknown; line2?: unknown; zip?: unknown };
  const address = addressKey({ addressLine1: cleanText(a.line1, 200), addressLine2: cleanText(a.line2, 100), zipCode: cleanText(a.zip, 10) });

  const found: DoorDuplicate[] = [];
  for (const r of await households(eventId)) {
    const cp = r.contactProfile;
    const reasons: DuplicateReason[] = [];
    if ([r.email, ...r.householdMembers.map((m) => m.email)].some((e) => e && emails.has(e.toLowerCase()))) reasons.push("email");
    if (phone && cp?.phone === phone) reasons.push("phone");
    if (name && address && cp && fold(fullName(cp.firstName, cp.lastName)) === name && addressKey(cp) === address) reasons.push("name_address");
    if (reasons.length) found.push({ ...familyRow(r), reasons });
    if (found.length >= MAX_RESULTS) break;
  }
  return found;
}

/** One family for "who is here?": names, relationship and age group only. */
export async function doorFamily(eventId: string, householdId: string) {
  const p = await prisma.patient.findFirst({ where: { AND: [PATIENT_ONLY, { id: householdId }] }, select: SELECT(eventId) });
  if (!p) return null;
  const options = (await selectableMembers(p.id)).map((m) => ({ id: m.id, label: m.firstName ?? "", relationship: m.relationship, ageGroup: m.ageGroup, status: m.status }));
  const rsvp = await prisma.rsvp.findUnique({ where: { eventId_patientId: { eventId, patientId: p.id } }, select: { guestCount: true, cancelledAt: true } });
  return {
    ...familyRow(p),
    primaryName: p.contactProfile?.firstName ?? "",
    options,
    guests: rsvp && !rsvp.cancelledAt ? rsvp.guestCount : 0,
  };
}
