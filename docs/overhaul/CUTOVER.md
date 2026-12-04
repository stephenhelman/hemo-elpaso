# CUTOVER: hemoelpaso.org becomes the primary domain

Canonical host: **https://hemoelpaso.org** (apex, no www). `www.hemoelpaso.org` redirects to it. The old
**hemo-el-paso.org** (and `www.`) redirect to it with the path and query kept (308), **except** `/brand/*` and
`/api/checkin-qr/*`, which keep being served from the old host because they are the images inside emails that were
already sent (logo, QR code) and some mail clients do not follow redirects for images.

## How it works (code)

| Piece | Where |
| --- | --- |
| One source of truth for the site's URL | `siteUrl()` / `SITE_URL` in `src/lib/site.ts`. Reads `NEXT_PUBLIC_SITE_URL`, falls back to `NEXT_PUBLIC_BASE_URL` (old name). **Production with neither set throws** (and `scripts/vercel-build.mjs` fails the build). Previews use `VERCEL_URL`; local dev uses `http://localhost:3000` |
| Old host and www redirects | `redirects()` in `next.config.mjs`, rules from `scripts/host-redirects.mjs`. Chosen over `middleware.ts` because redirects() is matched against **every** path (middleware only runs for its short matcher list). Query strings are kept automatically. No redirects are generated for localhost or `*.vercel.app` |
| Mail "from" addresses | **Unchanged** (`NEXT_PUBLIC_EMAIL_DOMAIN`, `EMAIL_FROM`) until hemoelpaso.org is verified in Resend. See the TODO in `emailDomain()` |
| Do NOT also set a Vercel domain redirect for the old hosts | It would redirect `/brand/*` and `/api/checkin-qr/*` too. Attach them as ordinary domains and let the app redirect |

## Cutover checklist (do these in this order)

**0. Before you start.** Merge `chore/primary-domain` and deploy to Production **with the env vars unchanged**. It is safe: with the old host still canonical nothing visible changes. Confirm the site still works.

**1. Vercel: add the domains** (Settings → Domains). Add `hemoelpaso.org` and `www.hemoelpaso.org` as ordinary domains (no Vercel redirect). Make `hemoelpaso.org` the primary production domain. Keep `hemo-el-paso.org` and `www.hemo-el-paso.org` attached as ordinary domains. If either currently has a Vercel redirect set, remove it. Vercel shows the exact DNS records for each; use those values.

**2. Cloudflare DNS for hemoelpaso.org.** Lower TTLs first (300 s). Create the records Vercel lists, normally:

| Type | Name | Value | Proxy |
| --- | --- | --- | --- |
| A | `@` | `76.76.21.21` | **DNS only** (grey cloud) |
| CNAME | `www` | `cname.vercel-dns.com` | **DNS only** (grey cloud) |

Wait for the green check and issued certificate on both domains in Vercel (minutes to an hour). Leave hemo-el-paso.org's DNS exactly as it is (its mail records must not change).

**3. Add the new origins everywhere (additive, before the switch).**
- **Auth0** (Application → Settings). Add, do not remove:
  - Allowed Callback URLs: `https://hemoelpaso.org/api/auth/callback`
  - Allowed Logout URLs: `https://hemoelpaso.org` and `https://hemoelpaso.org/api/auth/login?returnTo=/admin&prompt=login`
  - Allowed Web Origins: `https://hemoelpaso.org`
  - Keep the old URLs for 30 days.
- **Cloudflare Turnstile** → widget → Hostnames: add `hemoelpaso.org` and `www.hemoelpaso.org`.
- **Sanity** (manage.sanity.io → API → CORS origins): add `https://hemoelpaso.org`, **Allow credentials** ticked.
- **R2 bucket CORS**: add `https://hemoelpaso.org` to AllowedOrigins (methods PUT, GET, HEAD; headers `content-type`, `content-length`; the admin photo and flyer uploads PUT straight from the browser). Check what is allowed today and keep the existing entries.
- **Google Cloud** (only if the Places key has HTTP-referrer restrictions): add `https://hemoelpaso.org/*`. The key is used on admin forms only.

**4. Production environment variables** (Vercel → Settings → Environment Variables → Production):
- `NEXT_PUBLIC_SITE_URL` = `https://hemoelpaso.org` (new)
- `AUTH0_BASE_URL` = `https://hemoelpaso.org`
- Leave `NEXT_PUBLIC_BASE_URL` alone (it is only a fallback now; delete it in step 11).
- Do **not** change `NEXT_PUBLIC_EMAIL_DOMAIN` or `EMAIL_FROM`.

Then **Redeploy Production with "use existing build cache" unticked** (`NEXT_PUBLIC_*` values and the redirect rules are fixed at build time).

**5. Sanity webhook** (API → Webhooks): change the URL to `https://hemoelpaso.org/api/revalidate`. Keep the same secret.

**6. R2 custom domain `media.hemoelpaso.org`** (can be done any time after step 2):
1. Cloudflare → R2 → the bucket → Settings → Custom Domains → add `media.hemoelpaso.org`.
2. Cloudflare → hemoelpaso.org → Security → WAF → Custom rules → create a **Block** rule, expression:
   `(http.host eq "media.hemoelpaso.org" and (starts_with(http.request.uri.path, "/photos-pending/") or starts_with(http.request.uri.path, "/uploads/")))`
   (the admin reads pending photos with short-lived presigned addresses on the storage API, so nothing public needs
   these paths; `docs/STORAGE.md`).
3. Add `https://hemoelpaso.org` to the bucket CORS if not already there (step 3).
4. Set `R2_PUBLIC_URL` = `https://media.hemoelpaso.org` in Production and redeploy.
5. **Rewrite the stored URLs.** Existing rows hold full URLs written at upload time, so the env change alone does not move them: `npx tsx scripts/rewrite-media-urls.ts --from <old R2_PUBLIC_URL> --to https://media.hemoelpaso.org` (dry run), then add `--apply`. Run it with the production `DATABASE_URL` in your shell for that one command.
6. Check a public gallery photo and a flyer load from `media.hemoelpaso.org`, and that `https://media.hemoelpaso.org/photos-pending/x` is blocked.
7. Only then turn off the old public `r2.dev` URL for the bucket (it cannot be filtered by path).

**7. Resend (later, when you are ready to move mail).** Resend → Domains → Add `hemoelpaso.org` (region us-east-1), add the SPF/MX (`send` subdomain), DKIM and DMARC records it lists in Cloudflare DNS, click Verify. Only when it says Verified: set `NEXT_PUBLIC_EMAIL_DOMAIN=hemoelpaso.org` and `EMAIL_FROM` to a hemoelpaso.org sender, switch `PRIVACY_EMAIL` in `src/lib/site.ts` to `mailbox("privacy")`, create the role mailboxes on the new domain, redeploy. Keep the old domain verified until replies are confirmed.

**8. Google Search Console.** Add a **Domain property** for `hemoelpaso.org` (verify with the DNS TXT record in Cloudflare), submit `https://hemoelpaso.org/sitemap.xml`. In the old property use **Change of address** if the tool is offered (it needs the old site to be redirecting, which it now is).

**9. Smoke test** (private window), see below.

**10. Keep the old domain.** Leave hemo-el-paso.org registered and attached to the project for as long as old emails can be opened (unsubscribe links never expire). Do not let it lapse.

**11. After 30 days:** remove the old Auth0 callback/logout/origin URLs, the old Sanity CORS origin and the old Turnstile hostname, and delete `NEXT_PUBLIC_BASE_URL`.

## HOEP's mailing address (emails)

- [ ] **Approve HOEP's mailing address** (board). Proposed: PO Box 641377, El Paso, TX 79904.
- [ ] After approval, set it in Studio → Site settings (`RUNBOOK.md`, "HOEP's mailing address in emails") and send a test.

## When HOEP's Twilio number goes live (phone system)

**(915) 539-7353 is an officer's personal number. It does not move to Twilio. Take it off the site when the new HOEP
number goes live** (after the phone menu, voicemail and policy v3 are live; see `PHONE_AUDIT.md`).

### Everything below must be true before the new number goes on the website or a flyer

**A. Decisions and wording**
- [ ] The board has approved policy v3 (`docs/legal/POLICY_V3_DRAFT.md`, including "Statements to confirm").
- [ ] A Spanish speaker has reviewed the spoken lines and the new policy text (`ES_REVIEW.md`).
- [ ] The attorney has answered, or the board has accepted as open, `ATTORNEY_QUESTIONS.md` 26, 28, 29, 30, 31, 32, 34, 35, 36, 37 and 38 (the phone line; 33 and 39 are for board calls).
- [ ] `LEGAL_EFFECTIVE_DATES.privacy` in `src/content/legal/meta.ts` is the deploy day (each legal page has its own date).\n- [ ] `RUNBOOK.md`, "Before switching the phone line on", is complete.

**B. Deployed**
- [ ] The voicemail and policy branches are merged and deployed together; the build log shows the migration applied.
- [ ] `/privacy` shows version 3 with the right date, in both languages.

**C. Twilio console** (`TWILIO_SETUP.md`)
- [ ] vicepresident@ owner and president@ user, both with two-factor authentication; nobody else.
- [ ] Account upgraded; number bought; geographic permissions US only; spending alerts and low-balance notice set.
- [ ] **Enforce HTTP Auth on Media URLs is on.** Call recording and transcription are otherwise off.
- [ ] Fallback TwiML Bin holds the current text; "A call comes in" and "Primary handler fails" are set.

**D. Vercel, Production**
- [ ] `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`, `TWILIO_FALLBACK_NUMBER`, `PHONE_DATA_KEY`
      (a copy of the key kept safely); `TWILIO_MODE` unset; redeployed. Preview has none of them.
- [ ] `TWILIO_FALLBACK_NUMBER` must belong to a current officer; change it in Vercel when that person leaves.
- [ ] `CRON_SECRET` is set and `/api/cron/retention` shows 200 in the logs.

**E. In the site**
- [ ] Every menu option has a verified duty number, with the right hours.
- [ ] Settings → Phone shows no warnings.
- [ ] president@ and vicepresident@ receive mail; the "New voicemail" route's test arrives.
- [ ] The President and Vice President can open Admin → Voicemail; the Secretary and admin@ cannot.
- [ ] "Phone line" feature toggle is on.

**F. Tested on the real number**
- [ ] Every box under "Test calls after setup" in `TWILIO_SETUP.md`.
- [ ] Whoever answers knows to press 1 to take a call, and the board has agreed who returns messages and from which phone.
      (Admin → Voicemail → "Show number" gives the President and Vice President the caller's number. The number said in
      the message is the backup, for hidden numbers.)

### Before the new phone menu is switched on (phase 4, `feat/phone-menu-runtime`)

> **HARD GATE: the New phone menu switch stays OFF in production until the backfill (phase 5, `feat/phone-backfill`)
> has been merged, deployed, AND passed the three-phone test on the development subaccount** ("Backups and ring limits"
> below, ticked by a person). The Privacy Policy says a call may ring several board members in turn; backfill is what makes
> that sentence true: the person on duty, then up to three backups one at a time, then voicemail. Merging is not enough.
> Do not switch it on in production for a test, either: test with a draft test call (Settings → Phone → Phone menu → Edit)
> or on the development subaccount.

Version 1 of the new menu was made from today's menu by a database change; no person approved or checked it
(`PHONE_AUDIT.md`, section 10). On Settings → Phone → Phone menu:

- [ ] A person confirms the **hours** of every line, in both languages.
- [ ] A person confirms the **language tags**: whoever would answer each line has that language on Admin → My phone.
- [ ] **Spanish-side coverage on every ring line.** For each ring line, the Spanish row of the preflight panel
      (below) says "Would ring now" at some hour: its duty person is tagged **Spanish** on My phone, not only English.
      Version 1's Officer line follows today's officer line on both sides, so tag that person for both languages or
      assign a Spanish-speaking officer in the new-menu duty settings. A Spanish caller who reaches nobody goes to voicemail.
- [ ] **The preflight panel** (Settings → Phone → "New phone menu" card → "Open the preflight checklist", or the Phone
      menu page): every ring line and language shows who would ring right now and, if nobody, why. "Needs fixing" rows are
      the ones that would ring nobody at ANY hour (no number, not verified, left the board, no pledge, no language tag,
      unreadable hours). "Outside hours" rows are normal. Check it again during the hours each line is meant to ring.
- [ ] The board has read "How this differs from today's menu" on that page, including the five caller-facing items: keys
      work during the greeting and change meaning, the path to a person is longer, a missing language tag sends a call to
      voicemail, invalid-key and unanswered messages are in one language, and the Voicemail list labels change.
- [ ] The President has **signed in at least once** with their own Workspace account (the first sign-in links the account),
      so that they can open Review and approve a menu. The settings account (admin@) drafts and the President decides: a
      President who is also Vice President is refused, so this needs two different people. (Until the switch has first
      been turned on, the Vice President may approve too; after that only the President.)
- [ ] The Voicemail list shows labels from the version each message used; a message from before the switch still shows
      "2 · Spanish" style labels.

**Backups and ring limits (phase 5).** Set up before the switch goes on; the three-phone test is the last box.

- [ ] **Backups.** Settings → Phone → Phone menu → Edit → "Who answers the new menu": for every ring line and EACH language,
      add 1 to 3 backups (up to 6 may be listed; three are rung in a call, starting from a different one each time).
      Only people tagged with that language on My phone can be listed. The person on duty can't also be a backup (the
      page refuses it, and refuses a duty swap that would do it). Saving emails the four officers.
- [ ] **Each backup is ready.** On the Phone menu page, the preflight panel lists every backup under its line, with "Would
      ring now" or the reason. Each person has a signed pledge, a verified number, "available for calls" on and their own
      hours set, and has chosen **their own ring number** on Admin → My phone: a backup is rung on that number, while duty
      calls ring the number assigned on Settings → Phone. A backup who is "Outside their own hours" at night is normal.
- [ ] **No line is left with nobody.** A line shows "Needs fixing" only when its duty person never could ring AND no
      backup ever could. Check both languages.
- [ ] **Ring limits** are known to the board: one caller can make the phones ring 3 times in 24 hours, hidden numbers
      share 10 a day, and all callers together 100 ring legs a day. A call over a limit goes straight to voicemail. Today's
      counts are on the preflight panel (counts only, no numbers). The limits are constants in `lib/phone/ring-limits.ts`.
- [ ] **The board knows the wait:** the caller hears ringing for the person on duty (20 s), then once "Please stay on the
      line while we try to reach someone", then each backup for up to 15 s, about 65 s in all, then voicemail. Late in the wait a backup is not started if it would ring for less than 8 s. A leg that
      has begun is never cut off, so a backup who answers and takes a while to press 1 can make it longer.
- [ ] **Spanish review** of the new line `backup_hold` and the new editor and preflight words (`ES_REVIEW.md`).
- [ ] **The three-phone test passed on the development subaccount** (the checklist below, "Three phones").

**Switching on and off.** admin@ only: Settings → Phone → **New phone menu** → Switch on / Switch off. It is not a feature
toggle and has no Privacy Policy text. Switching on is refused if no approved version the line can play exists; the
preflight warnings never block. The four officers are emailed each time and the audit log records who and when.
Order when a call arrives: Phone line off, then the closed switch, then the New phone menu, otherwise today's fixed menu.
Anything unreadable (the switch, the database, a slow read) means today's menu. Switching OFF is the rollback: the next
call hears today's menu; a call in progress finishes on the menu it started with.

**The closed switch** (Settings → Phone → "Close the phone line"; admin@, the President and the Vice President). Use it to
send every call to voicemail for up to 14 days (a holiday, a board emergency) without touching the menu. Callers hear
that we are not taking calls through the end date (English, then Spanish) and can leave a message, filed under "Closed (all
calls)". It reopens by itself after the end date, or "Reopen now". It works with the new menu on or off, and the Phone
line toggle off still wins (calls then go to the fallback number and nothing is recorded). The four officers are emailed.

**Printed materials and listings.** The key meanings change when the new menu is on (language first, then the menu:
for example "2 for an officer" in English, "2 then 2" in Spanish). Do not print or publish key instructions from today's
menu ("press 3 for an officer") for the new number until the board has decided which menu is live; flyers, the website,
Google Business Profile, directory listings and the voicemail of the old personal number should say only the number, not
key sequences.

**Real-phone checklist (development subaccount through a tunnel, switch ON; see `TWILIO_SETUP.md`).** Tick each; a
failure is a reason not to switch on in production.

- [ ] Both languages: press 1, then each option; press 2, then each option. The menu, prompts and messages are in the
      chosen language only.
- [ ] A ring option, answered: the answering phone hears the screening words in its own language; press 1 connects.
- [ ] A ring option, not accepted (another key, or nothing): the caller goes to voicemail with that option's greeting.
- [ ] A ring option outside its hours, and one whose person has "available for calls" off: the caller goes straight to
      voicemail.
- [ ] A message option: read, then the menu again. After six readings the call ends politely.
- [ ] A voicemail option with a custom greeting, one without, and a ring option that falls to voicemail with and without
      one: the custom words, then the standard notices, then the beep; otherwise the shared greeting. Each message appears on
      Admin → Voicemail labelled with the option and language.
- [ ] No input at the language step twice, then at the option step twice: goodbye, hang up. A wrong key says so first.
- [ ] The closed switch on: every call hears the closed notice and leaves a message; after its end date (or "Reopen now")
      the menu is back.
- [ ] A mid-call approval or "go back": a call that began before it keeps playing its own version; the next call plays the
      new one.
- [ ] The New phone menu switched off during a call: that call finishes; the next one hears today's menu.
- [ ] Nobody is rung when it shouldn't: a person off the board, without the pledge or the language tag goes to voicemail
      (or, now, to that line's backups).

**Three phones (development subaccount, switch ON; the caller's phone plus three: duty, backup 1, backup 2).** Tick each.

- [ ] All ring out: the caller hears ringing, then "Please stay on the line…" ONCE, then ringing again, then the voicemail
      greeting; the message is tagged with the option and language. Console: three outbound legs, none of them billed
      (unanswered legs are free; confirm the price shown).
- [ ] The person on duty answers and presses 1: connected. Nobody else's phone rings.
- [ ] Duty declines (any other key), then backup 1 answers and presses 1: connected. Duty's phone is not rung again.
- [ ] Personal voicemail answers on TWO legs without pressing 1 (duty and backup 1), then backup 2 presses 1: connected,
      and nothing was left in either personal voicemail.
- [ ] Everyone declines: the caller reaches voicemail, with the option's own greeting; no leg is rung after three backups.
- [ ] The caller hangs up in the middle of the chain: no later leg rings.
- [ ] The gap between legs: about a second or less of silence; nothing is said between backups. Write down what you hear.
- [ ] Ringback: the caller hears ringing during each leg, including the second and third. Write down any difference.
- [ ] The person on duty has "available for calls" off: the caller hears the hold line and backup 1 rings at once.
- [ ] A backup who is off, outside their hours, or without the pledge is skipped, not rung.
- [ ] Rotation: five calls in a row that all reach tier 2 start with a different backup each time (in turn).
- [ ] The per-caller limit: the same phone calls four times in a day and each time reaches a ring line; the FOURTH call goes
      straight to voicemail with no ringing and no hold line. Another phone is not affected.
- [ ] Spanish: the same, with the hold line in Spanish and Spanish-tagged backups.
- [ ] Admin → Settings → Phone → preflight: today's counts have gone up by what you did; no number is shown anywhere.

### Before "Board calls from the website" (`phone_dialer`) is switched on, and callbacks (phase 6, `feat/phone-callbacks`)

That one switch covers the dialer AND callbacks (there is no separate callbacks toggle). The Privacy Policy sentence
"Returning your call" appears with it. So:

- [ ] **Everyone who dials or can be rung has signed pledge version 2** (Admin → My phone). Version 1 signatures no longer
      count: until then they can't call, and the new menu doesn't ring them.
- [ ] If the permission matrix was ever saved in production, tick Member at Large for Call families from the website.
- [ ] One live call by a Member at Large from Admin → Call list, with the browser's Network and WebSocket frames searched
      for the family's number: nothing.
- [ ] Migration `20261213120000_call_list_view_audit` is applied in production.
- [ ] **The callbacks branch (`feat/phone-callbacks`) is merged and tested** (the checklist below passed on the development
      subaccount), before the switch goes on in production.
- [ ] `npm run check:phone-callbacks` and `npm run check:all` pass on the deployed commit; `check:phone-fixed` is unchanged.
- [ ] Migration `20261212120000_phone_callbacks` is applied in production (`npm run db:deploy`).
- [ ] Twilio: the dialer's TwiML App and API key are set (see `TWILIO_SETUP.md`); browser calling works for a board member
      WITHOUT the dialer permission who holds a callback.

**Callbacks, three phones (development subaccount, `TWILIO_MODE=allowlist`; the caller's phone A, the assignee's phone B, the President or VP's browser C).** Tick each.

- [ ] A leaves a voicemail. C (Admin → Voicemail) assigns the callback to B's person. The email to B says only that a
      callback is waiting, with a link: no option, language, caller or number.
- [ ] B opens Admin → Callbacks (sign in as a board member WITHOUT the dialer permission): sees only the label, the
      language, the tries left and Call. No number anywhere, including the page source.
- [ ] **Browser call:** B presses Call → "Call from this device". A's phone rings from the HOEP number; B and A talk. In
      the browser's developer tools (Network, including **WS** frames) search for A's number in any form, with and without
      the +1: nothing. Write down what the Voice SDK shows in `call.parameters` (must be the call id only).
- [ ] **Ring my phone:** B's phone rings from the HOEP number, B presses 1, A's phone rings from the HOEP number. B's phone
      log shows the HOEP number only, never A's.
- [ ] Results: choose each of Reached, Left a message, No answer, Wrong number on separate attempts. Reached and Wrong
      number end the callback; C sees the result on the message.
- [ ] Skip a result: the attempt counts (tries left goes down) and C sees "no result recorded".
- [ ] A fourth attempt is refused after three; C reassigns (the same person, or someone else): three new tries.
- [ ] A hidden number, and a number from outside the US: the message can't be assigned ("Show number" instead).
- [ ] C takes the callback back while B is on the page: B's next Call is refused; a call already connected finishes and its result can still be saved.
- [ ] B is removed from the board (or the pledge is voided) between pressing Call and answering "1" on "Ring my phone": the call is not placed.
- [ ] Delete the voicemail: B's list is empty, the next Call is refused, and nothing of A remains on the row.
- [ ] Admin → Settings → Permissions: the note under "Call families from the website" reads "Callback assignees can dial only the callbacks assigned to them." (EN and ES).

### Then publish the number and remove the old one

- [ ] **Code:** change the five fields of `SITE_PHONE` in `src/lib/site.ts`. That one constant feeds the footer, contact
      page, scholarship contacts, every email, the RSVP and registration messages (`{phone}`), the legal pages
      (`{PHONE}`), the schema.org data, the Sanity fallback and `scripts/seed-sanity.ts`.
- [ ] **Code, examples only:** the sample number in `src/sanity/schemas/documents/siteSettings.ts`,
      `src/sanity/schemas/objects/link.ts` and `scripts/check-conferences.ts`.
- [ ] **Sanity (production dataset):** Studio → Site settings → phone (display and E.164). Then search the other
      documents for the old number, including links of type "phone" and people or resource entries. The site shows the
      Sanity value over the code value.
- [ ] **Flyer templates:** the repository has none. Check the design files flyers are made from, and flyers already
      uploaded for upcoming events; replace and re-upload any that print the number.
- [ ] **Letterhead:** `npx tsx scripts/make-letterhead.ts`, then re-export `brand/HOEP-letterhead.pdf`.
- [ ] **Database email templates:** Admin → Settings → Email Templates: look for the number.
- [ ] **Legal pages:** they change with `SITE_PHONE`; with the policy v3 release set the date of each page whose text\n      changed (`LEGAL_EFFECTIVE_DATES` in `src/content/legal/meta.ts`).
- [ ] **Outside the site:** Facebook group, business listings, printed material.
- [ ] **Verify:** `grep -rnE "539[-. )]*7353|5397353" src scripts` finds nothing, and the live home, contact and privacy
      pages show the new number.

## Old-site URLs (the previous hemoelpaso.org website)

`scripts/legacy-redirects.mjs` (loaded by `next.config.mjs` after the host rules) sends the old site's URLs to the closest new page with a 308 (query kept):

| Old path | New page |
| --- | --- |
| `/home-1104`, `/home` | `/` |
| `/about-us-5023`, `/about-us` | `/about` |
| `/resources-2315` | `/resources` |
| `/get-involved-2932` | `/get-involved` |
| `/calendar-of-events-3522`, `/calendar-of-events` | `/events` |
| `/contact-us-6020`, `/contact-us` | `/contact` |
| `/scholarships-9537` | `/scholarships` |
| `/event-registration-contact-form` | `/events` |
| `/event-sponsorship-contact-form` | `/contact` |

The old unsuffixed `/get-involved`, `/resources` and `/scholarships` are real routes of the new site, so they are not redirected. `npm run check:legacy-redirects` fails if a rule ever collides with a real route. Source list: the old-site archive (`data/links.csv`, `wayback/index.md`).

## What people will notice

- **Board members sign in again once** on the new host (the Auth0 session cookie belongs to one host).
- **Language:** the `locale` cookie is also per host. Families who open an emailed link keep their language because those links carry `?lang=es` and the redirect keeps the query. Someone who types the address or uses a bookmark sees English once, until they switch (then it is remembered for a year).
- No cookie sets a `domain`, so nothing needs changing there.
- Emails sent before the switch keep working: page links redirect; the logo and QR image are served directly from the old host.

## Smoke test

Replace `<token>` with a real invitation or check-in token where noted. `-I` shows the redirect without following it.

1. Old host, page links keep path and query:
   `curl -sI "https://hemo-el-paso.org/rsvp/<token>?lang=es"` → `308`, `location: https://hemoelpaso.org/rsvp/<token>?lang=es`. Same for `/confirm/<token>?lang=es`, `/api/unsubscribe?token=<token>&lang=es`, `/admin`, `/api/auth/callback?code=x&state=y`, and `www.hemo-el-paso.org`.
2. Old host, images still served (no redirect): `curl -sI https://hemo-el-paso.org/brand/email-header.png` → `200`; `curl -sI https://hemo-el-paso.org/api/checkin-qr/<token>` → `200` image/png for a live token.
3. `curl -sI https://www.hemoelpaso.org/events?lang=en` → `308` to `https://hemoelpaso.org/events?lang=en`.
4. `https://hemoelpaso.org` loads over HTTPS; `/sitemap.xml` and `/robots.txt` list only hemoelpaso.org; view source: canonical, og:url and JSON-LD use hemoelpaso.org.
5. Sign in at `https://hemoelpaso.org/admin` with a board account → lands on `/admin/dashboard`. A non-board account → `/access-denied`, and "Sign in with a different account" shows the picker.
6. Studio: `/admin/studio` loads; edit and publish a trivial change, confirm it appears on the site within seconds (webhook works).
7. Upload and approve a test photo (R2 CORS + new media host); a form with Turnstile works (`/contact`).
8. Email: send a test (admin → Settings → Email templates, or Resend a confirmation). Links and the QR image in it point at `hemoelpaso.org`; sender is still the old verified domain.
9. Old-site URLs: `curl -sI https://hemoelpaso.org/about-us-5023` → `308`, `location: /about` (and `/contact-us-6020?lang=es` keeps its query). `/get-involved` itself is `200`.
10. `https://hemoelpaso.org/api/cron/retention` and `/api/cron/send-reminders` without credentials return 401.

## Environment variables that hold a URL or host

| Variable | Value | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | `https://hemoelpaso.org` | **The** site URL. Build-time. Required in Production |
| `NEXT_PUBLIC_BASE_URL` | (old name) | Fallback only; remove after the cutover settles |
| `AUTH0_BASE_URL` | `https://hemoelpaso.org` | Read by the Auth0 SDK; must match the Auth0 dashboard URLs |
| `AUTH0_ISSUER_BASE_URL` | Auth0 tenant | unchanged |
| `R2_PUBLIC_URL` | `https://media.hemoelpaso.org` after step 6 | Full URLs are stored in the DB: run `scripts/rewrite-media-urls.ts` |
| `NEXT_PUBLIC_EMAIL_DOMAIN`, `EMAIL_FROM` | old verified domain | Change only in step 7 |

## Rollback

| Symptom | Do this |
| --- | --- |
| New domain not resolving / wrong certificate | Not an app problem. Wait for Vercel's green check. DNS only (grey cloud) records, and no Cloudflare proxy in front |
| **Login fails** (callback mismatch) | Auth0 URLs missing (step 3). Meanwhile set `AUTH0_BASE_URL` and `NEXT_PUBLIC_SITE_URL` back to the old domain and redeploy |
| Sign-up/contact form fails the security check | Turnstile hostnames (step 3) |
| Photo or flyer upload fails in admin | The error on screen and the Vercel log (`[flyers]` / `[photos]`) name the step; if it is the upload itself, R2 bucket CORS (step 3) |
| Photos or flyers broken after step 6 | Put `R2_PUBLIC_URL` back; if rows were rewritten, run `rewrite-media-urls.ts` with `--from`/`--to` swapped |
| Edits in Sanity don't appear | Webhook URL (step 5) or Sanity CORS |
| Anything else after the redeploy | Vercel → Deployments → previous good deployment → ⋯ → **Promote to Production** (instant) |
| Need to close sign-ups immediately | `REGISTRATION_OPEN=false` → redeploy |

## Database migrations on deploy

Production migrations are **automatic**: each Production deploy runs `prisma migrate deploy` before `next build`
(`scripts/vercel-build.mjs`, set in `vercel.json`); previews never migrate. Before the first Production deploy make sure
`DIRECT_URL` is set for Production and that the dashboard Build Command override is off. Full workflow and the manual
fallback (`npm run db:deploy`, needs `.env.production.local` and a typed confirmation): `docs/DATABASE.md`.

## After any database reset/restore

Seed the email template catalogue (admin → Settings → Email templates) or it stays empty:
`npm run db:seed-templates` on a dev DB, or on production (on purpose):
`ALLOW_PROD_DB=yes npx tsx scripts/seed-templates.ts` (with the production `DATABASE_URL`/`DIRECT_URL` in your shell). Idempotent. `scripts/bootstrap-admin.ts` also does it.

## Production environment variables: complete list

| Variable | Notes |
| --- | --- |
| `DATABASE_URL` | production Neon (pooled). Production only: the Preview environment gets the **dev branch** string instead |
| `DIRECT_URL` | production Neon, **direct** (non-pooled). Needed because every Production build runs `prisma migrate deploy` |
| `AUTH0_SECRET`, `AUTH0_CLIENT_ID`, `AUTH0_CLIENT_SECRET`, `AUTH0_ISSUER_BASE_URL` | unchanged |
| `AUTH0_BASE_URL` | site URL |
| `NEXT_PUBLIC_SITE_URL` | site URL (`https://hemoelpaso.org`); `NEXT_PUBLIC_BASE_URL` is the old name, fallback only |
| `NEXT_PUBLIC_EMAIL_DOMAIN` | mailbox domain (optional; default `hemo-el-paso.org`) |
| `RESEND_API_KEY`, `EMAIL_FROM` | **required**; without `EMAIL_FROM` production refuses to send |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | **required** for the public forms |
| `CHECKIN_TOKEN_KEY` | **new, required**: 64 hex chars (`openssl rand -hex 32`). Keep a copy somewhere safe. |
| `CRON_SECRET` | reminder cron auth |
| `REGISTRATION_OPEN` | `false` / `true` |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL` | **required** (flyers/photos): the production build fails without them. Preview gets the **development** bucket (`docs/STORAGE.md`); the production bucket is refused there |
| `DEEPL_API_KEY` | board-only translate |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER` | phone line (`TWILIO_SETUP.md`); optional `TWILIO_API_KEY_SID`/`_SECRET`, `TWILIO_FALLBACK_NUMBER`. Production only |
| `PHONE_DATA_KEY` | **required for voicemail:** 64 hex chars (`openssl rand -hex 32`). Production only; keep a copy somewhere safe |
| `NEXT_PUBLIC_GOOGLE_PLACES_API_KEY` | address autocomplete |
