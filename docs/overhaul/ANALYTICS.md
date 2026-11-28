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

Sent only when the build has `NEXT_PUBLIC_ANALYTICS_CUSTOM_EVENTS=true`, only from a page on the list, and only with a
name, property keys and values from `ANALYTICS_EVENTS` (checked at run time, at most two properties).

| Event | Property | Fired when |
| --- | --- | --- |
| `register_info_submitted` | none | the "Register for Information" form is accepted |
| `rsvp_submitted` | `source` = `invite` or `public` | the RSVP window on an event page accepts a signed-in person's answer (sent as `invite`, also when the result is a request to attend). Nothing sends `public` today |
| `language_switched` | `to` = `en` or `es` | a visitor uses the EN/ES switch on a listed page |

Invitation links (`/rsvp/<token>`) send nothing; the database already records those answers. The next change replaces
this table with the events planned in `SEO_ANALYTICS_AUDIT.md`.

No other properties: no names, emails, party sizes, diagnoses, event ids or anything typed into a form.

**Do not set the variable until privacy policy v3, with the paragraph about counting actions, is approved.**
Custom events need a Vercel Pro or Enterprise plan; each one is billed like a page view.

## How the rules are applied

- `<SiteAnalytics />` is mounted in the public layout only. That layout also serves the family page and the personal
  links, so the page list is what keeps them out. The admin layout does not load the script.
- `beforeSend` (`sanitizeAnalyticsEvent`) runs on every page view and event: page list first, then, for events, the
  name and data when Vercel's script passes them.
- `trackEvent` applies the flag, the page list and the event list before calling Vercel.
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

- `npm run check:analytics`: the page list, every public page classified, query strings, token addresses, the event
  list, `trackEvent` with a stand-in for the browser, and the import ban.
- **Not verified in a browser for this change.** After deploying, open the Network tab on `/events?lang=es&q=x` and
  confirm the request to `/_vercel/insights/view` carries the address with no query, and that opening a `/rsvp/…`,
  `/confirm/…` or `/portal` page sends no such request.

## Turning analytics on or off

Vercel → your project → **Analytics** → Enable, then redeploy. The script is served from `/_vercel/insights/…` on your
own domain. To switch it off: remove `<SiteAnalytics />` from `src/app/(public)/layout.tsx`, or disable Web Analytics
in the dashboard.
