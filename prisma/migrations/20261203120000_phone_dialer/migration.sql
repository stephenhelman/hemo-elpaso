-- Board dialer. Additive only: one table and two audit actions. The table holds ids, codes and times, never a phone
-- number. The permission (canUseDialer) needs no row: the matrix starts from the code defaults (President, Vice President).

ALTER TYPE "AuditAction" ADD VALUE 'PHONE_DIALER_CALL';
ALTER TYPE "AuditAction" ADD VALUE 'PHONE_DIALER_OUTCOME';

-- CreateTable
CREATE TABLE "phone_calls" (
    "id" TEXT NOT NULL,
    "callSid" TEXT,
    "mode" TEXT NOT NULL,
    "userId" TEXT,
    "householdId" TEXT NOT NULL,
    "memberId" TEXT,
    "purpose" TEXT NOT NULL,
    "eventId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "dialedAt" TIMESTAMP(3),
    "answeredAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "durationSeconds" INTEGER,
    "dialStatus" TEXT,
    "outcome" TEXT,
    "outcomeAt" TIMESTAMP(3),

    CONSTRAINT "phone_calls_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "phone_calls_mode_check" CHECK ("mode" IN ('browser', 'phone')),
    CONSTRAINT "phone_calls_purpose_check" CHECK ("purpose" IN ('invitation', 'confirmation', 'verification')),
    CONSTRAINT "phone_calls_event_check" CHECK (("purpose" = 'verification') = ("eventId" IS NULL)),
    CONSTRAINT "phone_calls_outcome_check" CHECK ("outcome" IS NULL
      OR ("purpose" = 'verification' AND "outcome" IN ('REACHED_CONFIRMED', 'NO_ANSWER', 'WRONG_NUMBER', 'CALLBACK_NEEDED'))
      OR ("purpose" <> 'verification' AND "outcome" IN ('REACHED', 'VOICEMAIL', 'NO_ANSWER', 'WRONG_NUMBER', 'CALLBACK_NEEDED')))
);

-- CreateIndex
CREATE UNIQUE INDEX "phone_calls_callSid_key" ON "phone_calls"("callSid");

-- CreateIndex
CREATE INDEX "phone_calls_householdId_createdAt_idx" ON "phone_calls"("householdId", "createdAt");

-- CreateIndex
CREATE INDEX "phone_calls_userId_createdAt_idx" ON "phone_calls"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "phone_calls_createdAt_idx" ON "phone_calls"("createdAt");

-- AddForeignKey
ALTER TABLE "phone_calls" ADD CONSTRAINT "phone_calls_userId_fkey" FOREIGN KEY ("userId") REFERENCES "patients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phone_calls" ADD CONSTRAINT "phone_calls_householdId_fkey" FOREIGN KEY ("householdId") REFERENCES "patients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "phone_calls" ADD CONSTRAINT "phone_calls_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "household_members"("id") ON DELETE SET NULL ON UPDATE CASCADE;
