-- Phase 6 (feat/phone-callbacks), part 2: the three CHECKs the dialer migration put on phone_calls know only three purposes.
-- Each is replaced by the same rule plus "callback" (no event, and its own four results). Every existing row satisfies the new
-- rules (they only widen what is allowed for a purpose that did not exist). To go back: delete the callback rows first
-- (DELETE FROM phone_calls WHERE purpose = 'callback'), then restore the old definitions (see docs/overhaul/RESTORE.md).
ALTER TABLE "phone_calls" DROP CONSTRAINT "phone_calls_purpose_check";
ALTER TABLE "phone_calls" ADD CONSTRAINT "phone_calls_purpose_check" CHECK ("purpose" IN ('invitation', 'confirmation', 'verification', 'callback'));

ALTER TABLE "phone_calls" DROP CONSTRAINT "phone_calls_event_check";
ALTER TABLE "phone_calls" ADD CONSTRAINT "phone_calls_event_check" CHECK (("purpose" IN ('invitation', 'confirmation')) = ("eventId" IS NOT NULL));

ALTER TABLE "phone_calls" DROP CONSTRAINT "phone_calls_outcome_check";
ALTER TABLE "phone_calls" ADD CONSTRAINT "phone_calls_outcome_check" CHECK ("outcome" IS NULL
  OR ("purpose" = 'verification' AND "outcome" IN ('REACHED_CONFIRMED', 'NO_ANSWER', 'WRONG_NUMBER', 'CALLBACK_NEEDED'))
  OR ("purpose" IN ('invitation', 'confirmation') AND "outcome" IN ('REACHED', 'VOICEMAIL', 'NO_ANSWER', 'WRONG_NUMBER', 'CALLBACK_NEEDED'))
  OR ("purpose" = 'callback' AND "outcome" IN ('REACHED', 'VOICEMAIL', 'NO_ANSWER', 'WRONG_NUMBER')));
