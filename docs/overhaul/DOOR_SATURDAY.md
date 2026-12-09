# Saturday runbook: door staff (Dec 12, 2026)

## Before you deploy: board approval

Do not grant anyone until the board has approved the door staff privacy wording and the door addendum.
Print the addendum from **/admin/door-forms** (button "Door addendum", one page, EN and ES).

## Production steps (Friday Dec 11)

1. Commit and merge `feat/door-staff`, then push `main`.
2. Vercel's Production build runs `prisma migrate deploy` itself (migration `20261217120000_door_staff`, additive).
   Open the build log and confirm the migration applied and the build passed. A failed migration fails the build and
   the previous site stays live.
3. No new environment variables.
4. Sign in on the live site and open **/admin/door-staff** and **/admin/door-pending**. Both should load.
5. Open Saturday's event and confirm it is **published** and **open to everyone**, with no condition or age-group
   targeting. Door staff are refused otherwise.

## Granting door staff

Each helper needs all four:

1. An **active board role**.
2. A sign-in with their **HOEP Google Workspace email**. A personal Gmail opens the family side, not the board side.
3. The **current confidentiality pledge** signed: sidebar → **My phone** → sign.
4. Your **Allow**: sidebar → **Door staff** → Allow. The page shows who still lacks the pledge or the HOEP email.

Also have them sign the paper addendum, and sign "Received by" yourself.

**Hours:** access opens 4 hours before the event starts (change it on the same page) and closes when the door closes
that day (the event's end or midnight, whichever is later). Outside that, they see a message and no data.

**To test before Saturday:** have one helper sign in on Friday. They should see "Door access isn't open" and the next
opening time. That confirms the sign-in, the pledge and the grant.

**After the event:** Door staff → Remove. A grant stays until you remove it, and would open again for the next event
that is open to everyone.

## At the door

- Door staff use sidebar → **Door**: scan QR, guest list, check in, "Sign-in sheet", and register a family or add an RSVP.
- They see names, party size and the last four digits of phones. They search by name, a full 10-digit phone or the last four.
- They ask **no health questions**. An adult who wants to tell us a diagnosis comes to you.
- A family on hold is sent to you.

## The pending queue (President and Vice President only)

1. A door staff registration ends on a large code, for example **H-27**, with "Show this code at the HOEP table to
   finish your registration" in English and Spanish. The family may photograph it.
2. At your table: sidebar → **Finish registration** → choose the event → type the code → **Open**.
3. Each adult answers for themselves; a parent answers for a child. Offer to let them point at the screen.
4. Adults who have not confirmed yet cannot have health information recorded.
5. **Save and mark finished.** Nothing selected means nothing to report.

The list shows code, family, who registered them and arrival time, oldest first. Families you do not finish stay
pending. You can finish them later; nothing deletes them and no reminder is sent. Families you register yourself get
no code.

**What door staff did:** the bottom of the Door staff page.

## Paper fallback (if the site can't be reached)

**Print on Friday:**

- **/admin/door-forms** → "Paper registration form". Print 20 copies of each language (adjust to expected turnout).
- The event's **sign-in sheet** (Events → attendees → print). Print it again Saturday morning if RSVPs came in.

**If the site goes down:**

1. Check people in on the printed sign-in sheet. Walk-ins write on the walk-in lines.
2. New families fill in the paper form. Read each consent aloud and mark the answer. Each adult confirms for
   themselves. Write **no health information** on any sheet.
3. Collect every sheet. Nobody photographs or takes one home. All go to the President or Vice President.

**Entering paper forms:** the President or Vice President can enter them at any time, including after the event.

- Open the Door screen, choose Saturday's event (it stays in your list for two weeks), and use the register button.
  Search first, and enter only the consents marked on the paper.
- If the family is no longer there, leave the health information empty.
- The website records the person typing as the witness. Keep the signed paper, which shows who really witnessed it.
- Door staff can enter forms only while their access is open (until the door closes Saturday). A family they enter
  lands in the pending queue.
