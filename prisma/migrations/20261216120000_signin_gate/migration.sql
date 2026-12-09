-- Sign-in gate: Turnstile passes and the code-request log (keyed hashes only), and the sign-in code email kind. Additive only.
ALTER TYPE "EmailTemplateType" ADD VALUE 'SIGNIN_CODE';

CREATE TABLE "signin_passes" (
    "id" TEXT NOT NULL,
    "emailHmac" TEXT NOT NULL,
    "lang" TEXT NOT NULL,
    "ipHash" TEXT NOT NULL,
    "sendsLeft" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "signin_passes_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "signin_passes_emailHmac_key" ON "signin_passes"("emailHmac");

CREATE TABLE "signin_code_events" (
    "id" TEXT NOT NULL,
    "emailHmac" TEXT NOT NULL,
    "ipHash" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "signin_code_events_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "signin_code_events_emailHmac_createdAt_idx" ON "signin_code_events"("emailHmac", "createdAt");
CREATE INDEX "signin_code_events_createdAt_idx" ON "signin_code_events"("createdAt");
