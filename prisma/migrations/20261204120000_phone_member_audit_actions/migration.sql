-- Audit actions for the board's phone settings and the confidentiality pledge. Additive only.
ALTER TYPE "AuditAction" ADD VALUE 'PHONE_MEMBER_CHANGED';
ALTER TYPE "AuditAction" ADD VALUE 'PHONE_PLEDGE_SIGNED';
ALTER TYPE "AuditAction" ADD VALUE 'PHONE_ELIGIBILITY_CLEARED';
