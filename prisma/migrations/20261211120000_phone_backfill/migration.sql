-- Phase 5 (feat/phone-backfill): backup lists are audited; the rotation counter; ring limits. Additive only.
ALTER TYPE "AuditAction" ADD VALUE 'PHONE_MENU_BACKUPS_CHANGED';

CREATE TABLE "phone_backup_rotation" (
    "optionId" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "cursor" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "phone_backup_rotation_pkey" PRIMARY KEY ("optionId","language")
);

CREATE TABLE "phone_ring_attempts" (
    "callSid" TEXT NOT NULL,
    "callerHash" TEXT,
    "legs" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "phone_ring_attempts_pkey" PRIMARY KEY ("callSid")
);
CREATE INDEX "phone_ring_attempts_createdAt_idx" ON "phone_ring_attempts"("createdAt");
CREATE INDEX "phone_ring_attempts_callerHash_createdAt_idx" ON "phone_ring_attempts"("callerHash", "createdAt");
