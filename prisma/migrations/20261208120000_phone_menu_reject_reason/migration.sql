-- The President's reason for rejecting a draft menu (optional, 300 characters). Shown to the settings account on the
-- menu page. Never emailed and never written to the audit log. Additive only.
ALTER TABLE "phone_menu_versions" ADD COLUMN "rejectedReason" TEXT;
ALTER TABLE "phone_menu_versions" ADD CONSTRAINT "phone_menu_reject_reason" CHECK ("rejectedReason" IS NULL OR ("status" = 'rejected' AND char_length("rejectedReason") <= 300));
