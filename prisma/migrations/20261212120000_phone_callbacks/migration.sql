-- Phase 6 (feat/phone-callbacks): a voicemail's return call can be assigned to a board member, who dials it through the
-- dialer without seeing the number. Additive, EXCEPT the one loosening below (phone_calls.householdId allows NULL).
ALTER TYPE "AuditAction" ADD VALUE 'VOICEMAIL_CALLBACK_ASSIGNED';
ALTER TYPE "AuditAction" ADD VALUE 'VOICEMAIL_CALLBACK_UNASSIGNED';
ALTER TYPE "AuditAction" ADD VALUE 'VOICEMAIL_CALLBACK_DONE';
ALTER TYPE "EmailTemplateType" ADD VALUE 'CALLBACK_NOTICE';

ALTER TABLE "phone_voicemails"
  ADD COLUMN "callbackAssigneeId" TEXT,
  ADD COLUMN "callbackAssignedById" TEXT,
  ADD COLUMN "callbackAssignedAt" TIMESTAMP(3),
  ADD COLUMN "callbackNoticeSentAt" TIMESTAMP(3),
  ADD COLUMN "callbackDoneAt" TIMESTAMP(3),
  ADD COLUMN "callbackDoneOutcome" TEXT;
CREATE INDEX "phone_voicemails_callbackAssigneeId_status_idx" ON "phone_voicemails"("callbackAssigneeId", "status");

ALTER TABLE "phone_calls" ADD COLUMN "voicemailId" TEXT;
-- NOT additive: a loosening. To restore NOT NULL, first delete the callback rows: DELETE FROM phone_calls WHERE purpose = 'callback'.
ALTER TABLE "phone_calls" ALTER COLUMN "householdId" DROP NOT NULL;
CREATE INDEX "phone_calls_voicemailId_createdAt_idx" ON "phone_calls"("voicemailId", "createdAt");
ALTER TABLE "phone_calls" ADD CONSTRAINT "phone_calls_target_check" CHECK (
  (purpose = 'callback' AND "voicemailId" IS NOT NULL AND "householdId" IS NULL) OR
  (purpose <> 'callback' AND "householdId" IS NOT NULL AND "voicemailId" IS NULL)
);
