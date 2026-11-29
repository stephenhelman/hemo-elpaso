-- Board members' own phone line settings and the confidentiality pledge. Additive only: two new tables.
-- Neither holds a phone number (the numbers stay in app_settings "phone.routing"; ringNumberId points at one).

-- CreateTable
CREATE TABLE "phone_members" (
    "patientId" TEXT NOT NULL,
    "speaksEn" BOOLEAN NOT NULL DEFAULT false,
    "speaksEs" BOOLEAN NOT NULL DEFAULT false,
    "available" BOOLEAN NOT NULL DEFAULT false,
    "hours" JSONB,
    "ringNumberId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "phone_members_pkey" PRIMARY KEY ("patientId")
);

-- CreateTable
CREATE TABLE "confidentiality_pledges" (
    "id" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "signedName" TEXT NOT NULL,
    "signedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "voidedAt" TIMESTAMP(3),
    "voidReason" TEXT,

    CONSTRAINT "confidentiality_pledges_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "confidentiality_pledges_language_check" CHECK ("language" IN ('en', 'es'))
);

-- CreateIndex
CREATE INDEX "confidentiality_pledges_patientId_version_idx" ON "confidentiality_pledges"("patientId", "version");

-- AddForeignKey
ALTER TABLE "phone_members" ADD CONSTRAINT "phone_members_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "patients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "confidentiality_pledges" ADD CONSTRAINT "confidentiality_pledges_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "patients"("id") ON DELETE CASCADE ON UPDATE CASCADE;
