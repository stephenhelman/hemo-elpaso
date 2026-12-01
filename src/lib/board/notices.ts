/**
 * Officer notices for changes made on Settings → Board. Record ids and role codes only: never an address, a name or
 * family data. Each returns at once and the send finishes in the background (lib/background.ts).
 * Role assignment and removal have their notices where they happen (./assign.ts, ./remove.ts).
 */
import type { BoardRoleType } from "@prisma/client";
import { notifyOfficersOfAdminAction } from "@/lib/admin-notice";
import { inBackground } from "@/lib/background";
import { prisma } from "@/lib/db";
import { TERMS } from "@/translation/terms";

/** The record's active role codes, as a closing sentence for the notice. */
async function activeRoles(patientId: string): Promise<{ en: string; es: string }> {
  const rows = await prisma.boardRole.findMany({ where: { patientId, active: true }, select: { role: true }, orderBy: { role: "asc" } });
  const list = rows.map((r) => r.role).join(", ");
  return { en: `Active roles: ${list || "none"}.`, es: `${TERMS.roles[0].toUpperCase()}${TERMS.roles.slice(1)} activos: ${list || "ninguno"}.` };
}

export function announceSendAsChanged(i: { actorId: string; roleId: string; role: BoardRoleType }): void {
  inBackground("board-send-as-notice", () => notifyOfficersOfAdminAction({
    subjectEn: "Board send-as address changed", subjectEs: `Cambió la dirección de envío de un ${TERMS.role}`,
    linesEn: [`Record ${i.actorId} changed the send-as address of the role ${i.role} (role record ${i.roleId}).`],
    linesEs: [`El registro ${i.actorId} cambió la dirección de envío del ${TERMS.role} ${i.role} (registro del ${TERMS.role} ${i.roleId}).`],
  }));
}

export function announceOrgEmailChanged(i: { actorId: string; patientId: string }): void {
  inBackground("board-org-email-notice", async () => {
    const roles = await activeRoles(i.patientId);
    return notifyOfficersOfAdminAction({
      subjectEn: "Board HOEP email changed", subjectEs: "Cambió el correo de HOEP en un registro de la junta",
      linesEn: [`Record ${i.actorId} changed the HOEP email on the board record ${i.patientId}. ${roles.en}`],
      linesEs: [`El registro ${i.actorId} cambió el correo de HOEP en el registro de la junta ${i.patientId}. ${roles.es}`],
    });
  });
}

export function announceOrgSignInUnlinked(i: { actorId: string; patientId: string; identityId: string }): void {
  inBackground("board-sign-in-unlinked-notice", async () => {
    const roles = await activeRoles(i.patientId);
    return notifyOfficersOfAdminAction({
      subjectEn: "Board HOEP sign-in unlinked", subjectEs: "Se desvinculó un inicio de sesión de HOEP",
      linesEn: [`Record ${i.actorId} unlinked a HOEP sign-in (sign-in record ${i.identityId}) from the board record ${i.patientId}. ${roles.en}`],
      linesEs: [`El registro ${i.actorId} desvinculó un inicio de sesión de HOEP (registro de inicio de sesión ${i.identityId}) del registro de la junta ${i.patientId}. ${roles.es}`],
    });
  });
}
