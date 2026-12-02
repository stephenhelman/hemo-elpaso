import { AuditAction } from "@prisma/client";
import { notifyOfficersOfAdminAction } from "@/lib/admin-notice";
import { inBackground } from "@/lib/background";
import { prisma } from "@/lib/db";
import { actorFor } from "@/lib/email-routing/actor";
import { releaseCallbacksOf } from "@/lib/phone/callback-release";
import { lockPerson, markPledgesLeft } from "@/lib/phone/members";
import { notifyNumbersRemoved } from "@/lib/phone/notify";
import { removeNumbersOf } from "@/lib/phone/store";
import { TERMS } from "@/translation/terms";

export type RemoveResult = { ok: true; demoted: boolean } | { ok: false };

/** Deactivate a BoardRole, write the audit log and tell the officers. Caller is responsible for authorization. */
export async function removeBoardRole({ roleId, admin }: { roleId: string; admin: { id: string; email: string } }): Promise<RemoveResult> {
  const boardRole = await prisma.boardRole.findUnique({ where: { id: roleId }, select: { patientId: true, role: true } });
  if (!boardRole) return { ok: false };

  // Soft delete: the role is marked inactive to preserve history. When it was the last active one, board access ends
  // (admins are never downgraded), their signed pledges note when they left and their duty numbers go. All or nothing.
  const actor = await actorFor(admin);
  const { demoted, numbers } = await prisma.$transaction(async (tx) => {
    await lockPerson(tx, boardRole.patientId);
    await tx.boardRole.update({ where: { id: roleId }, data: { active: false } });
    if ((await tx.boardRole.count({ where: { patientId: boardRole.patientId, active: true } })) > 0) return { demoted: false, numbers: null };
    await markPledgesLeft(tx, boardRole.patientId);
    await releaseCallbacksOf(tx, boardRole.patientId, "left_board"); // callbacks they were asked to return go back to the officers
    const numbers = await removeNumbersOf(tx, boardRole.patientId, admin.id, "left_board");
    const res = await tx.patient.updateMany({ where: { id: boardRole.patientId, role: "board" }, data: { role: "patient" } });
    return { demoted: res.count > 0, numbers };
  });
  if (numbers) await notifyNumbersRemoved(numbers, actor.name);

  await prisma.auditLog.create({
    data: {
      patientId: admin.id,
      action: AuditAction.BOARD_ROLE_REMOVED,
      resourceType: "BoardRole",
      resourceId: roleId,
      details: `Role ${boardRole.role} removed from patient ${boardRole.patientId} by ${admin.email}`,
    },
  });

  inBackground("board-role-removed-notice", () => notifyOfficersOfAdminAction({
    subjectEn: "Board role removed", subjectEs: `${TERMS.Role} de la junta retirado`,
    linesEn: [`${admin.email} removed the role ${boardRole.role} (record ${roleId}).`],
    linesEs: [`${admin.email} retiró el ${TERMS.role} ${boardRole.role} (registro ${roleId}).`],
  }));

  return { ok: true, demoted };
}
