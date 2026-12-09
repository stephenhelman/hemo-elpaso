-- Door staff: per-person grant, "health info pending" with a ticket code, and audit actions. Additive only.
ALTER TYPE "AuditAction" ADD VALUE 'DOOR_STAFF_GRANTED';
ALTER TYPE "AuditAction" ADD VALUE 'DOOR_STAFF_REVOKED';
ALTER TYPE "AuditAction" ADD VALUE 'DOOR_STAFF_HOURS_CHANGED';
ALTER TYPE "AuditAction" ADD VALUE 'DOOR_SEARCH';
ALTER TYPE "AuditAction" ADD VALUE 'DOOR_FAMILY_VIEWED';
ALTER TYPE "AuditAction" ADD VALUE 'DOOR_LIST_VIEWED';
ALTER TYPE "AuditAction" ADD VALUE 'DOOR_HEALTH_VIEWED';
ALTER TYPE "AuditAction" ADD VALUE 'DOOR_HEALTH_FINISHED';

ALTER TABLE "patients" ADD COLUMN "healthPendingAt" TIMESTAMP(3);
ALTER TABLE "patients" ADD COLUMN "healthFinishedAt" TIMESTAMP(3);
ALTER TABLE "patients" ADD COLUMN "healthFinishedByPatientId" TEXT;
ALTER TABLE "patients" ADD COLUMN "doorTicketCode" TEXT;
CREATE UNIQUE INDEX "patients_registeredAtEventId_doorTicketCode_key" ON "patients"("registeredAtEventId", "doorTicketCode");
CREATE INDEX "patients_healthPendingAt_idx" ON "patients"("healthPendingAt");

CREATE TABLE "door_staff_grants" (
    "id" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "grantedByPatientId" TEXT NOT NULL,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),
    "revokedByPatientId" TEXT,
    CONSTRAINT "door_staff_grants_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "door_staff_grants_patientId_idx" ON "door_staff_grants"("patientId");
CREATE UNIQUE INDEX "door_staff_grants_open_key" ON "door_staff_grants"("patientId") WHERE "revokedAt" IS NULL;
