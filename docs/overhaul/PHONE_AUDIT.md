# Phone system: audit, decisions and plan

Audit date: 2026-11-25 (read-only, from the code and a few web searches). Decisions added the same day.

Phases: (1) main number with a bilingual menu, call forwarding and voicemail; (2) a browser dialer for board members
with HOEP caller ID, outcomes logged; (3) SMS reminders after 10DLC approval, only to households with texting consent;
(4) a standing conference line and officer numbers.

## Decisions

These override anything in the audit below that says otherwise.

| Topic | Decision |
| --- | --- |
| Menu | ~~1 events (English), 2 Spanish, 3 officer. Options 1 and 2 ring the assigned person, then voicemail. No recorded event information.~~ **Superseded** by sections 9 and 10. It stays the live menu until the new one is switched on. |
| Number | **(915) 539-7353 does not move.** It is an officer's personal number. HOEP gets a new Twilio number. Removing 539-7353 from the site is a cutover task (`CUTOVER.md`). |
| Voicemail retention | 30 days. |
| Duty numbers | admin@ adds, verifies and removes them. |
| Duty swaps | President and Vice President may change who is on duty, among already-verified board members only. Every swap is audited and emails all four officers. |
| Numbers on screen | Masked everywhere, with one exception (decided 2026-11-27): on Admin → Voicemail the President and Vice President can show a caller's full number. It is decrypted only then, and each view is audited. |
| `canUseDialer` | Not health data. Default President and Vice President; assignable to Secretary and Treasurer (reviewer tier). |
| `canListenVoicemail` | Health data (`phi`): President and Vice President only. |
| Twilio console | vicepresident@ (owner, 2FA) and president@. admin@ has none. Recorded in `docs/legal/RUNBOOK.md`. |
| Screening | "Press 1 to accept" on every forward. |
| Outage | A Twilio-hosted fallback (TwiML Bin), documented in `TWILIO_SETUP.md`. |
| Build order | `fix/phone-prereqs`, `feat/twilio-foundation` (A), `feat/phone-ivr` (B). Voicemail (C) and policy v3 (D) after A and B are reviewed. |

### Phase 2, the board dialer (2026-11-28, `feat/phone-dialer`)

| Topic | Decision |
| --- | --- |
| Entry points | The invitation call list, the registration review queue and, since `feat/dialer-household-call`, the household record: the President and Vice President call the primary contact about anything else, with a reason code (follow-up, registration question, event logistics, other). Primary contact only; no event call log entry; the reason is kept on the call record, not in the audit log |
| Ring my phone | A second way to call: the board member's verified duty number rings, press 1, then the family. Same result and logging. |
| Consent | Contact consent must be a current yes, for every purpose, including confirmation calls. |
| Calling hours | Warn outside 9 a.m. to 8 p.m. Mountain Time; never block. |
| Later | A held line ("stay on the line": the board member's leg in a conference, families added one at a time). The call bar's state allows it; not built. |

Setup, costs and tests: `TWILIO_SETUP.md`, "The board dialer".

### Board members who aren't officers (2026-12-02, `feat/dialer-board-members`)

**Supersedes "only the four officers call families"**: the `canUseDialer` row above, the "Other board" column of the table
in section 3, and "assignable to Secretary and Treasurer (reviewer tier)". Also closes section 3's open item (the
Secretary and Treasurer had no screen to call events from).

| Topic | Decision |
| --- | --- |
| `canUseDialer` | Assignable to any board role; admin@ still never. Default President, Vice President and Member at Large |
| Pledge | Version 2 (covers making calls and call lists). Everyone who dials needs the current version, officers included; checked at the token, the start and before dialing |
| Event calls | Admin → Call list: no phone number, no health field, no member to confirm. `canManageEvents` is unchanged and stays President and Vice President |
| Which events | Without `canManageEvents`: published, not ended, no condition targeting (a targeted list would reveal a diagnosis). Severity and inhibitor targeting were removed (`fix/targeting-severity`): events target conditions and age groups only |
| Verification calls | Officers (the four) with review access. Review access alone is not enough |
| Callbacks | Unchanged: allowed by the assignment |
| Separation of duties | Unchanged: admin@ grants the permission and can't dial or see the list |

## Findings fixed before the phone work (`fix/phone-prereqs`)

1. A household merge moved neither `invitation_call_logs` nor `rsvp_requests`; both were deleted with the merged record
   12 months later.
2. The call list's "invited" group ignored withdrawn contact consent.
3. Texting consent was not tied to a phone number. It is now (`consent_records.phoneNumber`). **Yes answers recorded
   before this change cover no number**: those families have to agree again before they can be texted.
4. `CLAUDE.md` said the build ignores type errors. It does not.

## 1. Email routing: reuse the pattern, not the table

Reused: pure `definitions` and `change` modules with injected side effects, a save and its audit entry in one
transaction, officer notice on every change, rate-limited test action, admin-only permission locked in the matrix.

Not reused: the `email_routes` table (its validation rejects anything off the mail domain), copying values and names
into the audit log (phone numbers must never go there), free-typed destinations.

- Storage: one JSON row in `app_settings` (`phone.routing`).
- Permissions: `canManagePhoneRouting` (settings, admin only) and `canSwapPhoneDuty` (locked to President and VP).
- Destinations: board members with an active role, each number verified by a call. US `+1` only; never HOEP's own
  number, N11 or premium numbers.
- Email routing keeps mail out of personal inboxes. Forwarding has to reach personal phones, so screening and
  verification are the safeguards instead.
- Weekly hours per menu option, in `America/Denver`.

## 2. Public webhooks

- `src/middleware.ts` runs only on its matcher, which holds no `/api/twilio` path, so those routes are public. Keep it so.
- One wrapper for every Twilio route: validates `X-Twilio-Signature` and the account SID, answers 403 otherwise.
- The signature is checked against the configured public URL. Point Twilio at exactly `https://hemoelpaso.org/...`:
  the www and old-domain 308 redirects apply to `/api` too.
- No timestamp is signed, so writes must be idempotent (`CallSid`, `RecordingSid`).
- Never log `From` or `To`; only codes in query strings.
- There is no shared rate limiter; existing limits count database rows. IP limits don't help (Twilio is the caller).
  Use per-caller and daily caps (voicemail), a maximum call length, US-only geographic permissions, spending alerts,
  and optionally a Vercel firewall rule.

## 3. Call logs and the dialer (phase 2)

- Call list: the button goes next to the `tel:` link in `InvitationsManager`.
- Household page: `invitation_call_logs.eventId` is required. Don't relax it; add a `phone_calls` table for all dialer
  calls and write an invitation log only when there is an event.
- `logCall` already accepts `source: "dialer"` and `providerCallId`; the API route passes neither.
- The browser sends a household id, never a number. The server looks it up, records the `CallSid`, and checks it
  belongs to that user and household before saving an outcome. One log per `CallSid`. Require a strict `+1` number.

| Action | President / VP | Secretary / Treasurer | Other board | admin@ |
| --- | --- | --- | --- | --- |
| Invitation call list (`canManageEvents`) | yes | no | no | no |
| Household page (`canManageUsers`) | yes | no | no | no |
| Dialer (`canUseDialer`) | yes (default) | assignable | no | no |
| Voicemail (`canListenVoicemail`) | yes | no | no | no |
| Duty swap (`canSwapPhoneDuty`) | yes | no | no | no |
| Phone settings (`canManagePhoneRouting`) | no | no | no | yes |
| Approve or reject a menu (`canApprovePhoneMenu`) | President only (locked; not a Vice President who is also President). **Before launch** also the Vice President (section 10) | no | no | no |
| Go back a menu version (`canRollBackPhoneMenu`) | yes (locked) | no | no | no |

Added in 3c (section 10): the last two rows. `canManagePhoneRouting` (admin@ only) also covers drafting, testing, submitting and withdrawing a menu.

Open for phase 2: the Secretary and Treasurer cannot open the invitation call list or household page today, so
assigning them `canUseDialer` needs a screen they can use, and the policy sentence about what they may see.

## 4. Voicemail (phase C)

- Keep recordings in Twilio. The R2 bucket is served on a public domain, so audio must never go there.
- Require HTTP authentication on recording media.
- Anyone with the Twilio console can play recordings, hence the console decision above.
- Play through `/admin/voicemails` and an authenticated proxy (`/api/admin/voicemails/[id]/audio`): permission check,
  range requests (Safari), `private, no-store`, each play audited. No signed URLs.
- Store ids, mailbox, language, duration, encrypted caller number, a keyed hash for limits, and listened, handled and
  deleted times.
- Delete after 30 days from the retention cron: Twilio first, then mark the row; retry failures; sweep recordings that
  have no row. Manual delete too.
- Email a new `phone.voicemail` route limited to president@ and vicepresident@: a link only. No number, name, audio or
  transcript. Transcription stays off.
- Greeting: it is recorded, leave out medical details, call 911 in an emergency. 120 seconds maximum.
- Live calls are not recorded.

## 5. TWILIO_MODE

| Mode | Behaviour |
| --- | --- |
| `live` | Default only when `VERCEL_ENV=production`; refused anywhere else |
| `capture` | Default elsewhere. No Twilio requests; nothing rings |
| `allowlist` | A development account or subaccount; only `TWILIO_DEV_ALLOWLIST` numbers can be reached |

- Test credentials cover only a few REST resources and don't fetch webhooks.
- TwiML is also outbound: a `<Dial>` from a development webhook rings a real phone. The TwiML builder applies the mode.
- The production account is refused outside production.
- An invalid mode stops the app. Missing credentials stop only the phone routes.
- `check:twilio-guard` enforces the one-module rule.

## 6. SMS (phase 3)

- Consent: `consent_records` type `sms`, append-only, wording v3 and v4. Collected unchecked at registration; officers
  record it for the primary; the family page can also record it for an adult member once the toggle is on (officers
  can't, today: decide before phase 3).
- `phoneCanText` describes the phone, not consent.
- Proposed eligibility: newest `sms` record is a yes **for the current number**, contact consent not withdrawn,
  `phoneCanText` is yes, number not opted out, toggle on.
- STOP and HELP: Messaging Service with Advanced Opt-Out for Spanish keywords (ALTO, PARAR, AYUDA; only Twilio support
  can turn it off again). Store opt-outs by number and add a refusal for every match. START lifts the block but creates
  no consent. Store no message bodies.
- Quiet hours (Denver): send 9 a.m. to 8 p.m. Monday to Saturday, noon to 8 p.m. Sunday. Sources disagree on whether
  Texas calling hours cover consented texts: ask the attorney.
- The email reminder cron runs at 14:00 UTC (7 or 8 a.m. in El Paso). Texts need their own cron and "sent" column.
- No event titles or virtual links in texts.
- The consent wording mentions sign-in codes: drop it or include it in the 10DLC campaign.
- 10DLC: EIN matching IRS records, privacy and terms URLs, vetting and monthly fees (confirm current pricing).

## 7. Toggles and policy (phase D)

| Key | Phase | Off means |
| --- | --- | --- |
| `phone_system` (new) | 1 | Calls forward to one fallback number; no recording |
| `phone_dialer` (new) | 2 | No call buttons, no tokens |
| `sms` (exists) | 3 | Nothing sends; STOP is still processed |
| `phone_conference` (new) | 4 | The line plays "unavailable" |

Off must never mean the number stops answering, including when flags can't be read. New keys need policy version 3,
a bumped `LIVE_POLICY_VERSION`, a `VOICEMAIL_RETENTION` placeholder and the key list in `check-features`.

Draft paragraphs (Spanish ships in the same change):

- **Phone calls.** When you call us, we and our phone provider receive your number, the time and length of the call and
  the option you choose. We connect you to the board member assigned to answer. We don't record live calls.
- **Voicemail.** If you leave a message, our phone provider stores the recording. Only the President and Vice President
  can listen to it. We delete it after 30 days or sooner. We don't transcribe it or attach it to email. Please leave
  out medical details. In an emergency, call 911.
- **Calls from our board.** Board members may call you from our website using HOEP's number. We keep who called, when
  and the result, such as reached or left a message.
- **Text messages** (replaces the current one). If you agree, we text your mobile number about events, reminders and
  announcements. Message frequency varies and message and data rates may apply. Reply STOP to stop or HELP for help.
  You don't have to agree to take part in HOEP. We don't share your mobile number or text consent with anyone for their
  marketing. Our texts don't include health information.
- **Conference line.** We don't record conference calls.

Retention rows: voicemails 30 days; call records 1 year (proposed); text delivery and opt-out records to be set with the
attorney. Vendor row: "Twilio: answers and connects our calls and stores voicemails {STATUS:phone_system}; browser calls
{STATUS:phone_dialer}; text messages {STATUS:sms}; conference line {STATUS:phone_conference}". Also update the terms
(text program), `DATA_INVENTORY.md` and `RUNBOOK.md`.

## 8. Plan and risks

| Branch | Contents |
| --- | --- |
| `fix/phone-prereqs` | The four fixes above |
| `feat/twilio-foundation` (A) | `src/lib/twilio/` (mode, config, client, webhook, TwiML), guard and webhook checks |
| `feat/phone-ivr` (B) | `src/lib/phone/`, `/api/twilio/voice/*`, Phone settings, duty swaps, routing check |
| C, voicemail | Table `phone_voicemails`, recording webhook, playback, retention, notice |
| D, policy | Policy v3, `phone_system` toggle, data inventory, runbook |
| E, cutover | Test on the new number, then publish it; remove 539-7353; toggle on after D is live |

Until D is live, don't give the number to families. Until C is merged, an unanswered call plays a "call again" message.

| Risk | Mitigation |
| --- | --- |
| Outage or bad deploy | Twilio fallback, written rollback |
| A message lands in a personal voicemail | Press-1 screening |
| An urgent medical call goes unanswered | 911 line first; this is not a medical line |
| Recordings reachable beyond President and VP | Console access rule, media authentication, proxy |
| Development rings real people | Mode-aware TwiML, separate account, allowlist |
| Toll fraud or spam | Geographic permissions, caps, alerts |
| Protected preview deploys can't receive webhooks | Local tunnel |
| 10DLC delays phase 3 | Register early, after policy and terms are live |
| Legal status of health information; Texas rules | Add to `ATTORNEY_QUESTIONS.md`. Whether HIPAA applies was not determined |

## 9. Menu builder and backfill (decided 2026-11-28)

Replaces the fixed three-option menu. The Twilio number has not been given out, so there is **one cutover** and the two
menus never run side by side.

### Decisions

| Topic | Decision |
| --- | --- |
| Shape | Locked greeting (full name, 911) and locked language step (1 English, 2 español). Up to 5 options per language; every option exists in both, both labels required before submit |
| Option types | Ring group, recorded message (typed text, read aloud, EN and ES, then back to the menu), voicemail |
| Hours | ~~Per option~~ **Superseded (section 10, Q5):** per option and language, stored outside menu versions. Applied to ring groups only |
| Ring group | **One at a time.** Tier 1 the person on duty (~20 s), tier 2 up to **3** eligible backups in turn (~15 s each, press 1 to accept, chained through `dial-result`), then voicemail. About 60 s at most from the start of tier 1. The first backup tried rotates each call. No queue |
| Backup lists | One per option and language |
| Eligibility | Duty people and backups alike: board role, verified number, current pledge, the language of that side, "available for calls" on, within personal hours. The English side needs a tagged English speaker, the Spanish side a Spanish one, before submit. **Note (section 10, Q2):** at call time this is a difference from today's menu, and is accepted |
| Duty swaps | Instant, outside menu versions. **Section 10:** an option targets a duty line; who answers it, and its hours, are both outside versions |
| Version 1 | Option 1 Events (English duty from today's "events", Spanish duty from today's "spanish"); option 2 Speak with an officer. ~~A person confirms hours and language tags~~ **Superseded:** approved by the migration with no person; that confirmation moved to `CUTOVER.md` (phase 4) |
| Approval | Draft, test call, submit, approve. Nobody approves their own. ~~What admin@ or the Vice President drafted needs the President~~ **Superseded (section 10):** only admin@ drafts, only the President approves, and a President who is also Vice President is refused |
| Rollback, "everything to voicemail" | Rollback: one step, President or Vice President. ~~"Everything to voicemail": President or Vice President~~ **Superseded (phase 4, below):** the closed switch may also be set and cleared by admin@, with no approval |
| Callbacks | "Call back" through the dialer (US numbers only, number never shown); President and Vice President may assign one to a board member, who sees only option, language and a Call button. Foreign and hidden numbers: by hand with "Show number" |
| Accounts | One Workspace account and one board record per person; role addresses are aliases. Changing a record's org email clears its phone eligibility |
| Officers | Emailed on ~~every menu change and approval,~~ swaps, pledges and cleared eligibility. A member's own switch and hours only when they leave a live side with nobody. **Superseded for menu versions (section 10):** submit emails the President; approve, reject and rollback email all four officers; saving a draft emails nobody |

### Phases

| Branch | Contents |
| --- | --- |
| `fix/policy-call-records` | Policy v3: call records row always on; ring-in-turn, pledge and callback wording |
| `feat/phone-members` | Own settings and pledge (Admin → My phone), eligibility rules, ring number |
| `feat/phone-menu-builder` | 3a: definition and validator, version storage, version 1, read-only page |
| `feat/phone-menu-test-call` | 3b: draft editing, duty and hours for the new menu, the admin test number, test call |
| `feat/phone-menu-approval` | 3c: checks at submit, permissions, review, approve, reject, rollback, notices |
| `feat/phone-menu-runtime` | The new call flow, voicemail tagging, closed switch, per-option duty swaps |
| `feat/phone-backfill` | Tier 2 in turn, ring limits per caller and per day (built: "Phase 5 as built") |
| `feat/phone-callbacks` | Callback assignment and dialing |
| `feat/phone-policy` | Any remaining policy and runbook text, before the toggles go on |
| `cut/phone-fixed-menu` | Remove the old menu; keep its stored row |

Switch "Phone line" on only when runtime and backfill are live (the policy says several members may be rung in turn and
that they signed the pledge), and callbacks only when that branch is.

### Future upgrade: ringing backups all at once

Not built. Kept in case waiting in turn proves too slow.

- One `<Dial>` with several `<Number>` nouns can't do "first press 1 wins": Twilio connects "the first call to pick up"
  and hangs up the rest, and the screening address runs after answer, so a personal voicemail could end everyone else.
- Instead: put the caller in a queue named for the call (`<Enqueue>` with a wait address and an action address). On the
  first wait request (claimed once in the database) create one REST call per backup. Each gathers one digit; "1" makes
  one conditional update (winner only if none and the call is still open). The winner gets `<Dial><Queue>`; the other
  legs are canceled by REST. The wait address ends the session and returns `<Leave>` past the time budget, updating the
  same row, so accepting and timing out can't both happen. The queue's action result decides: bridged, else voicemail.
- Needed: a leg-status callback for a winner who drops before bridging; a calls-per-second limit above the default 1 (up
  to 5 with a business profile); cleanup of finished queues (the pages read state no per-account limit: confirm).
- Confirm on a development subaccount first: voicemail answering first, two accepts, queue results, `<Leave>` timing,
  hang-up while queued, two callers at once.
- Sources (read 2026-11-28): <https://www.twilio.com/docs/voice/twiml/number>,
  <https://www.twilio.com/docs/voice/twiml/enqueue>, <https://www.twilio.com/docs/voice/twiml/queue>,
  <https://www.twilio.com/docs/voice/twiml/leave>, <https://www.twilio.com/docs/voice/api/call-resource>

## 10. Menu versions: decisions (2026-11-30, phase 3)

These override anything above that says otherwise.

| Topic | Decision |
| --- | --- |
| Definition | Words and option ids only (`src/lib/phone/menu/definition.ts`). Greeting and language step locked. Up to 5 options; both languages share the key, type and id. Hand-written validator |
| Target (Q3) | A ring-group option targets a **duty line**: its id plus the caller's language |
| Hours (Q5) | **Not part of versions.** Per line and language, outside versions; admin@ changes them at once and the officers are emailed (3b) |
| Drafts and approval | admin@ drafts; the President approves; nobody approves their own; one open draft; a draft is submitted only if a test call heard that revision |
| President who is also VP (Q4) | Refused approval |
| Test number (Q1) | admin@ gets its own verified test number, never a destination (3b). Key reserved: `app_settings` `phone.test_number` |
| Test counts (Q7) | One language choice on a test call |
| Assigning a person rather than a number (Q6) | Deferred to phase 4. Today a line holds a duty **number** id, while members may choose their own ring number on My phone |
| Rollback (Q8) | President or Vice President, one step back each time; allowed to a version whose lines have nobody on duty, with a warning (3c) |
| Notices | Submit: the President. Approve, reject, rollback: all four officers. Audit entries hold ids only |
| Permissions (3c) | New `canApprovePhoneMenu` (President only) and `canRollBackPhoneMenu` (President and VP). Drafting uses `canManagePhoneRouting` |
| **Pre-launch approval (2026-12-01, `feat/phone-menu-prelaunch-approval`)** | An exception to "the President approves" and to Q4. While the New phone menu switch has **never** been turned on in the database, the Vice President (also one who is President) may approve or reject a submitted draft, besides the President. Not the settings account; not a draft they created, edited or submitted as that same record (`phone_menu_not_own` unchanged). The first switch-on ends it for good: switching off again does not bring it back. No setting or toggle. "Launched" = a `PHONE_MENU_V2_ON` audit row **or** the `phone.menu_v2` settings row (access logs are deleted after 3 years; the row is not). Approvals under it are marked in the audit entry (`exception: "vp_pre_launch"`, no words or names), the version history, the review page and the four officer emails. The history mark is read from the audit entry, so it lasts 3 years. The matrix is unchanged (`lib/phone/menu/decider.ts` is the route gate). The submit email still goes to the President only |

### Phase 3b as built (`feat/phone-menu-test-call`)

| Topic | What it does |
| --- | --- |
| Editing | admin@ only, Settings → Phone → Phone menu → Edit. Every save is a new revision and clears "tested"; discard is final |
| New option ids | `o_` and 8 characters. A save refuses other ids the draft and the current version don't already have |
| Assigning duty | Refused unless the owner has chosen that language on My phone. Unverified, off the board and no pledge are warnings. Inherited lines are only warned about |
| Test number | `app_settings` `phone.test_number`, owned by the settings account's record; not in `phone.routing`. The same phone may also be a board member's duty number |
| Test mode (capture) | Outside production a test counts at once and the number need not be verified (verifying needs a real call). In production it never counts |
| Allowlist mode | A test number that isn't on the list is refused, not counted |
| Test call | Ring 30 s, 10 min at most, token 12 min; 6 an hour and 20 a day; 20 choices per call. A new test, a save or a discard ends the call at its next key press |
| Who is emailed | All four officers for duty, hours and test number changes. Saving, discarding and testing a draft email nobody |

### Phase 3c as built (`feat/phone-menu-approval`)

| Topic | What it does |
| --- | --- |
| Submit, withdraw | admin@ only (`canManagePhoneRouting`). Submit needs a complete draft, a test call at this revision (the database enforces it), a menu that differs from the current one, and every ring option in both languages answerable (below). Withdraw returns it to a draft; the revision cannot change while it waits, so "tested" still holds. Withdrawing emails nobody |
| Answerable | For each ring option and language, the **effective** duty number: listed, verified, not HOEP's number, owner on the board with the current pledge signed and not voided, owner tagged with that language, and the line's saved hours readable. Availability and personal hours are shown on the review page and never refuse. Checked at submit and again at approve |
| Approve, reject | (Before launch also the Vice President: section 10, pre-launch approval.) `canApprovePhoneMenu` (President only, new lock `president_only`) and `mayDecide`: not the settings account, not a President who is also Vice President, not the creator, last editor or submitter. The request carries the version, its revision and the current version's id; a change to any of the three is refused (`revision_changed`, `current_changed`). Reject takes an optional reason (300 characters), kept on the row (`rejectedReason`, the only column added) and shown on the menu page to admin@ only; never emailed, never in the audit log |
| Concurrency | Approve, reject and rollback each take one transaction-scoped advisory lock, so two cannot decide what the current menu is at once |
| Rollback | `canRollBackPhoneMenu` (officers-only, President and Vice President). No approval. Needs the version the person was looking at (`currentId`). Inserts a new approved row, origin `rollback`, `restoredFromId`, `replacedId`. `previousOf` walks back: a rollback row stands for the version it restored, so repeated rollbacks go further back and version 1 has nothing before it. Allowed while a draft waits, and to a menu whose ring lines would ring nobody (a warning on the button); the waiting draft's approval then fails on `currentId` |
| Review page | `/admin/settings/phone/menu/review`, President, and before launch the Vice President (others are sent to the menu page): summary, before and after side by side in both languages for every field including the voicemail greeting, the full spoken script, who would answer (masked), when and by whom it was tested. States that approving does not change the live line |
| Notices | Submit: president@ only. Approve, reject, rollback: all four officer addresses. Version numbers, the person's name and a link. Audit entries hold ids only |
| Approval changes nothing callers hear | The live line reads none of this until phase 4 |

### Greeting for voicemail (`feat/phone-menu-no-answer`)

| Topic | What it does |
| --- | --- |
| Field | Optional `noAnswer` (300 characters) on each side (en, es) of a ring or voicemail option. Missing or blank means the shared voicemail greeting. Both languages or neither at "complete"; a draft may have one. A blank is dropped when saved. `MENU_SCHEMA` stays 1; no migration |
| Spoken | The option's words replace ONLY the opening sentence of the shared greeting ("Nobody can answer right now. You may leave a message."). Always after it, in that language: the standard notices (`prompts.ts` `voicemail_notices`: recorded, no medical details, 911, name and number, 2 minutes, pound), which end at the tone. Nothing else is added before the tone. Blank `noAnswer` is today's full `voicemail_greeting`, word for word (checked) |
| Ring option | Heard after no answer, outside hours, or with nobody on duty |
| Voicemail option | Heard right away |
| Test call | A ring option that would go to voicemail (closed or nobody), and every voicemail option with its own text, reads it, the notices, then "A test records nothing." Records nothing. Without the field, as before |
| Phase 4 | **The runtime must read `noAnswer`**: in the call flow where a ring option falls to voicemail (no answer, closed hours, nobody on duty) and where a voicemail option answers, play `menuScript(...)`'s `unanswered` or `says` instead of the shared greeting. Voicemail rows are still tagged `option id` and language |

### Phase 4, part A as built (`feat/phone-menu-runtime`): voicemail tags and the closed switch

| Topic | What it does |
| --- | --- |
| Voicemail tag | `offerVoicemail` and the recording callback take `{ mailbox, language, menuVersionId? }`. Today's menu writes what it always did (`events` / `en`, `spanish` / `es`, `officer` / `en+es`, no version). The new column `phone_voicemails.menuVersionId` is the only schema change (additive migration `20261209120000_phone_voicemail_menu_version`, which also adds the audit actions `PHONE_CLOSED_SET` and `PHONE_CLOSED_CLEARED`) |
| List labels | A row with a version is labelled from that version (`label` of its option, each language); a row without one keeps today's label (`2 · Spanish`); a version or option that can't be read shows the raw id; `closed` is a constant ("Closed (all calls)"). A chip shows the caller's language. Retention is untouched: it never reads the mailbox or version |
| Closed switch | `app_settings` row `phone.closed` = `{ endDate, until, setById, setAt }`. End date: tomorrow to today + 14 (El Paso calendar). `until` is midnight after the end date. Decided when the call arrives (`lib/phone/closed.ts` `closedNow`): no cron, nothing runs at the end date |
| Not closed | No row, an expired row, a row that can't be read (including one with a far end date or an `until` that doesn't match), or a database that can't be read in 3 seconds. A damaged row is logged and shown as a warning on Settings → Phone |
| Who | `requireAnyPermission(["canManagePhoneRouting", "canSwapPhoneDuty"])`: admin@, the President and the Vice President. No approval. **Explicit exception** to "numbers and hours are admin@ only": the route is `/api/admin/settings/phone-closed`, outside `phone-routing`, and `check:phone-routing` checks its guards and its holders |
| Notices, audit | Set (and a change of date) and clear email all four officers, in the background. Clearing an expired or damaged row emails nobody. Audit entries hold ids and dates only |
| A closed call | Opening in English, then Spanish (greeting and 9 1 1 each); `closed_notice` in English, then Spanish; `voicemail_notices` in English, then Spanish; the beep. Filed as mailbox `closed`, language `en+es`, no version. The daily voicemail limits apply. The entry route is the only existing route that changed |
| `phone_system` | Off still wins: calls go to the fallback number and no message is taken, closed or not |
| Reserved id | `closed` joins `spanish` in `RESERVED_IDS`. No stored version or draft uses it (version ids are `events`, `officer` and generated `o_` ids) |

### Phase 4, part B as built (`feat/phone-menu-runtime-v2`): the new menu on the line

| Topic | What it does |
| --- | --- |
| Switch | **Not a feature toggle** (that would have forced a line into the published Privacy Policy, `check:legal`). `app_settings` row `phone.menu_v2` = `{ on, setById, setAt }`, "the New phone menu switch" on Settings → Phone. No row, `on: false` or an unreadable row is off. Only `canManagePhoneRouting` (admin@) changes it (`PUT /api/admin/settings/phone-menu-v2`); the President and Vice President can see it. Registry, `privacy.ts`, `POLICY_V3_DRAFT.md`, `check:features` and `check:legal` are untouched |
| Turning on | Refused (`no_valid_version`) unless the newest approved version exists and passes `checkMenu`. The preflight runs and its warnings are returned; they never block. Turning off is always allowed. Same state again changes and sends nothing |
| Audit, notices | `PHONE_MENU_V2_ON` / `_OFF`, written with the row in one transaction; ids only (`on`, `versionId`, `was`). All four officers emailed through `inBackground`. Additive migration `20261210120000_phone_menu_v2_audit` (two enum values) |
| Entry order | `lib/phone/entry.ts` reads the `phone_system` toggle, the closed row, and the switch with the current version **in parallel under one 3 s timeout**. Then: `phone_system` off → fallback forward; closed → closed voicemail; new menu on with a valid version → `v2Opening`; otherwise today's fixed menu, byte for byte. Anything unreadable, slow or damaged is "off" for the new menu |
| Routes | `/api/twilio/voice/v2/{language,option,screen,screen/accept,dial-result,voicemail,voicemail/done,voicemail/recording}`, each in `twilioWebhook`. The fixed menu's route files are unchanged (hash manifest `scripts/fixtures/phone-fixed-routes.json`, checked by `check:phone-fixed`); the entry route is the only existing one that changed |
| Token | `m=<versionId>.<expires>.<mac>`, HMAC under its own key domain (`hoep.phone.menu-call.v1`) derived from the provider's auth token; 3 hours. A test-call token is refused as a call token and the reverse. The other parameters are plain: `l` language, `k` key path, `o` option id (the id pattern, never `spanish` or `closed`), `n` tries, `r` rounds |
| Pinned vs live | **Pinned for the whole call:** the version's words and structure (the token names the version; it must be `approved` and pass `checkMenu`). **Read live at each step:** duty, hours, the owner's eligibility, `phone_system`. The New phone menu switch is read only when the call arrives |
| Language and option steps | Two tries each. The language step repeats only its own prompt (the invalid prompt first if a digit was pressed), then says the existing "goodbye" ("We did not get your choice…", the audit's `no_choice`) in both languages. The option step does the same in the caller's language only. A recorded message is read, then the menu again; the sixth reading is the last (`rounds_end`) |
| Failures | Bad, expired or test token → the existing "closed" notice, hang up, nothing read. A database error (or a stored version that fails the validator) before a choice, or while choosing who to ring → `fallbackNumber()` with the same screening and result routes as today's menu (`/screen?o=officer`, `/dial-result?o=officer`), or the "closed" notice when there is none. At the voicemail step the shared greeting is used and the message is still recorded under the option id, language and the token's version |
| Ring | `lib/phone/v2/ring.ts` `resolveTarget` → candidates (one in phase 4): the line's effective duty and hours (`lineDestination`, which now returns `ownerId`), then `memberFacts`, then `canRing` for the caller's language. Screening is unchanged; the answering phone hears the option's own `screen` words in its language. `RingOption` reserves `target?: never` |
| Voicemail | The option's `noAnswer` (its words, then `voicemail_notices`) or the shared greeting, in the caller's language; tagged `{ option id, caller's language, version }` |
| Tree | `lib/phone/menu/tree.ts`: `parsePath`, `optionsAt`, `optionAt`, `findOption`. The call flow reads no `.options` itself (`check:phone-v2` reads the source). Flat today; nothing about submenus is built |
| Preflight | `lib/phone/v2/preflight.ts`, shown on the Phone menu page (`#preflight`) and summarised on the Settings → Phone card: per ring line and language, would it ring now, and why not. "Structural" reasons (nobody at any hour) are separated from "timing" ones |
| Not decided, unchanged | Q6 (the member's own ring number versus the line's assigned number): a ring line still rings its **assigned duty number**. Backups, ring limits and callbacks arrive with their own branches |

### Phase 5 as built (`feat/phone-backfill`): backups and ring limits

| Topic | What it does |
| --- | --- |
| Chain | The person on duty (tier 1, 20 s), then up to 3 backups one at a time (tier 2, 15 s each), then voicemail. Each leg is screened exactly as before (press 1, in the answerer's language); only `DialBridged` counts. Chained through `/v2/dial-result`, which carries the chain's state in `g` (tier, next position, backups rung, rotation start, start time, list fingerprint) signed under its own key domain `hoep.phone.menu-ring.v1` and tied to the call id, option and language. No `g`, or a changed or copied one, goes to voicemail (so a call that began before this deploy ends as it did) |
| The wait | `BACKUP` in `menu/backups.ts`: budget 65 s from the first ring, screening included; a leg STARTS only when its own ring time, `min(15, left)` (less 3 s for the hold line when it is the first backup), is at least 8 s, and then rings that long; a leg that has begun (including its screening) is never cut. So the real wait can run past 65 s by one screening |
| Hold line | `backup_hold`, once, when tier 2 begins (also when the duty person can't be rung and tier 2 is the first thing), never between backups, and not on a call a limit sent to voicemail |
| Who is rung | Tier 1: the line's assigned duty number, if its owner passes `canRing`. An ineligible duty person goes straight to the backups. A line closed by its own hours, or with unreadable hours, rings nobody. Tier 2: listed people who pass the same `canRing` for the caller's language now, are not the duty owner, and have a ring number; each is rung on THEIR OWN chosen ring number (My phone), not on a number assigned to the line (Q6 stays open for duty). Ineligible ones are skipped and don't count toward the three |
| Lists | `app_settings` `phone.menu_backups` = `{ [optionId]: { en?: ids, es?: ids } }`, patient ids, at most 6 listed. admin@ only (`canManagePhoneRouting`, `PUT /api/admin/settings/phone-menu/backups`); refused: more than 6, duplicates, not on the board, not tagged with that language, the duty owner, damaged row. Audit `PHONE_MENU_BACKUPS_CHANGED` (ids only); the four officers emailed (names, never numbers); a save that changes nothing sends nothing. Lock order everywhere: backups row, then duty row. A duty change that would put someone in their own line's backups is refused (`in_backups`); an inherited duty owner who is also listed is warned about in the editor and skipped at call time. A merge repoints lists (`repointBackups`) |
| Rotation | `phone_backup_rotation(optionId, language, cursor)`; one atomic upsert when a call enters tier 2 and somebody can be rung; start = counter mod list length. A counter that can't be read starts the list from the top |
| Ring limits | `phone_ring_attempts(callSid, callerHash, legs, createdAt)`, before the first leg: at most 3 calls that ring anyone per caller in 24 hours; hidden and unknown callers share one bucket of 10; 100 ring legs a day in all, counted leg by leg (the 101st is not dialled, backup legs included). A limited call skips ringing and goes to voicemail with no hold line. The hash is the voicemail limits' keyed hash (`PHONE_DATA_KEY`); it is cleared after 1 day (the window) and the row deleted after 1 year (`VOICEMAIL_RECORD_DAYS`), by the daily retention job. A limit that can't be read (database, no key) does NOT stop the call. Counts only on the preflight panel |
| Records | A leg is a child call at the provider and is deleted with the other call records at 1 year. Nothing about legs, who was rung or who answered is stored by us. No new data about callers beyond the ring-limit row above |
| Notices | Every phone-menu notice (duty, hours, backups, submit, approve, reject, rollback) ends with a line chosen from the New phone menu switch when the email is built: off, "the phone line still plays today's menu; this takes effect when the switch is turned on"; on, "the phone line plays the new menu: this applies from the next call". Unreadable switch: no line. Replaces the fixed "not on the phone line yet" |
| Preflight | Each ring line lists its backups with "would ring now" or the reason (names, no numbers). A line is "needs fixing" only when its duty person never could ring and no backup ever could. Ring-limit counts are shown |
| Cost | The provider bills answered legs only (an unanswered, ringing-out leg should be free: confirm on the console). Answered-and-declined legs are a minute each at the outbound rate in `TWILIO_SETUP.md`: at most 4 per call, so $0.056 worst case against $0.014 today |
| Later | Ringing backups all at once (above) is still only a design |

### Phase 6 as built (`feat/phone-callbacks`): callbacks

The President or Vice President (`canListenVoicemail`) hands a voicemail's return call to a board member, who dials it through
the dialer without seeing the number, hearing the message or learning who called.

| Topic | As built |
| --- | --- |
| Where it lives | Columns on `phone_voicemails` (`callback*`: assignee, assigner, time, notice, done); cleared in the update that removes the number. Attempts are `phone_calls` rows with `purpose` "callback", the new nullable `voicemailId` and no household (`householdId` now allows NULL; a `CHECK` keeps the two kinds apart). Retention: 1 year, like every call record |
| Authorization | The assignment, not a permission (`lib/dialer/callback.ts`; `canDialFor` refuses "callback" for everyone). Own routes: `/api/admin/callbacks/{start,token,outcome,calls/[id]}` (any board member; the service checks the assignment). Asked again at every step, including just before dialing |
| **Eligibility, a deliberate difference from `ringGaps`** | Board role + the CURRENT pledge (as for ringing) + the voicemail's language tag (en+es: either). NOT asked: a verified number, "available for calls", personal hours. A callback is dialed on the person's own time; "Ring my phone" only needs a verified number to be offered |
| What the assignee sees | The option's label, the language, tries left, a Call button. A separate type (`CallbackItem`) with no caller field. Only `lib/dialer/callback.ts` decrypts for a call (enforced by `check:phone-callbacks`) |
| Callable numbers | US numbers that pass the duty-number rules (not toll-free, not N11, not HOEP's own). Hidden and foreign numbers can't be assigned: "Show number" |
| Attempts | 3 per assignment, a skipped result counts, reassigning starts again. Reached or wrong number ends it. The President and VP see the attempts, and "no result recorded" for a skipped one |
| Notice | Email to the record's HOEP email (else the record's email), in the board language (both if unset): only that a callback is waiting, and a link. Re-sent by the daily job if unsent |
| Switch | No separate toggle: `phone_dialer` covers it. "Callbacks branch merged and tested" is on the dialer switch-on checklist (`CUTOVER.md`). **2026-12-02:** assigning, reassigning and the picker need `phone_dialer` and `phone_system` on; no notice email while `phone_dialer` is off; what is assigned stays |
| Release | Left the board, record deleted, org email changed: the person's callbacks go back to the officers, in the same transaction. A merge moves them to the kept record |

### Duty and hours storage

Two `app_settings` rows, each `{ "<optionId>": { "en": …, "es": … } }` (`src/lib/phone/menu/lines.ts`):

| Key | Value per line | `null` means |
| --- | --- | --- |
| `phone.menu_duty` | a duty number id from `phone.routing` | nobody |
| `phone.menu_hours` | `{ days, start, end }`, El Paso time | any time |

Duty and hours are resolved separately for each line:

1. A stored entry wins.
2. With no entry, version 1's lines follow `phone.routing`: `events`/en from `events`, `events`/es from `spanish`,
   `officer` (both) from `officer`. Any other line has nobody on duty and no hours (any time).
3. A stored value that can't be read is never replaced by an inherited one: nobody is rung. Unreadable hours, stored or
   inherited, never mean "any time".

### Version 1 and where it differs from today (accepted, Q2)

Made by migration `20261207120100_phone_menu_versions`, approved by it with no person; `versionOne()` must match
(`check:phone-menu`).

- Callers choose a language first. The officer choice is then 2, not 3.
- A Spanish caller reaches an officer by pressing 2, then 2.
- Today's Spanish line becomes the Spanish side of Events (key 1). A Spanish caller with another question chooses an
  officer.
- A caller who asks for an officer hears the voicemail greeting and notices in their own language only, not in both.
- "For events in English" becomes "For events".
- Once the new menu is in use, a call can also go to voicemail because the person on duty has not signed the pledge, is
  not available, or is outside their own hours.

Nothing here is on the phone line yet.

## Sources

- <https://www.twilio.com/docs/iam/test-credentials>
- <https://www.twilio.com/docs/messaging/tutorials/advanced-opt-out>
- <https://www.twilio.com/en-us/changelog/opt-out-additional-keywords-added-per-fcc-ruling>
- <https://twilio.com/content/dam/twilio-com/global/en/other/hipaa/pdf/Architecting-for-HIPAA.pdf>
- <https://support.twilio.com/hc/en-us/articles/1260803965530>
- <https://www.twilio.com/en-us/changelog/a2p-10dlc-campaign-registration-will-require-privacy-policy-and->
- <https://commlawgroup.com/2025/texas-senate-bill-140-registration-and-compliance-requirements-for-telephone-solicitation/>
- <https://www.ecomm-alliance.org/downloads/texas_sb_140_webinar.pdf>

## Targeted events and call lists (`feat/targeted-virtual-offer`)

**Rule for every future call list** (reminders, texts, a conference line, an exported sheet): for a targeted event
(condition and/or age group) it must leave out households who asked to attend, didn't match, and were offered online
attendance or are still waiting for a decision. `eventCallList` (`src/lib/rsvp/call-list.ts`) does this today, and the
board's number-free list (Admin → Call list) is built on it. The President or Vice President call a family with no email
from the requests page, by hand.

## Future work

- **An event "audience" setting:** families with kids, couples, men, women. Not built. Couples can be worked out from
  household relationships (`spouse_partner`). Men and women need sex recorded, which doesn't exist yet: that is a new
  field, a consent and privacy-policy question, and a form change before any matching.
