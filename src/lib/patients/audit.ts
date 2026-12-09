import { AuditAction } from "@prisma/client";
import { prisma } from "@/lib/db";
import { auditData } from "@/lib/audit";

/**
 * Audit entries for patient admin actions. `details` must never contain
 * diagnoses or contact details: use ids and field NAMES only.
 */
export async function auditPatient(
  adminId: string,
  action: AuditAction,
  patientId: string | null,
  details: string,
) {
  await prisma.auditLog.create({
    data: auditData({
      actorType: "board",
      actorPatientId: adminId, // the acting board user
      action,
      resourceType: "Patient",
      resourceId: patientId,
      details,
    }),
  });
}
