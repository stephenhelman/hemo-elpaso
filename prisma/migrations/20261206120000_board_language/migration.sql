-- A board member's chosen language for the admin side. Additive and nullable: no row changes, and the code already
-- running during a deploy keeps working. No table or column is dropped or renamed.
ALTER TABLE "patients" ADD COLUMN "boardLanguage" TEXT;
