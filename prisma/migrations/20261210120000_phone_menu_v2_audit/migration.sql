-- Phase 4, part B: the "New phone menu" switch (app_settings key phone.menu_v2) is audited. Additive only.
ALTER TYPE "AuditAction" ADD VALUE 'PHONE_MENU_V2_ON';
ALTER TYPE "AuditAction" ADD VALUE 'PHONE_MENU_V2_OFF';
