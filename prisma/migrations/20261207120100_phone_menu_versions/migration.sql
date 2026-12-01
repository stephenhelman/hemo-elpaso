-- Phone menu versions, and today's fixed menu as version 1. Additive only: one new table. Nothing reads it for calls yet.

-- CreateTable
CREATE TABLE "phone_menu_versions" (
    "id" TEXT NOT NULL,
    "number" SERIAL NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "origin" TEXT NOT NULL DEFAULT 'draft',
    "definition" JSONB NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "editedById" TEXT,
    "editedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "testId" TEXT,
    "testRevision" INTEGER,
    "testExpiresAt" TIMESTAMP(3),
    "testCallSid" TEXT,
    "testedRevision" INTEGER,
    "testedById" TEXT,
    "testedAt" TIMESTAMP(3),
    "submittedById" TEXT,
    "submittedAt" TIMESTAMP(3),
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "rejectedById" TEXT,
    "rejectedAt" TIMESTAMP(3),
    "discardedById" TEXT,
    "discardedAt" TIMESTAMP(3),
    "replacedId" TEXT,
    "restoredFromId" TEXT,

    CONSTRAINT "phone_menu_versions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "phone_menu_status" CHECK ("status" IN ('draft', 'submitted', 'approved', 'rejected', 'discarded')),
    CONSTRAINT "phone_menu_origin" CHECK ("origin" IN ('draft', 'rollback', 'migration')),
    -- a rollback or the converted version is never a draft
    CONSTRAINT "phone_menu_non_draft" CHECK ("origin" = 'draft' OR "status" = 'approved'),
    -- only this migration's own row is "approved by the migration"; a rollback names who did it and what it copied
    CONSTRAINT "phone_menu_migration_row" CHECK ("origin" <> 'migration' OR "id" = '00000000-0000-4000-8000-000000000001'),
    CONSTRAINT "phone_menu_rollback" CHECK ("origin" <> 'rollback' OR ("approvedById" IS NOT NULL AND "restoredFromId" IS NOT NULL)),
    CONSTRAINT "phone_menu_approved_at" CHECK ("status" <> 'approved' OR "approvedAt" IS NOT NULL),
    -- nobody approves their own draft, whatever the permissions say
    CONSTRAINT "phone_menu_not_own" CHECK ("status" <> 'approved' OR "origin" <> 'draft' OR (
        "approvedById" IS NOT NULL AND "createdById" IS NOT NULL AND "approvedById" <> "createdById"
        AND "approvedById" IS DISTINCT FROM "editedById" AND "approvedById" IS DISTINCT FROM "submittedById")),
    -- a draft is submitted or approved only when a test call heard exactly this revision
    CONSTRAINT "phone_menu_tested" CHECK ("status" NOT IN ('submitted', 'approved') OR "origin" <> 'draft' OR (
        "testedRevision" IS NOT NULL AND "testedRevision" = "revision" AND "submittedById" IS NOT NULL))
);

-- CreateIndex
CREATE UNIQUE INDEX "phone_menu_versions_number_key" ON "phone_menu_versions"("number");

-- CreateIndex
CREATE INDEX "phone_menu_versions_status_approvedAt_idx" ON "phone_menu_versions"("status", "approvedAt");

-- One open draft at a time: every open row has origin 'draft' (phone_menu_non_draft), so one value, once.
CREATE UNIQUE INDEX "phone_menu_versions_one_open" ON "phone_menu_versions"("origin") WHERE "status" IN ('draft', 'submitted');

-- Version 1: today's menu, approved by this migration (no person). Must equal versionOne() in
-- src/lib/phone/menu/version-one.ts (npm run check:phone-menu).
INSERT INTO "phone_menu_versions" ("id", "status", "origin", "approvedAt", "definition")
VALUES ('00000000-0000-4000-8000-000000000001', 'approved', 'migration', CURRENT_TIMESTAMP, $menu$
{
  "schema": 1,
  "options": [
    {
      "id": "events",
      "type": "ring",
      "en": { "label": "Events", "menuText": "For events", "screen": { "en": "for the events line", "es": "para la línea de eventos" } },
      "es": { "label": "Eventos", "menuText": "Para eventos", "screen": { "en": "for the Spanish line", "es": "para la línea en español" } }
    },
    {
      "id": "officer",
      "type": "ring",
      "en": { "label": "Officer", "menuText": "To speak with an officer", "screen": { "en": "for an officer", "es": "para un directivo" } },
      "es": { "label": "Directivo", "menuText": "Para hablar con un directivo", "screen": { "en": "for an officer", "es": "para un directivo" } }
    }
  ]
}
$menu$::jsonb);
