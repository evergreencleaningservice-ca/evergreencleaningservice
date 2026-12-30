# evergreencleaningservice

An [Astro](https://astro.build) 7 port of **www.evergreencleaningservice.ca**, which ran on
WordPress with the OnePress theme. The site is a fully static marketing site: pages, service
pages and a news/blog archive. There is no CMS and no server runtime — `astro build` emits
plain HTML into `dist/`.

**Growth programme (Oct 2026):** see [`docs/growth/`](docs/growth/README.md) for the competitor matrix, page inventory, performance, tracking spec, PPC blueprint, client intake, and deploy/rollback.

## Running it

```bash
npm install     # once
npm run dev     # dev server at http://localhost:4321
npm run build   # static build into dist/
npm run preview # serve the built output
npm run check   # astro check (types + content schema) — prompts to install
                # @astrojs/check + typescript on first run; they are not dependencies
npm run b2:sync # upload public/images to the Backblaze bucket
npm run preflight # refuses a production build that would ship a test captcha key
npm test        # the whole suite (see TESTING.md)
npm run verify:indexing -- staging      # check a DEPLOYED origin's indexability
npm run verify:indexing -- production   # the same, against the live site
npm run seo:baseline   # record what search engines read from every live page
npm run seo:drift      # compare the live site with that record; exit 1 on a CRITICAL
npm run cwv:field                       # field LCP / INP / CLS, last 28 days
npm run cwv:field -- --days 6 --json > before.json   # keep a baseline before a deploy
```

`seo:baseline` and `seo:drift` are the SEO drift monitor (audit ACTION-PLAN
item 32, `scripts/seo-drift.mjs`). The baseline reads every URL in the live
sitemaps plus four pages that must stay noindex (`/thank-you/`, `/search/`,
`/lp/commercial-cleaning/`, `/tag/cleaning/`) and records status, redirect,
title, description, robots meta, `X-Robots-Tag`, canonical, H1s, H2 count,
JSON-LD types, og:image, and the word count and a hash of `<main>`, into
`evergreencleaningservice.ca-audit/baseline/seo-baseline.json`. The first one
was captured from production on 2026-11-06, after the Phase 1–3 deploys.
`seo:drift` re-reads the site and sorts every difference into **CRITICAL** (a
200 that no longer is, noindex on an indexable page, a canonical pointing
elsewhere, a page gone from the sitemap, a must-stay-noindex page that became
indexable), **WARNING** (title, description or H1 changed, schema types
removed, `<main>` text down more than 30%) and **INFO** (text changed, new
URLs). It exits 1 on any CRITICAL, and 3 if part of the site could not be read
(a challenge, a rate limit, a network error), so an incomplete run is never
reported as a clean one. Both are read-only GETs, one every 300 ms; `--origin`
points them at another host. `npm run seo:drift -- --origin
https://stage.evergreencleaningservice.ca` compares staging with the production
baseline, page by page: staging's blanket `X-Robots-Tag: noindex` (set by
hostname in `public/_headers`) is reported once as expected for that host and
left out of the per-page noindex rules, so a staging build that matches
production comes back clean. Run `seo:drift` after each deploy; when a change
it reports was intended, re-run `seo:baseline` and commit the JSON with the
change.

`verify:indexing` is the go-live check that cannot be a unit test: it reads
what an origin actually serves. Run it against **production immediately after
the DNS cutover** — the one mistake that would cost most is production
answering with a `noindex`, and it is invisible from the page.

`cwv:field` (added 6 Nov 2026, audit ACTION-PLAN item 26) reports **field**
Core Web Vitals: real visits, read from the Cloudflare Web Analytics beacon the
zone injects at the edge, through the read-only GraphQL Analytics API. It needs
`CF_API_TOKEN` with Account Analytics read. It prints the p75 LCP, INP and CLS
sitewide and by device, with sample counts and the share in Google's "good"
band, and the ten busiest paths; `--json` for machines, `--since`/`--until`
for a fixed window, `--include-bots` to keep beacons Cloudflare flags as bots.
It exits non-zero only when the API or the token fails, never because the
vitals are poor. Beacons older than about seven days come back from Cloudflare
as a 1-in-10 sample, so the newest week is the precise part of any window;
the report says how much of it was sampled. That decides how to judge a
deploy: measure each side as its own window of six days or less while it is
still unsampled, saving the "before" side with `--json` at deploy time (it
decays to a 1-in-10 sample within a week), then compare the two sets of 95%
intervals. A `--compare-at` split over an older window cannot do that, and
says so. Results so far, and the saved Phase 1 baseline, are in
[`docs/growth/performance.md`](docs/growth/performance.md#8-field-data-real-visitors).

Staging and production are **one build on one Worker**. The staging noindex is
a rule in `public/_headers` that names `stage.evergreencleaningservice.ca` (and
`*.workers.dev`) by hostname, so it ships in every build and never matches
`www.` or the apex. There is no separate "preview build" noindex step any more,
and nothing to remove at go-live.

Both deploy scripts run `npm run deploy:guard` first, which refuses unless the
checkout is a clean `main` matching `origin/main`. Merge first, then deploy.

`npm run deploy` ends with `npm run indexnow` (not `deploy:preview`): it sends
the sitemap URLs whose `<lastmod>` is in the last 3 days to IndexNow (Bing,
Yandex and the others that share submissions), verified by the key file
`public/<key>.txt` (key in `src/data/indexnow.ts`). It never fails a deploy;
`npm run indexnow -- --dry-run [--days N | --all]` shows what it would send.

Going live needs **both** halves of the captcha pair, in two different places:

The site runs on a **reCAPTCHA v2** checkbox key issued for it on 2026-09-30 (`captcha.provider` in
`src/data/site.ts`), registered to evergreencleaningservice.ca, which covers
www., the apex and stage.:

```bash
export PUBLIC_RECAPTCHA_SITE_KEY=6LcyzNctAAAAACGzkXLGxWE2M4LC7jJiCfcTzZE7  # build-time, baked into the HTML
npx wrangler secret put RECAPTCHA_SECRET           # the matching secret, from Google's reCAPTCHA admin
npm run deploy
```

Switching to Turnstile is `provider: 'turnstile'` plus
`PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET` the same way.

Setting one without the other breaks every form silently — a test site key with
a real secret makes `siteverify` reject genuine submissions with a 403.

### Where the captcha is enforced, and what each layer can see

Three layers, because no single one can see everything. The runtime is the
strongest and the other two exist so a mistake is caught earlier and louder.

| Layer | Can see | Enforces | Cannot |
| --- | --- | --- | --- |
| `astro build` — `scripts/preflight.mjs` | `PUBLIC_TURNSTILE_SITE_KEY` | refuses a production build with the variable missing or set to a published test key | see the secret; it does not exist at build time |
| `astro build` — `scripts/captcha-check.mjs` | every emitted `.html` | refuses a production build with any published key in the **output**, whatever put it there | anything the build did not emit |
| `wrangler deploy` — `scripts/secret-check.mjs` | secret **names** | refuses a production deploy with `DATABASE_URL` or `TURNSTILE_SECRET` unset; refuses rather than passing if it cannot read the list at all | secret **values** — so it cannot tell a real secret from a published one |
| the Worker, at runtime | the secret's value, and `siteverify`'s answer | 503 for a published test secret on a production host; 403 for a token solved on a hostname that is not ours | — |

Both build gates are skipped by `npm run build:preview`: staging is *meant* to
run on test keys.

### Accepted captcha hostnames

`siteverify` returns the hostname the challenge was solved on. A token solved
on a copy of this page, on a host someone else controls, carrying the same
public site key, verifies here perfectly well — so the hostname is checked
against a per-environment allowlist. A mismatch is a 403: no lead is stored, no
email is sent, and the browser never pushes a conversion event, because it only
pushes on a 2xx.

| Environment | Accepted |
| --- | --- |
| **Production** | `www.evergreencleaningservice.ca`, `evergreencleaningservice.ca` — and nothing else. Not staging, not `example.com`. |
| **Staging** | `stage.evergreencleaningservice.ca`, plus `example.com` *only while a published test secret is in use*, because that is what Cloudflare's dummy `siteverify` reports. |
| **`wrangler dev` / `*.workers.dev`** | the request's own hostname. |

An **absent** hostname is treated as a mismatch, not waved through. If genuine
submissions ever start failing with 403, the Worker log line to look for is
`captcha solved on an unexpected hostname`.

Node 20+ is required (Astro 7). There is no `.env`; everything that needs a
credential reads it from the environment or from a Worker secret:

| Where | What | For |
| --- | --- | --- |
| Worker secret | `DATABASE_URL` | Neon Postgres, `/api/submit-lead` |
| Worker secret | `RESEND_API_KEY` | the lead notification email |
| Worker secret | `TURNSTILE_SECRET` | verifying form submissions (the default provider); without it `/api/submit-lead` answers 503 |
| Worker secret | `RECAPTCHA_SECRET` | the same, if `captcha.provider` is switched to `recaptcha` |
| Build env | `PUBLIC_TURNSTILE_SITE_KEY` | the real Turnstile key; defaults to Cloudflare's test key (HANDOFF §7.1) |
| Build env | `PUBLIC_RECAPTCHA_SITE_KEY` | the client's reCAPTCHA key, used only when that provider is selected |
| Environment | `B2_KEY_ID`, `B2_APP_KEY` | `npm run b2:sync` |
| Environment | `CF_API_TOKEN` | the post-deploy edge purge |

`npm run dev` needs none of them, and cannot exercise the form: `astro dev` has
no Worker, so `/api/submit-lead` 404s there. Test submissions against a
deployed preview.

## Attribution, and one decision that is not a developer's to make

`src/lib/attribution.ts` remembers how a visitor arrived, so a lead submitted
from `/contact-us/` on the fourth page of a visit still carries the click id
from the ad that paid for the first. It keeps a **first touch** (never
overwritten) and a **latest touch** (updated only by a later campaign arrival —
never by direct or internal navigation).

**What is implemented and live: within-session attribution only.** The record
lives in `sessionStorage`, so it survives internal navigation within the
current browser tab and ends when that tab closes. A visitor who arrives on an
ad and submits from the fourth page is attributed correctly. A visitor who
comes back tomorrow, or in a new tab, is not.

**What is implemented and disabled: persistent cross-visit attribution.** The
90-day store is written and tested; `MODE = 'persistent'` switches it to
`localStorage` with a 90-day TTL. It is off.

**This does not yet deliver 90-day cross-visit attribution.** Session scope is
a privacy-conservative interim implementation, not the same feature.

**What is unresolved, and is not a developer's call:**

1. a consent mechanism — the site has none of any kind today;
2. Google Consent Mode v2 signals to GTM — not configured;
3. `/privacy/`, which is still the inherited WordPress boilerplate describing
   login and comment cookies this static site does not set. It does not
   describe a 90-day store, and it already fails to describe GTM, Google Ads,
   GA4 and Microsoft UET, all of which are live;
4. client approval.

Keeping advertising click identifiers on a visitor's device for three months
for marketing measurement is the kind of processing Canadian privacy law
(PIPEDA) and the site's own policy are likely to have something to say about.
**Nothing here is legal advice**, and no lawyer has looked at it. The
persistent implementation stays disabled until the site's consent and privacy
requirements have been confirmed by someone qualified to confirm them.

## Project layout

```
astro.config.mjs        site URL, trailingSlash: 'always', legacy redirects, sitemap
public/
  images/               all site imagery, original WordPress basenames. Source of
                        truth and what `astro dev` serves — but NOT deployed: the
                        build repoints every reference at the Backblaze bucket
                        (HANDOFF.md §3.1) and drops these from dist/.
  robots.txt            allow-all + sitemap pointer
src/
  pages/                routes (see below)
  layouts/              BaseLayout (head/meta), PageLayout, PostLayout
  components/           Header, Footer, ServiceCard, PostCard, home/* sections
  content/
    blog/               news posts        -> /<slug>/
    pages/              standalone pages  -> /<slug>/
    services/           service pages     -> /services/<slug>/
  content.config.ts     collection schemas
  data/site.ts          name, phone, email, social links, service areas, nav tree
  styles/global.css     design tokens + shared utility classes
```

### Routing

| Route | Source |
| --- | --- |
| `/` | `src/pages/index.astro` + `src/components/home/*` |
| `/<slug>/` | blog posts, via `src/pages/[slug].astro` |
| `/blog/`, `/blog/page/N/` | paginated news list |
| `/category/blog/`, `/category/blog/page/N/` | the same list at the original category URL (this is what the nav links to) |
| `/services/` and `/services/<slug>/` | the `services` collection |
| `/about-us/`, `/privacy/`, `/green-clean-products/`, `/cleaning-demo-gallery/`, `/contact-us/`, `/request-a-quote/`, `/testimonials/` | one `.astro` file each, pulling a `pages` collection entry |
| `/industries/`, `/industries/<slug>/` | hub + the `industries` collection, through `src/components/OfferPage.astro` |
| `/our-process/` | `src/pages/our-process.astro` |
| `/lp/<slug>/` | data-driven paid pages, `src/data/landing-pages.ts` (noindex) |
| `/projects/<slug>/` | the `projects` collection — **only** entries passing the publish gate in `src/lib/projects.ts`; none yet |
| `/404.html` | `src/pages/404.astro` (noindex) |
| `/rss.xml`, `/sitemap-index.xml` | generated at build time |

`astro.config.mjs` also keeps redirects for old WordPress addresses that no longer have a page:
the 2019-era service URLs (`/office-cleaning/` etc.) go to their current `/services/...`
equivalents, and the tag and author archives (`/tag/<slug>/`, including their `/page/N/`
variants, and `/author/webmaster/`) go to `/category/blog/`, since this port has no tag or
author taxonomy. A static build emits each of these as a small meta-refresh page; they are
kept out of the sitemap.

## How content is organised

Page and post copy lives as Markdown in `src/content/`, loaded through Astro content
collections (`glob` loader, schemas in `src/content.config.ts`). The filename is the public
slug. Front matter is `title`, optional `description`, optional `image`, plus `pubDate` for
blog posts. To edit copy, edit the Markdown; to change a layout, edit the `.astro` file.

Shared facts — phone number, email, social profiles, service areas, the navigation tree —
come from `src/data/site.ts` so they exist in exactly one place.

## Conventions

- **Trailing slashes.** `trailingSlash: 'always'` and `build.format: 'directory'`, so every
  internal href must end in `/` (except `/`, `tel:`, `mailto:` and external links).
- **Images** are local under `public/images/` and referenced as `/images/<original-wordpress-basename>`.
  Set `width`/`height` (or an aspect ratio) and `loading="lazy"` below the fold.
- **Styling** is plain CSS: tokens and utilities (`.container`, `.section-padding`, `.grid-*`,
  `.btn-*`, `.page-header`, `.entry-content`, …) in `src/styles/global.css`, anything
  component-specific in a scoped `<style>` block. No CSS framework, no runtime dependencies.
- **Accessibility:** one `<h1>` per page, real landmarks, visible focus styles, no text baked
  into images. Layouts are expected to work from 320px up with no horizontal scroll.

## Known gaps

This port is not a complete reproduction of the live site. Outstanding items:

1. **The original copy came from an Internet Archive snapshot of the old WordPress site.** This
   is history, not the state of the live site: www.evergreencleaningservice.ca now runs from this
   repository and is open to search and AI crawlers (checked 30 December 2026). The old WordPress
   host blocked automated access at its firewall during the port, so its pages were recovered
   from the Wayback Machine. The captures are not all from the same date:
   the homepage, `/about-us/`, `/contact-us/` and the news archive come from **8 April 2025**;
   most blog posts from 2024 captures; the current `/services/…` pages from **2024** captures
   (except `/services/office-cleaning/`, captured **October 2025**); and the older service
   URLs (`/office-cleaning/`, `/commercial-cleaning/`, `/industrial-cleaning/`,
   `/emergency-service/`) only exist as **October 2019** captures. Anything the client
   changed on the old site after its page's capture date was not carried over by the port.

2. **Two forms still go nowhere, and the captcha keys are published test keys.** The quote and
   contact forms post to `/api/submit-lead` behind invisible Cloudflare Turnstile, but the
   comment form and the `/reviews/` testimonial form are still `action="#"` — neither is a
   lead, and both need a destination decided. Separately, no production captcha keys have been
   supplied, so the site runs on Cloudflare's published test pair, which passes every token.
   See HANDOFF §7.1 for what go-live needs.

3. **`/services/building-maintenance/` has almost no content.** That page was never archived.
   `src/content/services/building-maintenance.md` currently holds only the one-paragraph
   summary the homepage showed for it — including the excerpt's trailing ellipsis. The real
   body copy has to come from the client.

4. **Images the live site shows are missing here, or are only available small.** The pages
   referenced 177 image files; the archive fetch returned 104 and failed on 73. Nothing is
   broken — every `/images/…` reference in `src/` resolves to a file in `public/images/` (88
   files) — but it only resolves because the references were adjusted:

   - **7 assets survived only as a 300 × 150 thumbnail** (`AI-in-cleaning1`,
     `cleaning-a-counter`, `cleaning-products-2`, `hand-sanitizing-woman`, `microfibre-cloths`,
     `office-plants`, `were-moving`), and the 16 references to them now point at that
     thumbnail. Eight blog posts use one as their featured image, which `PostLayout` renders
     at 1200 × 600, so it looks soft. (`floodedoffice_1` was also remapped, but to the
     full-size original, so it loses nothing.)
   - **41 files could not be recovered at all**, and their references were removed. Those
     pages simply show no image where the live site shows one.

   Both sets need the originals from the client. Check that nothing is broken (no output =
   every reference resolves):

   ```bash
   comm -23 \
     <(grep -rhoE '/images/[A-Za-z0-9._@%-]+' src/ | sed 's|/images/||' | sort -u) \
     <(ls public/images | sort -u)
   ```

   <details>
   <summary>The 41 files the archive could not supply</summary>

   `ECOLOGO-150x150.jpg`, `ProSeriesGreen-Logo-150x150.png`,
   `Toronto-GTA-Commercial-Cleaning-Territory.png`, `air-quality-1.jpg`,
   `armstrong-logo-300x89.jpg`, `classroom.jpg`, `clean-office-air.jpg`,
   `covid-19-elbow-bump.jpg`, `covid19-office.jpg`, `dental-office-1.jpg`,
   `dental-office-break-room.jpg`, `dental-office-reception.jpg`,
   `disinfection-cleaning-tech-e1616794679911.jpg`, `dust-on-a-desk.jpg`, `duster.jpg`,
   `flooded-office-in-Toronto.jpg`, `green_clean_products_LARGE-1.jpg`,
   `hand-sanitizer-in-a-store.jpg`, `hand-sanitizer.jpg`, `handwashing.jpg`,
   `iStock-532149911-scaled.jpg`, `industial-cleaning-demo-Toronto-1.jpg`,
   `janitorial-cart.jpg`, `lobby_1-e1597778322357-1024x546.jpg`,
   `medical-office-reception-area.jpg`, `moving-the-office.jpg`, `moving-the-office-2.jpg`,
   `moving-the-office-3.jpg`, `office-building-exterior.jpg`, `office-cleaners.jpg`,
   `office-layout.jpg`, `office-layout-2.jpg`, `office-layout-3.jpg`, `office-plant-3.jpg`,
   `office-plants-2.jpg`, `post-covid-19-office.jpg`, `safety-at-work.jpg`,
   `school-cafeteria.jpg`, `slips-1024x958.jpg`, `stinky-air-in-the-office.jpg`,
   `woman-wiping-down-her-desk.jpg`

   </details>

5. **Not verified against the live site.** Because the origin is unreachable from the build
   environment, nothing here has been diffed against the production pages — page inventory,
   analytics/tag setup and any third-party embeds the client added recently may be missing.
