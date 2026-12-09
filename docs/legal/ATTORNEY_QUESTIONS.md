# Questions for the attorney

**Status (2026-12-03).** No question has a recorded answer yet.

- **Cover features that are live today:** 1, 2, 3, 4, 5, 7, 8, 15, 16, 18, 20, 23, 31, 40. Also 13 and 14 (family page:
  the public privacy page shows it as available since November 24, 2026).
- **Phone line (not yet announced):** 26, 28, 29, 30, 32 to 39. The phone switches were turned on November 28, 2026
  and are being turned off until the board approves; the website still publishes the earlier number.
- **Features not built or not switched on:** 9, 10, 11, 12, 19, 21, 22, 24, 25, 27, 41.
- **Superseded:** 6, 17.

The version written for the attorney, grouped by urgency, is `ATTORNEY_LETTER.md`. Keep the two in step.

1. **Texas Health & Safety Code chapter 181.** Does HOEP's collection of self-reported diagnoses make it a "covered entity" under Texas's medical records privacy law? If so, what does it require of us (training for board members who handle the data, notices, breach procedures)?
2. **HIPAA.** Confirm it doesn't apply, since HOEP isn't a health care provider or health plan and doesn't bill for care.
3. **Children.** Is the parent/guardian attestation enough for children's information and photos, or is more needed?
    *Interim position:* we rely on the parent or guardian statement (or the guardian’s permission), collect limited details about each child, and publish a child’s photo only with a parent’s or guardian’s photo consent.
4. **Email.** Do event invitations count as commercial email under CAN-SPAM? If so, must they include a postal address, and is HOEP's unsubscribe link enough?
5. **Browser-side services.** Is disclosure in this policy enough for the Cloudflare bot check, the Google map and the board sign-in service, or do we need a cookie notice?
6. **Consent records.** *Superseded: only a test household was ever registered under v1, so no family needs to re-confirm.* Families who registered under consent version v1 (before this policy existed): do they need to re-confirm under v2?
7. **Breach notification.** What would Texas law require us to do, and by when, if this information were exposed?
8. **Bilingual policies.** Should the English and Spanish versions both be legally binding, and what happens if they differ?
    *Interim position:* both languages are published; the Terms and the Children and Age Policy say English prevails if they differ, and the Privacy Policy page says nothing on this.

## Added 2026-11-23: family sign-in, verification, invitation logging

Context: `docs/overhaul/PHASE0_DRAFTS.md` has the draft wording these questions refer to. Items 9 to 19 are new.

9. **Verification result and chapter 181.** Question 1 asks whether collecting self-reported diagnoses makes HOEP a "covered entity". Does keeping a *confirmed* diagnosis (a result reviewed from a provider's letter, with the date and reviewer) change the answer, even though we delete the letter?
10. **Conditioning benefits on verification.** HOEP will include only verified households in invitations to diagnosis-specific events (after a 60-day window), and will later require verification for assistance and scholarships. Is a notice in the policy enough, or does this need consent, an appeal route, or other safeguards? Is a 60-day window reasonable?
11. **Handling the letter.** The letter is read by the President or Vice President and deleted when they decide; only the result is kept (no expiry). Does anything require us to keep the letter, or to delete the result sooner? What must the deletion cover (backups, the Cloudflare R2 copy, logs)?
12. **Children.** A parent or guardian may upload a letter about a child. Is the guardian attestation plus the `verification` consent enough, or is more needed for a minor's health information?
13. **Sign-in notice.** Is the "you are signed in to your family page" notice enough, or should signing in record a consent? Does an emailed one-time link count as sufficient proof of identity for a family to see and change its own household information?
14. **Terms of use.** Wording for the "Your family page" clause (sign-in links are personal; HOEP may suspend access for misuse).
15. **Sign-in emails.** Is a one-time sign-in link a transactional message the person requested (sent even if they withdrew contact consent), or a message that needs consent? We plan to treat it as transactional.
16. **Social sign-in.** If families may sign in with Google, Facebook or Apple through Auth0, is naming those providers in the provider table enough, or is a cookie or tracking notice needed? Builds on question 5.
17. **Text messages (later phase).** *Superseded: families sign in with Google, Apple, Facebook or a one-time code sent by email; no sign-in codes are sent by text. Text opt-in wording and STOP/HELP are question 23.* Before we send sign-in codes by text through Twilio Verify: what consent wording is required (TCPA), how must STOP and help replies be handled, and must Twilio be listed as a provider in the policy?
18. **Invitation logging.** We will log every automatic match and every manual removal (with a required reason code) in the access log, using ids only, and show a per-event report to the President and Vice President. Are there concerns about keeping this for 3 years, about removal reasons, or about excluding a household from an invitation by hand?
19. **Existing households.** The policy says that if a change affects how we use information already given, we will ask for consent again. Do verification and family sign-in count? Households registered under consent v2 (policy written before these features): what must we send them, and when can the 60-day window start for them?

## Added with Privacy Policy v2 (2026-11-24)

20. **“Not yet available” in a published policy.** Is describing planned features as “Not yet available” in a published policy acceptable, with the status changing automatically (to “Available since <date>”) when a feature launches?
21. **Live event audio and caption text.** Does sending live event audio to Deepgram and caption text to Anthropic need anything beyond disclosure? Do we need data processing agreements with them?
22. **Recording notice.** Is the event notice (invitation, RSVP page, door sign, spoken opener) enough for recordings, or does every attendee need the photo and video consent?
23. **Text-message opt-in.** Do the text-message opt-in wording and the STOP/HELP language meet TCPA and carrier rules for a nonprofit?
24. **Unnamed quotes.** Are unnamed quotes from transcripts acceptable with the RSVP-page notice alone?
25. **Assistance and payment records.** What retention period should apply to assistance applications and payment records?

## Added with Privacy Policy v3: the phone line (2026-11-27)

Context: `docs/legal/POLICY_V3_DRAFT.md` and `docs/overhaul/PHONE_AUDIT.md`.

26. **Whether HIPAA applies to HOEP.** Question 2 assumed it doesn't. Please confirm that for the phone line too: callers
    may say health information in a voicemail even though the greeting asks them not to. Is HOEP a covered entity or a
    business associate (for example through work with a treatment center)? If HIPAA does apply, what must change (an
    agreement with Twilio, which Twilio services may be used, notices, breach rules)?
27. **Texas quiet hours for consented texts.** Do Texas calling-hour and telephone-solicitation rules, including the 2025
    changes (SB 140), apply to event reminders and announcements that a nonprofit texts to people who agreed to them? Is
    registration required? We plan to send 9 a.m. to 8 p.m. Monday to Saturday and noon to 8 p.m. Sunday, El Paso time.
    (Our sources disagree; see the audit.)
28. **Voicemail retention.** Is deleting voicemail after 30 days acceptable? Is there anything we must keep longer (a
    report of an incident or a complaint, a legal hold), and what should the board do when that happens? Is 1 year right
    for call records (number, time, length)?
29. **Recording notice.** Is the spoken notice before the beep ("It will be recorded") enough for callers, including
    callers in New Mexico or Mexico? Is leaving a message enough as consent?
30. **A health detail left anyway.** If a caller leaves medical details despite the request, do any duties follow beyond
    limiting access to the President and Vice President and deleting it on schedule?
31. **Keeping signed pledges.** We keep a board member's signed confidentiality pledge permanently (their name, HOEP
    email, the pledge version and the dates they signed and left), and the Privacy Policy says so. Is that acceptable
    when the board member asks us to delete their record? If not, how long may we keep it, and what must we tell them?
    *Interim position:* we keep a signed pledge for 7 years after the member leaves the board, even if they ask us to delete their record, then the daily job deletes it.

## Added with the phone line

32. **Ring-limit hashing.** To limit repeat calls we keep a keyed one-way code of the caller's number for up to about 2
    days, and a call id, a count and the time for 1 year. The call id also appears in our phone provider's records, which
    hold the number. Is the code, or the call id, personal information we must act on in a deletion request?
    *Interim position:* we treat the code as information about the caller: cleared within 2 days, and on request we delete the code and any call records we can match (by hand, `RUNBOOK.md`).
33. **Callbacks by board members who aren't officers.** The President or Vice President may ask any pledged board member
    to return one message's call. They never see the number or hear the message, but they learn that this person called a
    bleeding-disorder organization once the person answers. Is the pledge plus access to that single assignment enough?
34. **Texas Chapter 181 and voicemail.** Does Texas Health and Safety Code Chapter 181 apply to HOEP when a caller leaves
    health details in a voicemail? If so, what must change?
35. **Board members' personal phones.** Calls ring board members on their own phones, which then hold HOEP's number in
    their call history. Callers' numbers are not shown. Is anything more needed (a written phone policy, for example)?
36. **The closed notice.** While the line is closed, every call hears the notice and the end date, then voicemail. Is the
    recording notice given there enough?
37. **The pledge on fallback paths.** Today's fixed menu and the fallback number do not check that the person rung has
    signed the pledge. Our policy says people who may answer first sign it. Is the board's own assurance enough?
    *Interim position:* we rely on the board’s own check: before the phone line is switched on, everyone who can be rung, the fallback number’s holder included, must have signed (`RUNBOOK.md`).
38. **Early deletion of provider records.** Our provider keeps call records with callers' numbers for 1 year. If a caller
    asks for earlier deletion we delete them by number. A message left with a hidden number may not be matched. Is that
    acceptable, and what must we tell the caller?
39. **Event calls by board members who aren't officers.** A pledged board member (for example a Member at Large) may call
    families about an event that isn't aimed at any diagnosis. They see each family's name, language, household size, the
    event and the last call's result, never a phone number or health information. May non-officers see names and household
    size for this purpose? Does being listed (a family known to a bleeding-disorder organization) need anything more?

## Added with registration at the door

40. **Witnessed verbal consent.** At an event a board member reads each consent aloud, ticks the person's spoken answer
    and is recorded as witness; nothing is signed and no recording is made. This covers health information (the person's
    own and their minors'), the guardian statement for those minors, photos and video, text messages and the newsletter,
    and adults who are present confirming for themselves, including their own health information, which the board
    member types. Is witnessed verbal consent enough for health information and
    for minors (including under Texas Health and Safety Code Chapter 181)? If not, what must we collect (a signature on
    screen or paper, for example), and what must we do about consents already taken this way?

## Added with door registration follow-up (2026-12-03)

41. May a board member who is not the President or Vice President ask at an event whether a family is affected by a bleeding disorder, and record a diagnosis the family states, if they can't view it after saving and have signed the confidentiality pledge? Does witnessed verbal consent cover this (see 40), including for minors and under Texas Health and Safety Code Chapter 181? Is the yes / no / not sure answer itself health information?

## Added with the health-information encryption plan (2026-12-09)

42. **Encryption and breach notice.** We plan to encrypt stated diagnoses field by field in our database, with the key
    held apart from the database. If the database were exposed but the key was not, does that change what Texas law
    requires us to do or whom we must notify (see 7)?
43. **Old diagnosis letters and unused records.** Features we removed left records in our database and, possibly,
    diagnosis letters in file storage. May we delete them now, or must any be kept, and for how long? If a letter could
    have been opened by anyone who had its web address, must we tell the family or anyone else?
44. **Saying what is encrypted.** We plan to say: "The diagnoses you tell us are encrypted in our database. Our website
    unlocks them only to show or use them as this policy describes. Names, email addresses, phone numbers and mailing
    addresses are protected by access limits but are not encrypted field by field." Is that accurate enough to publish
    and to say at a town hall? Do families need notice or new consent?
