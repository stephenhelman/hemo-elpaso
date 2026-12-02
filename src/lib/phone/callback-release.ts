/**
 * Ends a board member's callbacks when they can no longer take them (left the board, record deleted, organization email
 * changed). Its own small file so lib/phone/members.ts can call it without a cycle. Ids only, no numbers.
 */
import { AuditAction, type Prisma } from "@prisma/client";
import { auditData } from "@/lib/audit";

export type ReleaseReason = "left_board" | "record_deleted" | "eligibility_cleared";

/** Run inside the transaction that changes the person. Returns how many callbacks were taken back. */
export async function releaseCallbacksOf(tx: Prisma.TransactionClient, patientId: string, reason: ReleaseReason): Promise<number> {
  const rows = await tx.phoneVoicemail.findMany({ where: { callbackAssigneeId: patientId, status: "ready" }, select: { id: true } });
  for (const row of rows) {
    const done = await tx.phoneVoicemail.updateMany({
      where: { id: row.id, callbackAssigneeId: patientId },
      data: { callbackAssigneeId: null, callbackAssignedById: null, callbackAssignedAt: null, callbackNoticeSentAt: null, callbackDoneAt: null, callbackDoneOutcome: null },
    });
    if (done.count !== 1) continue;
    await tx.auditLog.create({
      data: auditData({
        actorType: "system", action: AuditAction.VOICEMAIL_CALLBACK_UNASSIGNED, resourceType: "PhoneVoicemail", resourceId: row.id,
        details: "Voicemail callback unassigned", changes: { from: patientId, reason },
      }),
    });
  }
  return rows.length;
}
