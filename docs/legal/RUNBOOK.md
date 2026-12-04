# Internal runbook: privacy requests

For board use only, not published. Every request is handled by the President or VP within 30 days, and logged in a simple request log (date received, type, date completed, who handled it; no health details).

### Every request starts the same way

1. Reply within 2 business days to acknowledge it.
2. Confirm identity: the request must come from the email or phone on file, or the person must answer a question only they would know (for example, who is in their household). Never confirm what HOEP holds until identity is confirmed.
3. A request about a child must come from the parent or guardian on the household record. A request about an adult household member must come from that adult.

### Request types

| Request | Steps |
| --- | --- |
| See my information | Open the household in the admin. Send a plain summary of what's on file. Leave out board notes and logs |
| Correct it | Edit the household record. Confirm back to them |
| Delete everything | Delete the household in the admin (removes the record, members, consents, RSVPs and check-ins). A board member's signed confidentiality pledges are kept for 7 years after they leave the board, then deleted by the daily job: say so in your reply. A board member's phone duty numbers are removed and their My phone settings go with the record. The pledge stays for its 7 years, and plain ids remain in the phone menu's version history and in the audit log. Delete their messages from HOEP inboxes. Delete their voicemails (below; this is separate). Ask Resend to delete their sent emails. Remove any photos they identify. Confirm back, noting backups expire within \[backup window\] |
| Delete my voicemails | See "Deleting a caller's voicemails" below. Confirm back |
| Remove one household member | Use Remove member on the household page. Confirm back |
| Remove a photo | Find it in the event's photos and delete it (unapprove is not enough). Check social media posts too. Confirm back |
| Stop contacting me | Record withdrawn contact consent on the household page. Cancel future RSVPs if they ask. Confirm back |
| Withdraw photo consent | Record withdrawn media consent. Ask whether existing photos should come down too |

### After every request

Log the completion date. If anything couldn't be done (for example, a copy held by a service provider), tell the person plainly what remains and when it will be gone.

## Before switching the phone line on (policy v3 goes live)

Do all four, then switch "Phone line" on.

1. **Everyone who can be rung has signed the current pledge (version 2):** each duty-number owner, each backup, and whoever holds the
   fallback number (`TWILIO_FALLBACK_NUMBER`). The site cannot check the fallback number's holder, and today's fixed menu
   and the fallback do **not** check the pledge at all.
2. **The New phone menu switch is ON with an approved version.** Otherwise do step 1 by hand for every number in
   `phone.routing` (every number listed on Settings → Phone). The Privacy Policy also describes backups, options that
   play a message and limits on repeat calls, which only the new menu does.
3. **The privacy date is the deploy day** (`LEGAL_EFFECTIVE_DATES.privacy` in `src/content/legal/meta.ts`, set before the
   deploy). After switching on, `/privacy` shows "Available since …" in English and "Disponible desde …" in Spanish.
4. **Twilio recording protection is on:** "Enforce HTTP Auth on Media URLs" in the console's Voice settings.

## Where each step is in the admin (as built)

| Runbook step | Admin action |
| --- | --- |
| See / correct | Admin → Patients → open the household (edit form, household panel, consent history) |
| Delete everything | Patients → household → "Delete" panel (type DELETE). Cascades to members, consents, RSVPs, check-ins. Signed confidentiality pledges are kept (7 years after leaving the board) |
| Remove one household member | Household panel → "Remove member" |
| Remove a photo | Event → Photos → trash icon (deletes both sizes from storage). Deleting a whole event now deletes all its photos and flyers too |
| Stop contacting me | Patients → household → untick "Data and contact" consent and save (records a withdrawal). Then "Cancel RSVP" next to each upcoming RSVP if they ask (no email is sent) |
| Withdraw photo consent | Primary: untick "Photos" consent and save. Confirmed adult member: "Withdraw photo consent" in the household panel |
| Inactive households (3 years) | Admin → Inactive households: "Mark contacted", then "Delete" if there is no reply |

Withdrawn contact consent blocks invitations and every other non-essential email (`src/lib/email/policy.ts`). RSVP confirmation and reminder emails for an RSVP the person keeps still go out unless the RSVP is cancelled.

## HOEP's mailing address in emails

One setting: **Admin → Studio → Site settings → "Mailing address (emails)"**. Set it only after the board has approved an
address (a PO box).

1. Type the address on one line, exactly as it should read.
2. Publish. Within about a minute every email the website sends shows it: in the footer under HOEP's name, or at the end
   of the short notices. Nothing needs to be deployed.
3. Send yourself a test (Settings → Email Templates → send test) and check it.

Empty the field and publish to remove it. If the setting can't be read, emails still go out, without it. It does not
appear on the website's pages or in the Privacy Policy, and it is not added to Auth0's sign-in code emails (Auth0 sends
those) or to mail you write by hand.

## Events: who can do what

Settings → Permissions has two event permissions.

- **Create and edit events** (President, Vice President, Secretary and Treasurer by default; admin@ can give it to any
  board role): create events, which are always saved as **drafts**, and edit the details of draft and published events,
  their flyers, recap and photos. Delete a draft that has no RSVPs, requests, check-ins or invitations. They can't
  publish, unpublish or cancel, can't see or change who an event is for, and their edits never invite anyone.
- **Event audience, publishing, invitations, requests, attendees and check-in** (President and Vice President only,
  locked): everything else, including targeting, publishing, cancelling, deleting, invitations, requests, attendee
  lists, check-in and door registration. They also need "Create and edit events" to open an event's edit page.

**Publishing a draft someone else made:** Events → the draft → Edit. Check the details, set **Invitation targeting**
and "Requests from uninvited households" first, then change Status to Published and save. Matching runs on that save;
empty targeting matches every approved household. Nothing is sent until you send the invitations.

## Targeted events: sorting requests and offering virtual

A targeted event has a target condition, a target age group, or both. It stays public and anyone may ask to attend.
Families whose household matches attend in person; families who don't are offered online attendance instead of being
declined. **President and Vice President only.** Don't tell other board members who matched or who didn't, and don't tell
a family why.

**Off for now.** Online attendance depends on the "recordings" feature, which is not built yet, so every offer button is
disabled until it is turned on.

**Before offering**, in the event's settings: turn on "Offer virtual attendance" and add both the Google Meet and the
YouTube link.

**Events → the event → RSVP requests** shows two groups with a count each. A household matches when any one person in it
(the main contact, a child, or a confirmed adult) fits. With both a condition and an age group, the same person must fit
both. A match covers the whole household.

- **Matches this event:** confirm in person, as usual.
- **Doesn't match:** "Offer virtual attendance" on one request, or tick several (or "Select all") and offer them
  together. This confirms each family as online and emails them the links, in their language. The email says in-person
  places are reserved for the families the meeting was planned for. It takes no seat.
- A household still waiting for review can't be offered: approve it under Registrations review first.
- **No email on file** ("No email: call to offer virtual"): call the family yourself. If they accept, use "Confirm
  virtual" and give them the links by phone. They are **not** put on any call list.
- If the page says an email did not send, the family is confirmed anyway: call them with the links.
- Exceptions stay possible: "Confirm in person" works for any request. Decline is still there for duplicates and the like;
  don't use "Not eligible for this event" for a family who could join online.

**Who sees what.** Only the President and Vice President see the two groups and the requests. For events with a target
**condition**, only they see who is attending online: those RSVPs are left out of the dashboard, the events list, event
statistics, attendance and their exports for everyone else. In-person RSVPs and check-in names stay visible to board
members as before. Each offer is logged with the request, the event and the outcome only.

## Deleting a caller's voicemails

Voicemail is not linked to a household, so deleting a household does not delete it. The President or Vice President:

1. Confirms the request comes from that person: they call from the number, or HOEP calls them back on it. Never say what
   a message contains to anyone else.
2. Admin → **Voicemail** → "Find a caller's messages": type their number (outside the US, with + and the country code)
   → **Find**. Repeat for every number they may have used.
3. Messages left with the number hidden, or before `PHONE_DATA_KEY` was changed, are not found by number: look through
   the list by date and play the ones that could be theirs. Messages left while the line was closed are listed under
   "Closed (all calls)".
4. **Delete these** (or Delete on each). The site deletes at Twilio first. If it says the provider did not answer, the
   message is still there: try again later. Don't confirm until it is gone from the list.
5. Remove the "New voicemail" emails if you wish: they hold only a link, no caller details.
6. Call records (number, time, length) stay at Twilio for up to 1 year. If the person asks for those to go too, ask the
   developer to delete them through Twilio. This includes the call a board member made to return their message
   (a callback): callback attempts are in the same call log at Twilio, which holds their number, even though our own
   record of that attempt carries no number and, once the message is deleted, nothing that identifies them. **Delete the
   ring-limit rows first** (next section): they are matched through the provider's call ids.
7. Confirm back and log the request (date, type, done by; no health details).

If a message must be kept (a complaint, an incident, a legal request), ask the attorney before day 29: the daily job
deletes it, and there is no "keep" button.

## Deleting a caller's ring-limit records

The Privacy Policy says we delete the code made from a caller's number, and any call records we can match, if they ask.
**No page or script does this, and none recomputes the code**, so the Voicemail page's "Find a caller's messages" does not
find these rows. The developer does it by hand, after the request is confirmed (step 1 above):

1. In Twilio's call logs, find the incoming calls **from** the caller's number and note each call id (`CA…`). President or
   Vice President, as the console owner and user.
2. In the database, delete the `phone_ring_attempts` rows whose `callSid` is one of those ids. This works for as long as
   the row exists (1 year), including after the code was cleared.
3. Only then delete the call records at Twilio. Once those are gone, a row can no longer be matched.

Calls made with the number hidden can't be matched; their code is cleared within 2 days anyway. Deleting a row also
frees that call from the caller's daily limit.

## Voicemail: day to day

- Play, mark handled and delete in Admin → Voicemail. Every play, and every number shown, is recorded in the audit log.
- Callbacks can be assigned only while both **Board calls from the website** and **Phone line** are on. While calls
  from the website are off, nobody can dial one and no email goes out; what is already assigned stays.
- To hand a return call to another board member, press **Assign callback** on the message and choose a person (only
  people on the board with the current pledge who speak the message's language are listed). They get an email that says
  only that a callback is waiting. They see the option's name, the language and a Call button: never the number, the
  message or who called, and they can't add a note. They have 3 tries, then it comes back to you ("all 3 tries used");
  **Change person** starts the 3 tries again. A hidden or non-US number can't be handed over: use **Show number**.
  A skipped result still counts as a try and shows "no result recorded" on the message. Deleting the message ends the
  assignment.
- To return a call, press **Show number** on the message (each view is recorded). If the number is hidden, use the one
  the caller said in the message. The greeting asks for it.
- Don't download, forward, record or transcribe a message. Write down only what you need to return the call, and don't
  save the number or copy it into email or chat.
- If the page warns that recordings are not protected, or that messages are past 30 days, fix it that day
  (`docs/overhaul/TWILIO_SETUP.md`).

## Turning the phone menu off

admin@ → Settings → Feature toggles → "Phone line". Off: calls skip the menu and ring the fallback number (they must
press 1), or the caller hears a notice with the website and email. Nothing is recorded. Messages already left stay on the
Voicemail page and are still deleted on schedule. The officers are emailed about the change.

Three switches, read in this order when a call arrives: **Phone line** off, then **the closed switch**, then **the New
phone menu switch**. Whatever is first wins.

- **Phone line** (Settings → Feature toggles): off sends every call to the fallback number. The emergency stop.
- **Close the phone line** (Settings → Phone): every call goes to voicemail until an end date, up to 14 days. admin@, the
  President and the Vice President can set or clear it; the four officers are emailed. It reopens by itself.
- **New phone menu** (Settings → Phone, admin@ only; not a feature toggle): on, callers hear the newest approved menu
  version; off, they hear today’s fixed menu. Switch it OFF if the new menu misbehaves: the next call hears today’s menu,
  and a call already in progress finishes on the menu it started with. The four officers are emailed either way. It
  refuses to switch ON when there is no approved version the line can play.

## Backups and ring limits (new phone menu)

- **Backups** (Settings → Phone → Phone menu → Edit; admin@ only): up to 6 listed per ring line and language; a call rings
  the person on duty, then up to 3 of them one at a time, then goes to voicemail. When someone leaves the board, loses
  their pledge, or turns "available" off, they are skipped at once; remove them from the list when you see the warning.
- **A family says the phone just goes to voicemail.** Look at Settings → Phone → preflight at that hour: which people
  would ring, and why not. Also check the **ring limits** there: one caller who has already made 3 ringing calls in 24
  hours goes straight to voicemail (hidden numbers share 10 a day; all callers 100 ring legs a day). The limit rolls: it
  frees up by itself 24 hours after the call that used it. To change a limit, change the constant in
  `src/lib/phone/ring-limits.ts` (a code change); there is no switch to turn it off.
- **What is kept:** for each call that rang someone, a row with the call's id, a count and the time, and the caller's
  KEYED HASH (never the number). The hash is cleared after a day; the row is deleted after a year, with the other call
  records. On request, see "Deleting a caller's ring-limit records" (by hand, through the provider's call ids).
- **Rotation** is a counter per line and language (no personal data). Nothing to do.

## Board members who answer the phone line

**One person, one account, one record.** Each board member has their own Google Workspace account and their own board
record with that address. Role addresses (president@, secretary@ and so on) are **aliases** that deliver to whoever holds
the role; never use one as a person's record or sign-in, and never hand a record on to a successor. admin@ stays its own
settings account.

The site refuses a role address as a board record's email: on an invite, a change of HOEP email, a patient-page edit, a
new role assignment, a merge and the setup scripts (any case, with or without `+something`). The list is on Settings →
Board and in `src/lib/identity/role-addresses.ts`; when you add an alias in Workspace, add it there too. A record already
on a role address keeps working, but its email can only be changed to a person's own, and it gets no new role until then.
It does not stop someone signing in or registering a household with such an address.

Setting someone up, in this order:

1. Create their Workspace account; add the role address as an alias.
2. admin@: board record with their own address and their role. Where an officer's record still uses a role address,
   change it now (a record that holds their household is changed by the President or VP on the patient page), then
   unlink the old role-address sign-in from the record.
3. They sign in once with their own account.
4. admin@: Settings → Phone: add their number and verify it by phone.
5. They: Admin → **My phone**: sign the confidentiality pledge, choose languages and hours, turn on "Available for calls".

- **Changing a record's organization email clears its phone eligibility**: the pledge no longer counts, settings are
  removed, and every number on the record must be verified again. The officers are emailed. That is why the address is
  settled (step 2) before the number and the pledge.
- The pledge wording (`src/content/legal/pledge.ts`) is approved by the board before anyone signs. A change of wording
  means a new version and everyone signs again.
- Whoever holds the fallback number (`TWILIO_FALLBACK_NUMBER`) signs the pledge too; the site can't check that one.
- Someone leaves the board: remove the role (they stop being rung at once) and suspend their Workspace account.
  Removing their **last** role also removes their duty numbers: a menu option that used one goes to voicemail while the
  phone line is on, and the officers are emailed. If the fallback number is theirs, change it in Vercel.
- Changing someone's role: add the new one **before** removing the old one, or their numbers are removed and must be
  added and verified again.

## Changing the phone menu

The phone menu is changed in versions. A change reaches callers only while **the New phone menu switch** on Settings →
Phone is on: then the next call plays the newest approved version. While it is off, everything below changes nothing
anyone hears.

1. **Draft** (admin@): Settings → Phone → Phone menu → Edit. Start a draft from the current version, change it, **Save**.
   Who answers each option, and when, is set on the same page and applies at once (the officers are emailed).
2. **Test** (admin@): **Call the test number**, choose a language, listen. Any save after that needs a new test.
3. **Submit** (admin@): **Send to the President**. It is refused, with a list, if a ring option has nobody who can answer
   in either language. The President is emailed. Until the President decides, the draft can only be **taken back**.
4. **Approve or reject** (the President; **before launch** also the Vice President, see below): Settings → Phone → Phone menu → **Review**. Read what changes, in both
   languages, and who would answer. A President who is also Vice President cannot decide, and nobody decides a draft
   they wrote, edited or sent. All four officers are emailed. A rejected draft is final; admin@ sees the reason and can
   start a new draft from it.

   **Before launch only:** until the New phone menu switch has been turned on for the first time, the Vice President may
   also approve or reject (including a Vice President who is also President). admin@ still can't, and nobody decides a
   draft they wrote, edited or sent with that same record. The menu and Review pages say so while it applies, and such an
   approval is marked "Approved by the Vice President before launch" in the version history and the officer email. The
   submit email still goes to the President only, so tell the Vice President yourself. **The first switch-on ends this
   for good**, with nothing to turn off; switching the menu off again does not bring it back.
5. **Go back** (the President or the Vice President, for emergencies): **Go back to the menu of version N** on the menu
   page. No approval. It makes a new version holding the earlier menu; doing it again goes one further back. If that menu
   has a ring line with nobody who can answer, the page warns first. All four officers are emailed.
6. **The closed switch** ("everything to voicemail") is on Settings → Phone, under "Turning the phone menu off". A call
   in progress plays the version it began on, even if you approve or go back meanwhile; who is on duty, their hours and
   the switches are read fresh at each step.

## Phone menu test number

One number, belonging to whoever holds the settings account (admin@): their own phone. Test calls of a draft menu ring it
and nothing else. It is not a duty number and the phone line never rings it.

- Add it: admin@ → Settings → Phone → Phone menu → "Edit the draft, duty and test number" → **Test number** → Add, then
  **Verify by phone** and type the code on that phone. The officers are emailed about each change.
- Put only your own phone there. A test call plays the draft menu to whoever answers.

**When the settings-account holder changes** (the Workspace admin@ password and two-factor move to another person):

1. The outgoing holder, or the new one on first sign-in: **Remove** the test number.
2. The new holder adds and verifies their own.
3. Confirm the officers received the two emails.

The site cannot tell that the person behind the account changed, so this step is by hand.

## Calls from the website: day to day

- Who: the President, Vice President and Member at Large by default; admin@ can give any board role the permission
  (Settings → Permissions → "Call families from the website").
- **First sign the confidentiality pledge** (Admin → My phone). Without the current version the site refuses to call,
  officers included. A new pledge version means signing again.
- Where: board members who aren't the President or Vice President call from Admin → **Call list**: families to invite or confirm, with no
  phone numbers. The President and Vice President can also call from an event's invitation call list.
- Events aimed at a condition are called only by the President or Vice President,
  because being on that list says something about a family's health. Draft and past events can't be called either.
- **From a household record** (President and Vice President): Patients → the household → "Call this family". Choose the
  reason (follow-up, registration question, event logistics, other), then Call. It calls the **primary contact's** saved
  number, so save any change to the number first. "Other" still means HOEP events and services: never fundraising and
  never personal calls. If there is no button, the panel says why (no pledge, no contact consent, no usable number, or a
  merged record); if there is no panel at all, calls from the website are switched off or you don't have the permission.
  Past general calls are listed under it.
- Registration review calls: officers with review access only. They see contact details, never health information.
- Call only from the site for HOEP business. It shows HOEP's number and records who called, when and the result. Calls are
  not recorded; don't record them yourself.
- The site refuses a household without current contact consent. If a family asks not to be called, record the withdrawal on
  the household page, and don't call them from your own phone either.
- Calling hours are 9 a.m. to 8 p.m. Mountain Time. Outside them, call only if the family expects it.
- In a review call, "Reached and confirmed" records the result only. Approving the household is still a separate decision.
- When leaving a message, say your name and HOEP. Leave out anything about health.
- "Ring my phone" rings your verified duty number; press 1 only when you are ready to be connected.
- Records are kept 1 year, and so is every entry on an event's call list, including calls logged with the "Called"
  button. Deleting a household deletes its call records here; the phone provider's records follow the
  1-year schedule (see "Deleting a caller's voicemails", step 6, to remove them sooner).
- To stop all calls from the website: admin@ → Settings → Feature toggles → "Board calls from the website".

## Phone system (Twilio) console access

Anyone who can sign in to the Twilio console can see callers' numbers and play recordings. Voicemail
can contain health information, which the Privacy Policy limits to the President and Vice President. So:

| Account | Twilio console |
| --- | --- |
| vicepresident@hemoelpaso.org | **Owner**, with two-factor authentication |
| president@hemoelpaso.org | User, with two-factor authentication |
| admin@hemoelpaso.org | **No access** (the settings account never holds family data) |
| Everyone else | No access |

- No shared logins. Add each person as a user of the account; both turn on two-factor authentication.
- When the President or Vice President changes: add the new officer, remove the former one, then create a new auth token
  (and API key) and update them in Vercel. If the Vice President leaves, move ownership first.
- Review the user list once a year and whenever officers change.
- The auth token and API key live only in Vercel's Production environment variables. Whoever pastes them there can read
  the account through the API, so treat that as the same access: the President or Vice President enters them.
- Changing who is on phone duty needs no Twilio access: that is done in the site (Settings → Phone).
