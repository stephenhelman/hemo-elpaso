-- Phase 4: which new-menu version a voicemail's call used (labels in the voicemail list come from it), and the audit
-- actions of the closed switch. Additive only. No foreign key: menu versions are never deleted.
ALTER TABLE "phone_voicemails" ADD COLUMN "menuVersionId" TEXT;
ALTER TYPE "AuditAction" ADD VALUE 'PHONE_CLOSED_SET';
ALTER TYPE "AuditAction" ADD VALUE 'PHONE_CLOSED_CLEARED';
