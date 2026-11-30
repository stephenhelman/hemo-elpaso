# Board side in Spanish: audit and plan

Read-only audit at commit `7f0418b`, 2026-11-30. No code changed. Full file-by-file and string-by-string lists are in `ES_INVENTORY.md`; the words already in use are in `ES_GLOSSARY.md`.

## Summary

- The frame (menu), dashboard, dialer, My phone, voicemails and most newer settings pages are in Spanish.
- The review queue, call list, most event screens, board management, sign-ins, duplicates and the audit log are English.
- A board member's language is only a browser cookie. It is not saved to their record, so emails and phone prompts can't follow it.
- A board member who reads Spanish and answers the **events** line hears "Press 1 to accept" in **English only**. If they don't press 1, the caller goes to voicemail.
- No translation entry found by the scan has English without Spanish. The gap is text that was never put into a translation.

## 1. What is translated today

"Spanish" means translated through a translation file (`src/translation/*`) or a local EN/ES dictionary in the component. Both patterns are in use.

### Pages and areas

| Screen | Status | Notes |
| --- | --- | --- |
| Sign-in (Auth0) | Not controlled by the site | We redirect to Auth0 and pass no language |
| Access denied, no household | Spanish | Error text uses tú, the rest usted |
| Menu, sidebar, mobile menu | Spanish | "HOEP Admin" and "Toggle menu" are English |
| Dashboard | Spanish | Dates use `es-MX`; elsewhere `es-US` |
| **Review queue** and household review | **English** | Only the Call button and call bar are Spanish. Hold reasons and call results have Spanish written, but the page reads `.en` |
| Merge dialog, Duplicates | English | One role-address message is Spanish |
| **Call list** (Event → Invitations) | **English** | Only the sensitive-title warning is Spanish. The grey script box already shows the title and date in the family's language; its "When", "Where" and instructions are English |
| **Dialer** (call bar) | Spanish | Buttons, results, endings and problems |
| **My phone** and pledge | Spanish | Pledge wording is still marked draft |
| Voicemail | Spanish | |
| Events list, event edit | Partial | Row menus, quick actions, flyer upload, virtual settings and English/Spanish inputs are English |
| New event, attendees, photos, recap, requests, print sheet, invitation report | English | |
| Check-in | English | Walk-in form has only the hidden-character message in both languages |
| Mailing list, flyer labels, event statistics | Partial | Mostly English |
| Attendance | Spanish, except the export button | Dates are English |
| Patients (list, new, detail) | Partial | Contact preferences, review panel, resend confirmation are English |
| Inactive households | Spanish | |
| Sign-ins (identities) | English | |
| Audit log | English | 169 action types shown as raw codes |
| Settings heading and tab names | English | Spanish pages sit under English tabs |
| Settings → General | English | Placeholder page |
| Settings → Features, Permissions, Board sign-in, Phone, Email routing | Spanish | Permissions shows "PHI" |
| Settings → Email templates | Partial | List and editor labels Spanish; page headings, preview/test dialog, and the template names and descriptions (stored in the database) English |
| Settings → Board | English | Only the newest messages are Spanish |
| Site content (Sanity Studio) | English | See below |

### Dialogs, toasts and validation messages

| Kind | State |
| --- | --- |
| Confirm dialogs | Spanish: email routing, phone, voicemail, cancel RSVP, inactive households, household panel, patient merge, event delete. English: remove board role, check-in and undo, delete photo, send invitations, unlink sign-in |
| Pop-up forms | English: merge, assign role, invite board member, remove invitation, decline request, photo captions |
| Shared defaults | "Confirm", "Cancel", "Processing...", "Close", "Export CSV", "Export failed" are English |
| Toasts | Translated on the Spanish screens. English on the rest |
| Server errors | About 130 distinct English sentences returned by `/api/admin/*` and shown as-is, **including on translated screens** (event edit, templates, household panel) |
| Browser messages | "Required field", date pickers and "Choose file" follow the browser's own language, not the site |
| Crashes | There is no admin error page, so a failure shows the framework's English message |
| Dates | 43 places force English dates |
| Printed and downloaded | Sign-in sheet, event report, contact list and patient CSV are English |

### Emails board members receive

| Email | Goes to | Language today |
| --- | --- | --- |
| Board role welcome | The new member | Body follows the record's `preferredLanguage`, but **Invite always saves `en`**. **Subject is English** (one `subject` column), so a Spanish one reads "Your Board Role at HOEP: Presidente/a" |
| Change notices (roles, send-as, board email, sign-in unlinked, permissions, features, sign-in rule, phone, pledge) | Four officer addresses | Both, English first. Role codes and permission keys are raw. "a board member" / "a former board member" stay English inside the Spanish line |
| Email routing changed, route test | Officers / route recipients | Both |
| New voicemail | `phone.voicemail` route | Both |
| Sign-in needs review, records merged | `board.duplicates` route | Both |
| Privacy request | `privacy.requests` route | Both |
| Contact form message | Route for the reason | **The visitor's language**, not the reader's |
| Template "send test" | Address typed in | Sample is the English check-in template |

The check-in, event-published and event-cancelled templates are English only. The scan found no code that sends them, apart from the template test.

Outside the site's control: mail from Auth0, Google Workspace, Twilio, Sanity and Vercel.

### Phone prompts a board member hears

All prompts already have Spanish text except test-mode notices. Only the choice of language needs to change.

| Prompt | Language today |
| --- | --- |
| Screening ("A call from…", "Press 1 to accept", "Connecting") | By the line the **caller** chose: events = English only, Spanish line = Spanish only, officer = both |
| "Ring my phone" and its results | Both, English first |
| Duty number verification | Both, English first |

### Sanity Studio

| Part | Can it be Spanish? |
| --- | --- |
| Studio's own buttons, menus, publish dialogs | **Yes.** Add the official `@sanity/locale-es-es` plugin (not installed; its latest release accepts our Sanity 3) |
| Our list names (`structure.ts`), field group and sort names | **Yes**, through Sanity's `i18n` keys |
| Rich-text style names and option list values | **Yes**, through `i18nTitleKey` |
| Document and field titles, help text (about 200 titles, 100 descriptions) | **No official way** in the installed version, based on its type definitions. Options: write both ("Título / Title"), or pick by cookie when the Studio config loads (needs a reload and a short trial first) |
| Our validation warnings | Same two options |
| Page content | Already entered in English and Spanish fields |
| sanity.io account and project management pages | Not ours to translate |

One catch, from reading the installed code: the Studio uses the language the person picked there; with no pick it takes the **last** language in the list. Adding the plugin alone would likely make Spanish the default for everyone. Order the list from the board member's preference.

## 2. Choosing the language

### Today

1. Cookie `locale` (one year, per browser). Default `en`. The browser's language is not read.
2. Set by the public switcher, the admin switcher (desktop and mobile) and `?lang=` links on public pages.
3. `/api/user/set-locale` copies `Patient.preferredLanguage` into the cookie only when a **public** page loads with no cookie. Admin pages never read the record.
4. The admin switcher does not save to the record, and no screen lets a board member set their own.
5. 23 files under `app/admin` read the cookie themselves; several do not check the value is `en` or `es`. Many client components get no language at all.

### Proposed

**Storage.** Add a nullable column `Patient.boardLanguage` (additive migration). `preferredLanguage` cannot do this job: it defaults to `en`, so "never chose" looks like "chose English", and it also sets the language of that person's family emails.

**One resolver.** `getBoardLocale()`: record → cookie → `en`. Use it in the admin layout and every admin page. Share it with client components through a small provider in the layout.

**Setting it.**
- The admin switcher saves to the record and the cookie.
- On the first visit with no saved value, ask once: "Español / English". Do not save the cookie silently, because the default cookie may never have been a choice.
- Invite board member gets a language field, so the welcome email is right.
- When the record has a value, write it to the cookie so public pages and the Studio match on a new device. A `?lang=` link changes the cookie but never the record.

**Sign-in.** The person is unknown before sign-in, so pass the cookie as Auth0 `ui_locales` from the login route, and enable Spanish in the Auth0 tenant (confirm it in the tenant's language list). Google's own screen follows the Google account.

**Server messages.** Return error codes and let the screen word them, as the phone and voicemail pages already do.

**Emails.** Most go to role or shared addresses, not people.
- Resolve each address: an exact record email, or a role address → the people holding that role now.
- Everyone resolved and agreeing → send that language only. Unknown or mixed → send both.
- This means one send per language group instead of one send to the list.
- Welcome email subject: add a nullable `EmailTemplate.subjectEs`.
- Contact form notice: label it by the reader's language; leave the visitor's message untouched and show which language they used.

**Phone prompts.** Add the duty number's record id to the screening address (ids only, as now). Look up its owner and speak the screening prompt, "Press 1" and "Connecting" in their language. "Ring my phone" already knows the caller's record; verification knows the number's owner. If there is no owner (fallback number), no saved value, or the lookup fails, keep today's behavior so the line is never silent. Do not use the "languages I can take calls in" setting for this; it means something else.

## 3. Size

### Counts

| Item | Amount |
| --- | --- |
| Board screen text that is English only | about 845 fragments (about 700 distinct) in 63 files |
| Label lists the scan doesn't count | about 70 labels |
| Server error messages | about 130 distinct |
| Downloads and tabs found by hand | about 65 |
| Audit action names | 169; an unused list in `enumConfig.ts` already drafts 51 |
| Sanity titles and descriptions | about 300 |
| Lines reading `.en` where Spanish exists | 23 |
| Lines forcing English dates | 43 |
| Board EN/ES pairs already written and in use | about 850 |
| Spanish written but unused (check before reuse) | about 350 pairs, including attendee, check-in and event sub-page text |

Estimate of new Spanish entries: **about 900** in the app, **about 120** audit action names and **about 300** for the Studio. Counts are from a code scan and are approximate; fragments merge into fewer, whole sentences.

### Phased plan

Each phase is one branch, in the order the board uses the screens.

| Phase | Work | Screen fragments / server messages | Size |
| --- | --- | --- | --- |
| 0. Words and groundwork | Settle the glossary conflicts and use usted for board text. Add the column, resolver, switcher save, first-visit question, date and error-code helpers, and a check that fails on new English-only admin text | none | M |
| 1. Sign-in, frame, dashboard | Auth0 language; shared dialog and button defaults; Settings heading and tabs; admin error page; dashboard dates | about 30 / 6 | S |
| 2. Review queue | Queue, household review, history, review panel, merge, Duplicates. Start with the `.en` fixes | about 130 / 26 | M |
| 3. Call list and dialer | Call list, invitations, RSVP requests, add RSVP; **screening prompts by preference** (consider shipping this first, on its own) | about 150 / 33 | M |
| 4. My phone and notices | Verify My phone; welcome email and subject; recipient-language sending; contact notice | few screen strings; email work | M |
| 5. Events | New and edit event, attendees, check-in, walk-in, photos, recap, flyers, mailing, print sheet, statistics, downloads. Split into event-day screens, then the rest | about 370 / 43 | L |
| 6. Households | Patients leftovers, Sign-ins | about 55 / 13 | S |
| 7. Settings and audit | Board management, template preview, audit log and action names | about 125 / 11, plus 169 names | M |
| 8. Studio | Locale plugin and ordering, list names, field titles | about 300 | M |
| Every phase | A fluent reviewer checks the new Spanish (`ES_REVIEW.md`) before video recording of that screen | | |

If time is short, phases 0 to 3 cover the daily work.

### Tests and care points

- Phone changes need updates to the phone routing, prompt and dialer checks, and a real test call.
- Notices must stay free of health and family details after the sending change.
- Audit `details` text is stored in English; translate action names and leave stored details as they are.
- Event titles, captions and other board-entered content keep their own EN/ES fields.

## Decisions needed

1. New `boardLanguage` column (recommended), or reuse `preferredLanguage`?
2. Emails: one language when it is certain, else both (recommended), or always both with the preferred one first (simpler)?
3. Studio field titles: write both languages (recommended), or try switching by cookie?
4. Which Spanish word for each conflict in the glossary, starting with officer (`directivo` or `oficial`), delete (`Eliminar` or `Borrar`) and role (`cargo` or `rol`)?
5. Ship the screening-prompt fix ahead of the screens?
