/**
 * Who may use a door screen, decided on the server for every request.
 *
 *   officer  the President and Vice President (canTargetEvents; registration also needs canManageUsers). As before.
 *   staff    an active board member with an open door grant AND the current confidentiality pledge, for a published
 *            event that is open to everyone, inside that event's window (./rules.ts staffWindow).
 */
import { prisma } from "@/lib/db";
import { hasCurrentPledge } from "@/lib/dialer/actor";
import type { Permission } from "@/lib/permission-catalog";
import { openHours, openToEveryone, staffWindow, staffWindowOpen } from "./rules";

export interface DoorUser {
  id: string;
  email: string;
  can: (p: Permission) => boolean;
  boardRoles: readonly { role: string }[];
  isSettingsAdmin: boolean;
}
/** "register" = search, add an RSVP, register a family. "checkin" = check-in, guest list, sign-in sheet. */
export type DoorNeed = "checkin" | "register";
export type DoorRefusal = "forbidden" | "no_pledge" | "closed_window" | "targeted" | "not_found";
export type DoorAccess = { ok: true; mode: "officer" | "staff" } | { ok: false; code: DoorRefusal; status: number };

const refuse = (code: DoorRefusal): DoorAccess => ({ ok: false, code, status: code === "not_found" ? 404 : 403 });

export const isDoorOfficer = (u: Pick<DoorUser, "can">, need: DoorNeed) => u.can("canTargetEvents") && (need === "checkin" || u.can("canManageUsers"));

export const HOURS_KEY = "door.staffOpenHoursBefore";
export async function staffOpenHours(): Promise<number> {
  return openHours((await prisma.appSetting.findUnique({ where: { key: HOURS_KEY }, select: { value: true } }))?.value);
}

export async function hasDoorGrant(userId: string): Promise<boolean> {
  return !!(await prisma.doorStaffGrant.findFirst({ where: { patientId: userId, revokedAt: null }, select: { id: true } }));
}

/** Granted, and still on the board (a grant does not outlive the board role; the settings account never works a door). */
export async function isDoorStaff(u: DoorUser): Promise<boolean> {
  return !u.isSettingsAdmin && u.boardRoles.length > 0 && (await hasDoorGrant(u.id));
}

const EVENT = {
  id: true, titleEn: true, titleEs: true, location: true, status: true, eventDate: true, endDate: true, targetAudience: true,
  targeting: { select: { targetConditions: true, targetAgeGroups: true } },
} as const;

export async function doorAccess(u: DoorUser, need: DoorNeed, eventId: unknown, now = new Date()): Promise<DoorAccess> {
  if (isDoorOfficer(u, need)) return { ok: true, mode: "officer" };
  if (!(await isDoorStaff(u))) return refuse("forbidden");
  if (!(await hasCurrentPledge(u.id))) return refuse("no_pledge");
  const event = typeof eventId === "string" && eventId ? await prisma.event.findUnique({ where: { id: eventId }, select: EVENT }) : null;
  if (!event || event.status !== "published") return refuse("not_found");
  if (!openToEveryone(event)) return refuse("targeted");
  if (!staffWindowOpen(event, await staffOpenHours(), now)) return refuse("closed_window");
  return { ok: true, mode: "staff" };
}

export type DoorEvent = { id: string; titleEn: string; titleEs: string; eventDate: string; location: string };
export type StaffStatus =
  | { state: "not_staff" }
  | { state: "no_pledge" }
  /** `next` is when the door next opens for staff, if an event is coming. No family data either way. */
  | { state: "closed"; next: string | null }
  | { state: "open"; events: DoorEvent[] };

/** What the check-in page shows someone who is not an officer. */
export async function staffStatus(u: DoorUser, now = new Date()): Promise<StaffStatus> {
  if (!(await isDoorStaff(u))) return { state: "not_staff" };
  if (!(await hasCurrentPledge(u.id))) return { state: "no_pledge" };
  const hours = await staffOpenHours();
  const events = (await prisma.event.findMany({
    where: { status: "published", eventDate: { gte: new Date(now.getTime() - 14 * 24 * 3600_000) } },
    select: EVENT, orderBy: { eventDate: "asc" },
  })).filter(openToEveryone);
  const open = events.filter((e) => staffWindowOpen(e, hours, now));
  if (open.length) return { state: "open", events: open.map((e) => ({ id: e.id, titleEn: e.titleEn, titleEs: e.titleEs, eventDate: e.eventDate.toISOString(), location: e.location })) };
  const next = events.map((e) => staffWindow(e, hours).opens).filter((d) => d > now).sort((a, b) => a.getTime() - b.getTime())[0];
  return { state: "closed", next: next ? next.toISOString() : null };
}
