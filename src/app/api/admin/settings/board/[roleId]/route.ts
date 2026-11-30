import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { AuditAction } from "@prisma/client";
import { notifyOfficersOfAdminAction } from "@/lib/admin-notice";
import { lockPerson, markPledgesLeft } from "@/lib/phone/members";
import { removeNumbersOf } from "@/lib/phone/store";
import { notifyNumbersRemoved } from "@/lib/phone/notify";
import { actorFor } from "@/lib/email-routing/actor";
import { hasHiddenChars } from "@/lib/email/hidden-chars";

interface Props {
  params: { roleId: string };
}

export async function PATCH(req: NextRequest, { params }: Props) {
  const { error } = await requirePermission("canAssignBoardRoles");
  if (error) return error;

  const body = await req.json();
  const { fromEmail } = body;
  if (hasHiddenChars(fromEmail)) return NextResponse.json({ error: "email_hidden_chars" }, { status: 400 });

  const updated = await prisma.boardRole.update({
    where: { id: params.roleId },
    data: {
      ...(fromEmail !== undefined && { fromEmail: fromEmail || null }),
    },
    include: { patient: { include: { contactProfile: true } } },
  });

  return NextResponse.json({ boardRole: updated });
}

export async function DELETE(req: NextRequest, { params }: Props) {
  const { admin, error } = await requirePermission("canAssignBoardRoles");
  if (error) return error;

  const boardRole = await prisma.boardRole.findUnique({
    where: { id: params.roleId },
    include: { patient: { include: { contactProfile: true } } },
  });

  if (!boardRole) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Soft delete: the role is marked inactive to preserve history. When it was the last active one, board access ends
  // (admins are never downgraded), their signed pledges note when they left and their duty numbers go. All or nothing.
  const actor = await actorFor(admin!);
  const { demoted, numbers } = await prisma.$transaction(async (tx) => {
    await lockPerson(tx, boardRole.patientId);
    await tx.boardRole.update({ where: { id: params.roleId }, data: { active: false } });
    if ((await tx.boardRole.count({ where: { patientId: boardRole.patientId, active: true } })) > 0) return { demoted: false, numbers: null };
    await markPledgesLeft(tx, boardRole.patientId);
    const numbers = await removeNumbersOf(tx, boardRole.patientId, admin!.id, "left_board");
    const res = await tx.patient.updateMany({ where: { id: boardRole.patientId, role: "board" }, data: { role: "patient" } });
    return { demoted: res.count > 0, numbers };
  });
  if (numbers) await notifyNumbersRemoved(numbers, actor.name);

  await prisma.auditLog.create({
    data: {
      patientId: admin!.id,
      action: AuditAction.BOARD_ROLE_REMOVED,
      resourceType: "BoardRole",
      resourceId: params.roleId,
      details: `Role ${boardRole.role} removed from patient ${boardRole.patientId} by ${admin!.email}`,
    },
  });

  void notifyOfficersOfAdminAction({
    subjectEn: "Board role removed", subjectEs: "Cargo de la junta retirado",
    linesEn: [`${admin!.email} removed the role ${boardRole.role} (record ${params.roleId}).`],
    linesEs: [`${admin!.email} retiró el cargo ${boardRole.role} (registro ${params.roleId}).`],
  });

  // No allow-list to update: board access is the database role plus an org Google account, so removing the last
  // role ends board access on the person's next request.
  return NextResponse.json({ success: true, demoted });
}
