-- feat/dialer-household-call: the President and Vice President can call a household's primary contact about anything from
-- the household record (purpose "general", with a fixed reason code). The column is additive. The two CHECK replacements
-- are not: each is the same rule plus "general". Every existing row has no reason and one of the older purposes, so all
-- three rules hold for it. To go back: delete the general rows first (DELETE FROM phone_calls WHERE purpose = 'general'),
-- then restore the earlier CHECKs (docs/overhaul/RESTORE.md).
ALTER TABLE "phone_calls" ADD COLUMN "reason" TEXT;

ALTER TABLE "phone_calls" DROP CONSTRAINT "phone_calls_purpose_check";
ALTER TABLE "phone_calls" ADD CONSTRAINT "phone_calls_purpose_check" CHECK ("purpose" IN ('invitation', 'confirmation', 'verification', 'callback', 'general'));

ALTER TABLE "phone_calls" DROP CONSTRAINT "phone_calls_outcome_check";
ALTER TABLE "phone_calls" ADD CONSTRAINT "phone_calls_outcome_check" CHECK ("outcome" IS NULL
  OR ("purpose" = 'verification' AND "outcome" IN ('REACHED_CONFIRMED', 'NO_ANSWER', 'WRONG_NUMBER', 'CALLBACK_NEEDED'))
  OR ("purpose" IN ('invitation', 'confirmation', 'general') AND "outcome" IN ('REACHED', 'VOICEMAIL', 'NO_ANSWER', 'WRONG_NUMBER', 'CALLBACK_NEEDED'))
  OR ("purpose" = 'callback' AND "outcome" IN ('REACHED', 'VOICEMAIL', 'NO_ANSWER', 'WRONG_NUMBER')));

-- "IS NOT NULL" is not redundant: NULL IN (...) is unknown, and a CHECK lets unknown through.
ALTER TABLE "phone_calls" ADD CONSTRAINT "phone_calls_reason_check" CHECK (
  ("purpose" = 'general' AND "reason" IS NOT NULL AND "reason" IN ('follow_up', 'registration', 'event_logistics', 'other')) OR
  ("purpose" <> 'general' AND "reason" IS NULL)
);
