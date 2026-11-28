# Analytics (Vercel Web Analytics)

Page-view counts for a **fixed list of public pages**. Everything else is dropped in the browser before it is sent.
All the rules are in `src/lib/analytics.ts`; `npm run check:analytics` (part of `check:all`) enforces them.

## Which pages are reported

`/`, `/about`, `/events`, `/events/<name>`, `/events/<name>/recap`, `/gallery`, `/resources`, `/scholarships`,
`/get-involved`, `/contact`, `/register-info`, `/legal`, `/privacy`, `/terms`, `/children`.

An address is reported as **origin + path only**: every query string (including `?lang=`) and `#hash` is removed.
`<name>` must be lowercase letters, numbers and hyphens, 80 characters at most; an event with any other web address is
not counted.

**Never reported:** `/portal` (including `/portal/confirm-email/<token>`), `/confirm/<token>`, `/rsvp/<token>`,
`/unsubscribe`, `/no-household`, `/access-denied`, `/admin/*`, `/api/*`, "not found" addresses, and any page that is
not on the list. A new page is excluded until someone adds it, and the check fails until the new page is listed in one
of the two groups.

Vercel adds its own context to what is sent: country, device, browser, operating system, the route pattern, and the
referring address when a visitor arrives from another site. These rules do not control those. Per Vercel's
documentation it uses no cookies; re-read their current privacy page before telling members that, since it is their
statement, not ours.

## Custom events (off by default)

Two switches, and **both** must be on:

1. the **`analytics_events`** toggle (Admin → Settings → Feature toggles), which also changes the policy paragraph
   "Counting actions on public pages" from "Not yet available" to "Available since …";
2. **`NEXT_PUBLIC_ANALYTICS_CUSTOM_EVENTS=true`** in Vercel, read at build time (redeploy after setting it).

**Turn them on only after the board approves privacy policy v3 with that paragraph.** Custom events need a Vercel Pro
or Enterprise plan; each one is billed like a page view. A change of the toggle reaches a visitor on their next full
page load.

Events are sent only from a listed page, with a name, property keys and values from `ANALYTICS_EVENTS` (checked at run
time, at most two properties). `<name>` below is a web-address name from published content.

| Event | Properties | Fired when | Emitted by |
| --- | --- | --- | --- |
| `registration_started` | `lang` | the first field of "Register for Information" is changed, once per visit to the form | `RegisterInfoForm` |
| `registration_submitted` | `lang` | the form is accepted | `RegisterInfoForm` |
| `rsvp_opened` | `event` = `<name>` | the RSVP button on an event page is pressed | `RsvpModal` |
| `rsvp_submitted` | `event`, `type` = `rsvp` / `request` / `link_sent` | in that window: confirmed; asked to attend; or the "email me my link" form is accepted | `RsvpModal` |
| `contact_submitted` | `lang` | the contact form is accepted | `ContactForm` |
| `language_switched` | `from`, `to` | the EN/ES switch on a listed page | `LanguageSwitcher` |
| `announcement_clicked` | `key` = `event:<name>` or `conference:<name>` | an announcement's link is followed. Announcements that point at a page or an outside address are not counted | `AnnouncementCard` |
| `conference_register_clicked` | `conference` = `<name>` | "Register on their website" on a conference card | `ConferenceListBlock` |
| `flyer_downloaded` | `event`, `lang` (the flyer's language) | a flyer **download** button. "Full size" and "View" are not counted | `FlyerPreview` |
| `phone_tapped` | none | a `tel:` link to one of HOEP's own numbers (code or Site settings). Other organizations' numbers are never counted | `SiteAnalytics` |

There is no donation event: there is no way to donate yet.

Reading the numbers:

- `link_sent` counts accepted requests for a link. The site gives the same answer whether or not the address belongs
  to a household, so it does not mean an email went out.
- An event with a `<name>` that breaks the web-address rule (an event created before the rule, or a conference name
  over 80 characters) is not counted. An event page's events are sent only from that event's own page.
- Invitation links (`/rsvp/<token>`) send nothing; the database already records those answers.
- A click that opens a new tab with the middle button is not counted.

No other properties: no names, emails, party sizes, diagnoses, attendance type, contact reason, ids or anything typed
into a form. A new event needs an entry in `ANALYTICS_EVENTS` and its cases in `scripts/check-analytics.ts`.

## How the rules are applied

- `<SiteAnalytics />` is mounted in the public layout only. That layout also serves the family page and the personal
  links, so the page list is what keeps them out. The admin layout does not load the script.
- `beforeSend` (`sanitizeAnalyticsEvent`) runs on every page view and event: page list first, then, for events, the
  switches and the name and data when Vercel's script passes them.
- `trackEvent` applies both switches, the page list and the event list before calling Vercel; `beforeSend` drops
  events while either switch is off.
- Only `src/lib/analytics.ts` and `SiteAnalytics.tsx` may import `@vercel/analytics`. The server `track()`
  (`@vercel/analytics/server`) is banned: it forwards the visitor's cookie and IP headers and skips `beforeSend`.

## Corrected: personal links were reported (fixed in `fix/analytics-token-urls`)

Earlier versions of this document said tokens were removed. That was true only for `/rsvp` and `/unsubscribe`.
`/confirm/<token>`, `/portal/confirm-email/<token>` and `/portal` were reported with their real address.

After the fix is deployed:

1. In Vercel → Analytics → Pages, look for addresses starting `/confirm/` or `/portal/` to see whether any were
   recorded. Ask Vercel support whether recorded addresses can be removed.
2. Optionally stop the links issued before the deploy from working. Run it against production with the production
   `DATABASE_URL` in your shell for that command only; without `--expire` it only lists (ids and dates):

   ```
   npm run links:expire-old -- --before <time the fix went live, e.g. 2026-12-01T18:00:00-07:00>
   npm run links:expire-old -- --before <same time> --expire
   ```

   An expired confirmation link leaves the pending adult's details and their 30-day deletion date as they were. Send a
   new link from the household's admin page before that date.

## How to check it

- `npm run check:analytics`: the page list, every public page classified, query strings, token addresses, every event
  with good and bad values, both switches, `trackEvent` with a stand-in for the browser, where each event may be
  emitted, and the import ban.
- **Not verified in a browser for this change.** After deploying, open the Network tab on `/events?lang=es&q=x` and
  confirm the request to `/_vercel/insights/view` carries the address with no query, and that opening a `/rsvp/…`,
  `/confirm/…` or `/portal` page sends no such request.

## Turning analytics on or off

Vercel → your project → **Analytics** → Enable, then redeploy. The script is served from `/_vercel/insights/…` on your
own domain. To switch it off: remove `<SiteAnalytics />` from `src/app/(public)/layout.tsx`, or disable Web Analytics
in the dashboard.
