# SEO and analytics audit

Audit date: 2026-11-27, against `main` at `add4d4a`. The audit changed no code. It used the code, read-only requests to
the live site, and Vercel's and Google's documentation ([sources](#sources)).

## Decisions (2026-11-27)

| Topic | Decision |
| --- | --- |
| Which pages analytics may see | A **page allow-list**. `/contact` and `/register-info` are tracked. Everything else (family page, personal links, sign-in result pages, admin, API) is not |
| RSVP events | Send `type` (`rsvp` / `request` / `link_sent`) instead of attendance type. Send the event's web-address name **once slugs are validated** |
| Custom events | Added after the fix branches merge, behind `NEXT_PUBLIC_ANALYTICS_CUSTOM_EVENTS`, which is set only after policy v3 (with the new paragraph) is approved |
| Spanish URLs (`/es/...`) | After the Next.js 16 upgrade |
| Google Business Profile | Not for now |
| Google Ad Grants | Not for now |
| `www` redirect | Changed by hand in Vercel's domain settings |

## Branches that follow from it

| Branch | Covers |
| --- | --- |
| `fix/analytics-token-urls` | Token addresses and the family page out of analytics, allow-lists, `check:analytics`, a script to expire old links, corrected docs, this file |
| `fix/event-slug-validation` | Server-side rule for event web-address names, with a hint to keep names and conditions out |
| `fix/seo-quick-wins` | Quick wins 1 to 11 below, except the `www` redirect (item 6) |
| `chore/policy-analytics-events` | The policy paragraph about counting actions, English and Spanish |

## Most urgent findings

1. **Personal-link addresses reached Vercel Web Analytics.** `sanitizeAnalyticsEvent` redacted `/rsvp` and
   `/unsubscribe` but passed `/confirm/<token>` and `/portal/confirm-email/<token>` through intact, and reported
   `/portal`. The analytics script was being served in production. A confirmation link opens a page with a household
   member's name and email.
2. **Every event page declared itself to be `/events`** (same title, description, canonical and `og:url`; confirmed on
   both live events). The `/events` layout's metadata was inherited and the event and recap pages set none.
3. **Spanish is invisible to search.** Both languages share one address, chosen by cookie. Google's crawler sends no
   `Accept-Language` header and the live site serves English without a cookie.

---

## Part 1: analytics events

### How it worked at audit time

- `<Analytics/>` is mounted only in the public layout (`src/app/(public)/layout.tsx`) through
  `src/components/analytics/SiteAnalytics.tsx`. That layout includes the family page and the personal links.
- `beforeSend` dropped `/admin` and `/api`, redacted RSVP tokens and stripped query strings except `lang`.
- Custom events need `NEXT_PUBLIC_ANALYTICS_CUSTOM_EVENTS=true`. They were **off in production** (the live bundle still
  read the variable at run time, so it was not set at build).
- Calls: `register_info_submitted` (registration form); `rsvp_submitted` on the invitation page and in the event page's
  RSVP window (the latter labelled `invite` and also counting requests); `language_switched`.
- There was no automated analytics check, and `ANALYTICS.md` and the data inventory said tokens were removed.

### Planned events (with the decisions applied)

Client-side `track()` only. The server `track()` forwards the visitor's cookie header and IP to the analytics
endpoint, skips `beforeSend`, and takes the address from the request or referrer.

| Event | Properties (max 2) | Fires | Notes |
| --- | --- | --- | --- |
| `registration_started` | `lang` | first field interaction, once | |
| `registration_submitted` | `lang` | success | replaces `register_info_submitted`; never send mode or diagnosis |
| `rsvp_opened` | `event` | RSVP button | the slug must be passed to the window |
| `rsvp_submitted` | `event`, `type` = `rsvp` / `request` / `link_sent` | success in the window | invitation links are not counted (the database has those answers) |
| `contact_submitted` | `lang` | success | never send `reason` (it includes "Family / Patient Support") |
| `language_switched` | `from`, `to` | public switcher | |
| `announcement_clicked` | `key` | card link | raw keys are opaque Sanity ids; a derived `event:<slug>` or `conference:<slug>` reads better |
| `conference_register_clicked` | `conference` | register button | the slug must be added to the card's data |
| `flyer_downloaded` | `event`, `lang` (the flyer's) | the download button | decide whether "Full size" counts |
| `phone_tapped` | none, or `place` | HOEP's own `tel:` links | never provider numbers on Resources |
| `donate_clicked` | | **nowhere** | there is no donate button |

Rules for that change:

- Values only from fixed lists. Slugs only from server-supplied published content that matches
  `^[a-z0-9-]{1,80}$`.
- `scripts/check-announcements.ts` forbids `trackEvent` in the announcement card; narrow it to dismissals (the policy
  says a dismissal is not sent).
- Pro plan: 2 properties, 255 characters per name or value, no included events, $0.03 per 1,000 page views and events.
  The Plus add-on is not needed.

### Privacy policy

"Page-view statistics that use no cookies and don't identify you" does not cover counting actions. Paragraph added by
`chore/policy-analytics-events`, for board or attorney review:

> **EN:** We also count a few actions on public pages, such as sending a form, downloading a flyer or tapping our phone
> number. These counts use no cookies, never include your name, contact details, health information or anything you
> type, and are not collected on your family page or on personal links.
>
> **ES:** También contamos algunas acciones en las páginas públicas, como enviar un formulario, descargar un volante o
> tocar nuestro número de teléfono. Estos conteos no usan cookies, nunca incluyen su nombre, datos de contacto,
> información de salud ni nada que usted escriba, y no se recogen en su página familiar ni en enlaces personales.

The last clause is true only once `fix/analytics-token-urls` is deployed. Version 3 of the policy was already showing
on the live `/privacy` page (effective November 1, 2026), so a change to `privacy.ts` is published by the next deploy.

---

## Part 2: SEO

### Quick wins

| # | Finding | Fix |
| --- | --- | --- |
| 1 | Event and recap pages had no metadata of their own | Per-event title, description, self canonical, flyer or default share image |
| 2 | `/register-info` canonical was the home page; gallery and legal pages shared the home page's `og:url`; `/unsubscribe` was indexable | Per-page metadata; noindex unsubscribe |
| 3 | `robots.txt` blocked `/api/*`, so crawlers could not load board photos and sponsor logos (`/api/sanity-image`) or the home page's upcoming events (`/api/events`) | Allow those two |
| 4 | Sitemap built at deploy (new events missing), dropped `completed` events and recaps, `lastmod` was build time | Render on request; include recaps; real dates |
| 5 | Event markup injected board-typed text without escaping `<` | One escaped JSON-LD helper |
| 6 | `www` redirects with a temporary 307; the old apex takes a 307 then a 308 | Vercel domain settings (by hand). Old-host `/brand/*` and QR images must keep working for sent emails |
| 7 | `@type: "NonProfit"` is not a schema.org type | `NGO`, `nonprofitStatus`, EIN, top-level phone and email |
| 8 | `?lang=es` did nothing on home, about, resources, scholarships, get-involved, gallery | Add to the middleware matcher (helps shared links, not indexing) |
| 9 | Event covers loaded full-size photos although thumbnails exist | Use the thumbnail |
| 10 | Home title was only the organization name; the H1 mentioned neither hemophilia nor El Paso | "Hemophilia & Bleeding Disorder Support in El Paso \| HOEP" |
| 11 | The Get Involved share description said "donate"; there is no way to donate | Remove it |

AI crawlers: all are allowed by `robots.txt`, so nothing is needed to be found; blocking training-only bots is a board
choice. `llms.txt` (404) is optional; Google says it does not use it.

### Medium (not started)

**Event structured data** (`src/components/seo/EventSchema.tsx`)

- End time hard-coded to start + 2 hours although `endDate` exists.
- Every venue declared "El Paso, TX" with no street address (needs structured venue fields; additive migration).
- Every event "free, in stock", including past, full, closed and invitation-only ones.
- Cancelled events are public and marked "Scheduled".
- The image is always the generic one.
- Google excludes events that require membership or invitation. Mark up only upcoming events the public can ask to
  attend, and expect that approval-gated events may not get rich results. Spanish event results are not offered for US
  Spanish.
- Add `BreadcrumbList` on event, recap and legal pages.

**What search engines and AI tools see**

- The home page HTML reads "0+ Families Served, 0 Years of Service": the counters start at zero.
- Home upcoming events load only in the browser, so the HTML has no event links.
- Past events are collapsed on `/events` with no link in the HTML; past pages without photos show empty placeholders.

**Core Web Vitals risks** (from code and single requests; no Lighthouse or field data)

- The home hero text ships at `opacity:0` and waits for JavaScript.
- Every page renders per request (about 0.25 to 0.95 s to first byte).
- Home loads about 318 KB compressed JavaScript and 171 KB of fonts (trim Poppins weights; subset the OTF wordmark
  font as WOFF2).
- Late-loading events and images without dimensions risk layout shift.
- The flyer preview loads the full file (352 KB for the one measured). Sanity images cache correctly.

**Accessibility and image SEO:** alt coverage is good. Flyer alt falls back to "Volante en Español", so the board
should write descriptions and keep key details in page text. Missing pages return a real 404.

### Local search

**Name, address and phone are inconsistent**

| Source | Phone | Address |
| --- | --- | --- |
| Website and structured data | (915) 539-7353 | "El Paso, TX" only |
| Navigate Life Texas | 915-621-8289 | a street address, 79938 |
| GuideStar, Charity Navigator | none shown | PO box, 79904 |
| Search snippets only, unconfirmed | 915-621-8291; a MapQuest listing in Clint marked closed | |

Facebook could not be read. The site links the group, but search also shows two HOEP pages; confirm who controls them.

**Phone number change.** There are two sources: the footer, structured data, emails and legal pages use `SITE_PHONE`
(`src/lib/site.ts`); the contact page, board cards and error pages use Sanity. `CUTOVER.md` says the Sanity value wins,
which is not true for the first group, so change both the same day. Add to its outside-the-site list: Navigate Life
Texas, GuideStar, Charity Navigator, MapQuest, GreatNonprofits and any national member listings.

**Google Business Profile (decided: not for now).** It needs a staffed location people can visit, or travel to the
people served; PO boxes do not count. Periodic events at rented venues look like a weak basis (an inference). Never use
an officer's home or personal number. A service-area profile must hide the address.

### Content gaps

Informed guesses, not search-volume data; check against Search Console.

| Families may search (EN / ES) | Page |
| --- | --- |
| hemophilia support El Paso / apoyo para hemofilia en El Paso | home, plus a "Get support" page |
| hemophilia doctor El Paso / tratamiento de hemofilia en El Paso | local care guide |
| my child has hemophilia / mi hijo tiene hemofilia | newly diagnosed guide |
| von Willebrand, heavy periods / sangrado menstrual abundante | von Willebrand and women |
| help paying for factor Texas / ayuda para pagar tratamiento | financial help, including the Texas Hemophilia Assistance Program |
| school plan, camp, scholarships / escuela, campamento, becas | school guide; existing pages |

- A [HemAware article](https://hemaware.org/community-pulse/close-look-what-goes-hemophilia-treatment-center)
  (undated) says a Houston treatment center holds an El Paso satellite clinic twice a year. Verify, then publish.
  Verify the "comprehensive bleeding disorder treatment" provider wording on Resources.
- FAQ candidates: Who can join? Is it free? Do I need a diagnosis? Do you speak Spanish? What is shared about my
  family? How do I RSVP? Where do I get treatment? Google stopped showing FAQ rich results in May 2026, so write
  visible questions and answers for readers and AI answers, not for markup.
- Medical pages need a named reviewer, sources and a "last reviewed" date.

### Larger projects

1. **Separate Spanish addresses** (`/es/...`, English at the root), after Next.js 16: self canonicals, reciprocal `en`,
   `es` and `x-default` hreflang, real links in the language switcher, both in the sitemap. Settle the mixed tú/usted
   wording first (`ES_REVIEW.md`). The `en-US` / `es-MX` tags at audit time pointed at one address and did nothing.
2. The content pages above, in both languages.
3. Server-rendered, cacheable public pages (pairs with item 1: the language cookie forces per-request rendering).
4. Listing cleanup and Search Console (whether it is set up could not be told from here).

### Google Ad Grants (report only; decided: not for now)

- Needs conversion tracking with at least one meaningful conversion a month, conversion-based bidding, 5% monthly
  click-through rate (Smart campaigns exempt), HTTPS, an owned domain and substantial content; an address and tax id
  are recommended. Healthcare organizations are ineligible (a patient-support charity should differ; confirm).
- Google accepts its Ads tag or imported Google Analytics events; Vercel events do not count. No Google method was
  found that measures conversions with neither cookies nor a consent signal.
- The policy's "no cookies" and advertising statements would need revision, with a consent banner and a new policy
  version.
- If revisited: load nothing before consent; keep the tag off personal links, the family page and the diagnosis form;
  never enable enhanced conversions (it sends hashed emails); no remarketing audiences, which Google bars for health
  targeting.

## Not verified

Search Console, the Vercel dashboard (recorded analytics, domain settings), Facebook, Google's Rich Results Test,
Lighthouse or field performance data, the contents of Sanity Studio, and the production analytics script in a browser.

## Sources

- Vercel: [custom events](https://vercel.com/docs/analytics/custom-events),
  [limits and pricing](https://vercel.com/docs/analytics/limits-and-pricing)
- Google Search: [Event markup](https://developers.google.com/search/docs/appearance/structured-data/event),
  [multilingual sites](https://developers.google.com/search/docs/specialty/international/managing-multi-regional-sites),
  [locale-adaptive pages](https://developers.google.com/search/docs/specialty/international/locale-adaptive-pages),
  [AI optimization](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide),
  [sitemaps](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
- Ad Grants: [account policy](https://support.google.com/nonprofits/answer/117827),
  [website policy](https://support.google.com/nonprofits/answer/1657899),
  [conversion tracking](https://support.google.com/nonprofits/answer/9841491),
  [eligibility](https://support.google.com/nonprofits/answer/3215869),
  [health in personalized advertising](https://support.google.com/adspolicy/answer/16701855)
- [Business Profile guidelines](https://support.google.com/business/answer/3038177)
- [FAQ rich results change](https://www.quattr.com/blog/faq-schema-in-2026) (secondary source)
- Listings: [Navigate Life Texas](https://www.navigatelifetexas.org/en/services-groups-events/services/hemophilia-outreach-of-el-paso),
  [GuideStar](https://www.guidestar.org/profile/74-2689878),
  [Charity Navigator](https://www.charitynavigator.org/ein/742689878),
  [MapQuest](https://www.mapquest.com/us/texas/hemophilia-outreach-of-el-paso-354910499)
