import { prisma } from "@/lib/db";
import { resolvePermissions } from "@/lib/permissions";
import { readMatrixFresh } from "@/lib/permission-matrix";
import type { Permission } from "@/lib/permission-catalog";
import { ringNumber } from "@/lib/phone/eligibility";
import { boardPeople, readRouting } from "@/lib/phone/store";
import { hoepNumber } from "@/lib/twilio/config";

export interface DialerActor { id: string; can: (p: Permission) => boolean }

/**
 * A board member as a provider webhook sees them: no session, so their roles and the permission grid are read fresh. A
 * permission removed a moment ago already counts.
 */
export async function loadActor(userId: string): Promise<DialerActor | null> {
  const p = await prisma.patient.findFirst({ where: { id: userId, mergedIntoId: null }, select: { role: true, boardRoles: { where: { active: true }, select: { role: true } } } });
  if (!p) return null;
  const permissions = resolvePermissions(p.role, p.boardRoles.map((r) => r.role), (await readMatrixFresh()).matrix);
  return { id: userId, can: (perm) => permissions.has(perm) };
}

/**
 * The number "Ring my phone" rings: this person's verified duty number from the phone routing (the one they chose on
 * their "My phone" page, otherwise the newest), while they hold a board role. It is read when needed and never copied
 * anywhere else.
 */
export async function dutyNumberFor(userId: string): Promise<string | null> {
  const [routing, people, member] = await Promise.all([
    readRouting(), boardPeople(), prisma.phoneMember.findUnique({ where: { patientId: userId }, select: { ringNumberId: true } }),
  ]);
  if (!people.some((p) => p.id === userId)) return null;
  return ringNumber(routing, userId, member?.ringNumberId ?? null, hoepNumber())?.number ?? null;
}
