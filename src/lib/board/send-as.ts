import { AuditAction } from "@prisma/client";
import { audit } from "@/lib/audit";
import { announceSendAsChanged } from "@/lib/board/notices";
import { prisma } from "@/lib/db";

const include = { patient: { include: { contactProfile: true } } } as const;

/**
 * Change a board role's send-as address. A real change writes an audit entry (same transaction) and tells the officers;
 * saving the same value, or none (undefined), changes nothing. Null = no such role. Caller is responsible for
 * authorization and input checks.
 */
export async function setSendAsAddress({ roleId, fromEmail, actorId }: { roleId: string; fromEmail: string | null | undefined; actorId: string }) {
  const before = await prisma.boardRole.findUnique({ where: { id: roleId }, include });
  if (!before) return null;
  const next = fromEmail === undefined ? before.fromEmail : fromEmail || null;
  if (next === before.fromEmail) return before;

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.boardRole.update({ where: { id: roleId }, data: { fromEmail: next }, include });
    await audit({ actorType: "board", actorPatientId: actorId, action: AuditAction.USER_UPDATED, resourceType: "BoardRole", resourceId: roleId, details: "Send-as address changed on a board role", changes: { patientId: row.patientId, role: row.role, field: "fromEmail" } }, tx);
    return row;
  });
  announceSendAsChanged({ actorId, roleId, role: updated.role });
  return updated;
}
