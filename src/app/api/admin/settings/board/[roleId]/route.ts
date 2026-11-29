import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { AuditAction } from "@prisma/client";
import { notifyOfficersOfAdminAction } from "@/lib/admin-notice";
import { lockPerson, markPledgesLeft } from "@/lib/phone/members";

interface Props {
  params: { roleId: string };
}

export async function PATCH(req: NextRequest, { params }: Props) {
  const { error } = await requirePermission("canAssignBoardRoles");
  if (error) return error;

  const body = await req.json();
  const { fromEmail } = body;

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
  // (admins are never downgraded) and their signed pledges note when they left. All or nothing.
  const demoted = await prisma.$transaction(async (tx) => {
    await lockPerson(tx, boardRole.patientId);
    await tx.boardRole.update({ where: { id: params.roleId }, data: { active: false } });
    if ((await tx.boardRole.count({ where: { patientId: boardRole.patientId, active: true } })) > 0) return false;
    await markPledgesLeft(tx, boardRole.patientId);
    const res = await tx.patient.updateMany({ where: { id: boardRole.patientId, role: "board" }, data: { role: "patient" } });
    return res.count > 0;
  });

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
