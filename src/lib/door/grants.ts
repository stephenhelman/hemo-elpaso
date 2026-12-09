/**
 * The "Door staff" page: the President and Vice President give and take back door access, set how early it opens, and
 * read what door staff did. Every change is audited.
 */
import { AuditAction } from "@prisma/client";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { PLEDGE_VERSION } from "@/content/legal/pledge";
import { isOrgEmail } from "@/lib/identity/rules";
import { emailDomain } from "@/lib/site";
import { HOURS_KEY, isDoorOfficer, staffOpenHours, type DoorUser } from "./access";
import type { Answer } from "./api";
import { VIA_DOOR_STAFF } from "./audit";
import { MAX_OPEN_HOURS } from "./rules";

export const mayManageDoorStaff = (u: Pick<DoorUser, "can">) => isDoorOfficer(u, "register");
const forbidden: Answer = { status: 403, body: { error: "forbidden" } };

const NAME = { contactProfile: { select: { firstName: true, lastName: true } } } as const;
const fullName = (p: { contactProfile: { firstName: string | null; lastName: string | null } | null }) => `${p.contactProfile?.firstName ?? ""} ${p.contactProfile?.lastName ?? ""}`.trim() || "—";

/** Board members (active role) who can be given door access: everyone but the President and Vice President, who have it. */
const ELIGIBLE = {
  role: { not: "admin" }, mergedIntoId: null,
  boardRoles: { some: { active: true }, none: { active: true, role: { in: ["PRESIDENT", "VICE_PRESIDENT"] as ("PRESIDENT" | "VICE_PRESIDENT")[] } } },
};

export interface DoorStaffRow { id: string; name: string; roles: string[]; granted: boolean; pledged: boolean; orgSignIn: boolean }

export async function doorStaffList(u: DoorUser): Promise<{ people: DoorStaffRow[]; hours: number } | null> {
  if (!mayManageDoorStaff(u)) return null;
  const people = await prisma.patient.findMany({
    where: ELIGIBLE,
    select: {
      id: true, email: true, ...NAME, boardRoles: { where: { active: true }, select: { role: true } },
      identities: { select: { email: true } },
      pledges: { where: { version: PLEDGE_VERSION, voidedAt: null }, select: { id: true } },
    },
  });
  const granted = new Set((await prisma.doorStaffGrant.findMany({ where: { revokedAt: null }, select: { patientId: true } })).map((g) => g.patientId));
  return {
    hours: await staffOpenHours(),
    people: people.map((p) => ({
      id: p.id, name: fullName(p), roles: p.boardRoles.map((r) => r.role), granted: granted.has(p.id), pledged: p.pledges.length > 0,
      orgSignIn: [p.email, ...p.identities.map((i) => i.email)].some((e) => isOrgEmail(e, emailDomain())),
    })).sort((a, b) => a.name.localeCompare(b.name)),
  };
}

export async function setDoorGrant(u: DoorUser, patientId: unknown, on: unknown): Promise<Answer> {
  if (!mayManageDoorStaff(u)) return forbidden;
  if (typeof patientId !== "string" || typeof on !== "boolean") return { status: 400, body: { error: "bad_request" } };
  if (on && !(await prisma.patient.findFirst({ where: { AND: [ELIGIBLE, { id: patientId }] }, select: { id: true } }))) return { status: 404, body: { error: "not_found" } };
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`doorgrant:${patientId}`}))`;
    const open = await tx.doorStaffGrant.findFirst({ where: { patientId, revokedAt: null }, select: { id: true } });
    if (on === !!open) return;
    if (on) await tx.doorStaffGrant.create({ data: { patientId, grantedByPatientId: u.id } });
    else await tx.doorStaffGrant.update({ where: { id: open!.id }, data: { revokedAt: new Date(), revokedByPatientId: u.id } });
    await audit({
      actorType: "board", actorPatientId: u.id, action: on ? AuditAction.DOOR_STAFF_GRANTED : AuditAction.DOOR_STAFF_REVOKED,
      resourceType: "Patient", resourceId: patientId, details: on ? "Door access given" : "Door access removed", changes: { boardMemberId: patientId },
    }, tx);
  });
  return { status: 200, body: { ok: true } };
}

export async function setOpenHours(u: DoorUser, hours: unknown): Promise<Answer> {
  if (!mayManageDoorStaff(u)) return forbidden;
  if (typeof hours !== "number" || !Number.isInteger(hours) || hours < 0 || hours > MAX_OPEN_HOURS) return { status: 400, body: { error: "bad_request" } };
  await prisma.appSetting.upsert({ where: { key: HOURS_KEY }, create: { key: HOURS_KEY, value: hours, updatedBy: u.id }, update: { value: hours, updatedBy: u.id } });
  await audit({ actorType: "board", actorPatientId: u.id, action: AuditAction.DOOR_STAFF_HOURS_CHANGED, resourceType: "AppSetting", resourceId: HOURS_KEY, details: `Door staff access opens ${hours} hour(s) before an event`, changes: { hours } });
  return { status: 200, body: { ok: true } };
}

export interface DoorActivityRow { id: string; at: string; who: string; action: string; families: string[] }

/** What door staff did, newest first. The log holds ids; names are looked up here, for officers only. */
export async function doorActivity(u: DoorUser, take = 100): Promise<DoorActivityRow[] | null> {
  if (!mayManageDoorStaff(u)) return null;
  const logs = await prisma.auditLog.findMany({
    where: { changes: { path: ["via"], equals: VIA_DOOR_STAFF } },
    select: { id: true, createdAt: true, action: true, patientId: true, changes: true },
    orderBy: { createdAt: "desc" }, take,
  });
  const families = (changes: unknown): string[] => {
    const c = (changes ?? {}) as { householdId?: unknown; householdIds?: unknown };
    return Array.isArray(c.householdIds) ? c.householdIds.filter((x): x is string => typeof x === "string") : typeof c.householdId === "string" ? [c.householdId] : [];
  };
  const ids = Array.from(new Set(logs.flatMap((l) => [...(l.patientId ? [l.patientId] : []), ...families(l.changes)])));
  const names = new Map((await prisma.patient.findMany({ where: { id: { in: ids } }, select: { id: true, ...NAME } })).map((p) => [p.id, fullName(p)]));
  return logs.map((l) => ({
    id: l.id, at: l.createdAt.toISOString(), who: (l.patientId && names.get(l.patientId)) || "—", action: l.action,
    families: families(l.changes).map((id) => names.get(id) ?? "—"),
  }));
}
