/**
 * Door staff rules. PURE (client components may import it).
 *
 * Door staff are board members the President or Vice President allowed to work an event's entrance (door_staff_grants).
 * What they receive is built field by field here (staff*), so a field added to the officers' answers never reaches them
 * by accident. No staff view carries a diagnosis, condition, age group, email or full phone number.
 */
import { randomInt } from "node:crypto";
import { siteDateKey, siteDayRangeUtc } from "@/lib/datetime";
import { doorClosesAt } from "@/lib/rsvp/window";
import { isDiagnosisTargeted } from "@/lib/review/rules";

export const DEFAULT_OPEN_HOURS = 4;
export const MAX_OPEN_HOURS = 12;
export const openHours = (v: unknown): number => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= MAX_OPEN_HOURS ? v : DEFAULT_OPEN_HOURS);

type EventTimes = { status: string; eventDate: Date; endDate: Date | null };

/** Door staff: from `hoursBefore` the start (never before the event's day in El Paso) until the door closes. */
export function staffWindow(e: EventTimes, hoursBefore: number): { opens: Date; closes: Date } {
  const dayStart = siteDayRangeUtc(siteDateKey(e.eventDate)).start;
  const early = new Date(e.eventDate.getTime() - hoursBefore * 3600_000);
  return { opens: early > dayStart ? early : dayStart, closes: doorClosesAt(e) };
}

export function staffWindowOpen(e: EventTimes, hoursBefore: number, now: Date): boolean {
  const w = staffWindow(e, hoursBefore);
  return e.status === "published" && now >= w.opens && now < w.closes;
}

/**
 * Open to everyone: no condition, no age group and no audience limit. A list of who is coming to a narrower event would
 * say something about each family on it.
 */
export function openToEveryone(e: { targetAudience: string; targeting: { targetConditions: string[]; targetAgeGroups?: string[] } | null }): boolean {
  return e.targetAudience === "all" && !isDiagnosisTargeted(e.targeting) && !e.targeting?.targetAgeGroups?.length;
}

/** "•••-4567". Null when there is no number. */
export function maskPhone(phone: string | null | undefined): string | null {
  const digits = (phone ?? "").replace(/\D/g, "");
  return digits.length >= 4 ? `•••-${digits.slice(-4)}` : null;
}

/** Door staff search numbers by the last 4 digits or the whole 10, never by any fragment (the rest is hidden from them). */
export function staffPhoneQuery(q: string): { last4: string } | { full: string } | null {
  const digits = q.replace(/\D/g, "");
  if (digits.length === 4) return { last4: digits };
  if (digits.length === 10) return { full: digits };
  if (digits.length === 11 && digits.startsWith("1")) return { full: digits.slice(1) };
  return null;
}

// ── ticket codes ──
/** No I, L, O, 0 or 1: nothing that can be misread when a family reads it out. */
export const CODE_LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ";
export const CODE_DIGITS = "23456789";
export const newTicketCode = () =>
  `${CODE_LETTERS[randomInt(CODE_LETTERS.length)]}-${CODE_DIGITS[randomInt(CODE_DIGITS.length)]}${CODE_DIGITS[randomInt(CODE_DIGITS.length)]}`;
/** "h27", "H 27" and "H-27" are the same code. Null = not a code. */
export function normalizeTicketCode(v: unknown): string | null {
  const s = typeof v === "string" ? v.toUpperCase().replace(/[\s-]/g, "") : "";
  return s.length === 3 && CODE_LETTERS.includes(s[0]) && CODE_DIGITS.includes(s[1]) && CODE_DIGITS.includes(s[2]) ? `${s[0]}-${s.slice(1)}` : null;
}

// ── what door staff receive ──
type Family = { id: string; name: string; phone: string | null; size: number; member: string | null; rsvp: { partySize: number; virtual: boolean } | null };
export const staffFamily = (f: Family): Family => ({
  id: f.id, name: f.name, phone: maskPhone(f.phone), size: f.size, member: f.member,
  rsvp: f.rsvp ? { partySize: f.rsvp.partySize, virtual: f.rsvp.virtual } : null,
});

export const staffFamilyDetail = (f: Family & { primaryName: string; guests: number; options: { id: string; label: string; relationship: string }[] }) => ({
  ...staffFamily(f),
  primaryName: f.primaryName,
  guests: f.guests,
  options: f.options.map((o) => ({ id: o.id, label: o.label, relationship: o.relationship })),
});

type Person = { attendeeId: string; name: string; relationship: string | null; isPrimary: boolean; checkedIn: boolean; noPhotos: boolean };
export const staffPeople = (people: Person[]) =>
  people.map((p) => ({ attendeeId: p.attendeeId, name: p.name, relationship: p.relationship, isPrimary: p.isPrimary, checkedIn: p.checkedIn, noPhotos: p.noPhotos }));

/**
 * The President and Vice President are never held to the door's hours, so paper forms can be entered afterwards.
 * Only an event that never took place (draft or cancelled) is refused them.
 */
export const officerMayEnter = (e: { status: string }): boolean => e.status !== "draft" && e.status !== "cancelled";
