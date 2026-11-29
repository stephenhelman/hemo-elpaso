-- Signed confidentiality pledges outlive the person's record: a snapshot of who signed, and the foreign key clears the
-- id instead of deleting the row. No row is deleted and no table or column is dropped or renamed. The new columns are
-- nullable, so the code already running during a deploy can keep inserting.
BEGIN;

ALTER TABLE "confidentiality_pledges"
  ADD COLUMN "personName" TEXT,
  ADD COLUMN "orgEmail" TEXT,
  ADD COLUMN "textHash" TEXT,
  ADD COLUMN "leftAt" TIMESTAMP(3);

ALTER TABLE "confidentiality_pledges" DROP CONSTRAINT "confidentiality_pledges_patientId_fkey";
ALTER TABLE "confidentiality_pledges" ALTER COLUMN "patientId" DROP NOT NULL;
ALTER TABLE "confidentiality_pledges" ADD CONSTRAINT "confidentiality_pledges_patientId_fkey"
  FOREIGN KEY ("patientId") REFERENCES "patients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill any pledge signed before this migration.
UPDATE "confidentiality_pledges" c
SET "personName" = COALESCE(
  (SELECT NULLIF(btrim(concat_ws(' ', cp."firstName", cp."lastName")), '') FROM "contact_profiles" cp WHERE cp."patientId" = c."patientId"),
  c."signedName")
WHERE c."personName" IS NULL;

-- Only where today's address can still be the one at signing: not voided, not changed since.
UPDATE "confidentiality_pledges" c SET "orgEmail" = lower(btrim(p."email"))
FROM "patients" p
WHERE p."id" = c."patientId" AND c."orgEmail" IS NULL AND c."voidedAt" IS NULL
  AND lower(btrim(p."email")) LIKE '%@hemoelpaso.org'
  AND NOT EXISTS (
    SELECT 1 FROM "audit_logs" a
    WHERE a."action" = 'BOARD_ORG_EMAIL_CHANGED' AND a."resourceId" = p."id" AND a."createdAt" > c."signedAt");

-- pledgeTextHash("en") and pledgeTextHash("es") of version 1 (lib/phone/pledge.ts; check:phone-members compares).
UPDATE "confidentiality_pledges" SET "textHash" = CASE "language"
  WHEN 'en' THEN 'fe268db3953a1c018d559bbfd88971b13012041e0764c98613b6cb6fb50f1b64'
  ELSE 'e3cdfce5569a720725714a7210c4d11bfb31cf7a5e4b79fcfeae1cc31e18f230' END
WHERE "version" = '1' AND "textHash" IS NULL;

-- Already off the board: the date of the last role removal, where the audit log has it.
UPDATE "confidentiality_pledges" c SET "leftAt" = x."at"
FROM (
  SELECT br."patientId", max(a."createdAt") AS "at"
  FROM "board_roles" br
  JOIN "audit_logs" a ON a."resourceId" = br."id" AND a."action" = 'BOARD_ROLE_REMOVED'
  GROUP BY br."patientId") x
WHERE x."patientId" = c."patientId" AND c."leftAt" IS NULL AND x."at" >= c."signedAt"
  AND NOT EXISTS (SELECT 1 FROM "board_roles" r WHERE r."patientId" = c."patientId" AND r."active");

COMMIT;
