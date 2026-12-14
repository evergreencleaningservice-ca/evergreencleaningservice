/**
 * The hostnames this site is served from, named once because three unrelated
 * pieces of behaviour key off them — the analytics allowlist, the Worker's
 * refusal to run on reCAPTCHA test keys in production, and the image-origin
 * rewrite. Deriving them from one list keeps a change in one place from
 * quietly altering the meaning of another.
 */
export const PRODUCTION_HOSTS = [
  'www.evergreencleaningservice.ca',
  'evergreencleaningservice.ca',
] as const;

/**
 * Staging. Served by the same Worker, from the same build, as production — the
 * only thing that tells the two apart is the hostname a request arrives on, so
 * `public/_headers` noindexes this host by name and nothing else. It was
 * `evergreencleaningservice.10xconnections.com` until that zone record was
 * removed; that name no longer resolves.
 */
export const PREVIEW_HOST = 'stage.evergreencleaningservice.ca';

export const site = {
  name: 'Evergreen Office Cleaning',
  /* The business renamed itself: 2023 captures title every page "… - Evergreen
     Cleaning Service", 2025 captures title them "… - Evergreen Office
     Cleaning". `name` is the current one and is what titles use; `legalName`
     is kept for the few places the old name is still the copy. */
  legalName: 'Evergreen Cleaning Service',
  url: 'https://www.evergreencleaningservice.ca',
  tagline: 'Leaders in Commercial Cleaning and Building Maintenance in Toronto and the GTA',
  description:
    'Looking for commercial cleaning, office cleaning or janitorial services in Toronto and the GTA? Visit us to learn more about our services.',
  phone: '(416) 803-4880',
  /* The original writes `tel://416-803-4880`. Section 1 of the overhaul
     specification mandates a single anchor format, `tel:+14168034880`, which is
     also the correct E.164 form — so this now diverges from the original
     deliberately. Defined once in `nap` and mirrored here for the few callers
     that still read `site`. */
  phoneHref: 'tel:+14168034880',
  logo: '/images/cropped-evergreen-cleaning-toronto-logo-banner.jpg',
  since: 1989,
  /* The client's new container, issued 30 Sep 2026, replacing GTM-5PRC4HBV
     (the SearchKings-era container the original carried). Every tag — Google
     Ads, GA4, Microsoft UET, conversion linker — is configured inside the
     container, not here. See src/components/GoogleTagManager.astro. */
  gtmId: 'GTM-5W69BTJQ',
  /* The client's Google Ads tag, added in the head of every public page on
     5 Dec 2026, alongside the container. See src/components/GoogleAdsTag.astro. */
  googleAdsId: 'AW-18472921801',
  /* Hostnames the GTM container may load on. Anything else — a local dev
     server, a *.workers.dev URL, a branch preview — loads nothing at all.
     This is the only guard; see src/components/GoogleTagManager.astro.

     The staging hostname is on the list on purpose. A tag that cannot be
     observed anywhere but production cannot be verified before go-live, which
     is how this site shipped 76 pages with a dead loader on them. The cost is
     that staging pageviews reach the live GA4 property and the live
     remarketing lists — and that submitting the staging form registers a real
     conversion in the client's Google Ads account. The loader pushes
     `site_environment: 'staging'` ahead of `gtm.start`, so the agency can
     block staging inside the container without touching this repo. */
  analyticsHosts: [...PRODUCTION_HOSTS, PREVIEW_HOST],
} as const;

/**
 * Spam protection on every form.
 *
 * TWO PROVIDERS, one switch. `provider` decides what renders and what the
 * Worker verifies, so swapping is a one-word change plus a secret — not a
 * rebuild. Both are supported because the client has an existing reCAPTCHA key
 * and has not yet said which they will supply for production.
 *
 * TURNSTILE is the default and the better fit here: it is invisible, so it puts
 * no friction on a paid click, and it needs no third-party consent banner.
 * Its widget writes the token into a hidden `cf-turnstile-response` input that
 * it inserts into the form itself, which is what the submit handlers read.
 *
 * THE KEYS BELOW ARE CLOUDFLARE'S PUBLISHED TEST PAIR, not the client's.
 * The API token in this environment has no Turnstile permission — creating a
 * widget returns "Authentication error" — so a real one could not be
 * provisioned here. Unlike Google's reCAPTCHA test pair, Cloudflare publishes a
 * failing secret as well as a passing one, so both the accept and the reject
 * path are provable on staging rather than only the happy one.
 *
 * TO GO LIVE, either:
 *
 *   Turnstile   create a widget at dash.cloudflare.com → Turnstile (or grant
 *               the API token Account → Turnstile → Edit and ask for it), set
 *               PUBLIC_TURNSTILE_SITE_KEY at build time and
 *               `wrangler secret put TURNSTILE_SECRET`
 *   reCAPTCHA   set `provider: 'recaptcha'`, build with
 *               PUBLIC_RECAPTCHA_SITE_KEY=6LcyzNct… and
 *               `wrangler secret put RECAPTCHA_SECRET`
 *
 * Shipping on either test pair by accident is not possible: src/worker.ts
 * refuses both test secrets on a PRODUCTION_HOSTS hostname and answers 503.
 */
export const captcha = {
  /* reCAPTCHA for go-live, decided 2026-09-28: no Turnstile widget has been
     issued for this site. The v2 key (below) is registered to
     evergreencleaningservice.ca — which covers www., the apex and stage. as
     subdomains. Build with
     PUBLIC_RECAPTCHA_SITE_KEY=<clientSiteKey>. Switching back to Turnstile is
     this one word plus its two keys. */
  provider: 'recaptcha' as 'turnstile' | 'recaptcha',

  turnstile: {
    /** Cloudflare's published invisible test key. Any domain, always passes. */
    testSiteKey: '1x00000000000000000000BB',
    /** Published, always passes. Named so the Worker can refuse it in prod. */
    testSecretKey: '1x0000000000000000000000000000000AA',
    /** Published, always fails — used to prove the reject path really rejects. */
    failSecretKey: '2x0000000000000000000000000000000AA',
    verifyUrl: 'https://challenges.cloudflare.com/turnstile/v0/siteverify',
  },

  recaptcha: {
    /* v2 "I'm not a robot" checkbox, issued new for this site on 2026-09-30.
       It replaces the key recovered from the original's WPForms markup
       (6Lcy1lwa…), whose secret was never recovered. Domain-locked to
       evergreencleaningservice.ca — measured: Google renders the widget for
       www. and stage., and answers "Invalid domain for site key" for
       example.com. The matching secret is the Worker secret RECAPTCHA_SECRET. */
    clientSiteKey: '6LcyzNctAAAAACGzkXLGxWE2M4LC7jJiCfcTzZE7',
    /** Google's published v2 test site key. Any domain, always passes. */
    testSiteKey: '6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI',
    /** Its matching secret. Published by Google, so not a credential. */
    testSecretKey: '6LeIxAcTAAAAAGG-vFI1TnRWxMZNFuojJ4WifJWe',
    verifyUrl: 'https://www.google.com/recaptcha/api/siteverify',
    /**
     * INVISIBLE reCAPTCHA v3, on the paid landing pages only (12 Dec 2026,
     * client: no checkbox on the paid forms).
     *
     * v3 is a different key TYPE from the v2 checkbox key above: a v2 key
     * cannot run v3 and vice versa, so it needs its own pair, registered in
     * the reCAPTCHA admin console as "Score based (v3)" for
     * evergreencleaningservice.ca. Until one exists the landing pages keep the
     * checkbox (SpamGuard falls back), so nothing breaks in the meantime.
     *
     *   build   PUBLIC_RECAPTCHA_V3_SITE_KEY=<v3 site key>
     *   Worker  wrangler secret put RECAPTCHA_V3_SECRET
     *
     * Google publishes no v3 test pair, so staging needs the real key with
     * stage.evergreencleaningservice.ca (a subdomain, covered) — and
     * localhost added in the console for local testing.
     */
    v3: {
      /** The `action` the page requests and the Worker insists on. */
      action: 'quote_request',
      /**
       * Lowest score accepted, 0.0 (bot) to 1.0 (person). 0.5 is Google's
       * documented starting point. A refused lead sees the email-and-phone
       * fallback in the form's error summary, so a false positive can still
       * reach the business.
       */
      minScore: 0.5,
    },
  },
} as const;

/** Kept so existing imports keep resolving; `captcha.recaptcha` is the source. */
export const recaptcha = captcha.recaptcha;

/**
 * Image delivery — Backblaze B2 behind Cloudflare, the house pattern (AD-9).
 *
 * Every photo on the site lives in the B2 bucket named below and is served from
 * `host`, not from the Worker. The wiring is three pieces and they only work
 * together, so all three are named here:
 *
 *   bucket      B2 `img-evergreencleaningservice`, allPublic, region
 *               us-east-005. Keys mirror the repo exactly — `public/images/a.jpg`
 *               is stored as `images/a.jpg` — so a path is the same string on
 *               both hosts and the only thing that changes is the origin.
 *   DNS         CNAME img.evergreencleaningservice.ca ->
 *               f005.backblazeb2.com, **proxied**. The orange cloud is not
 *               optional: B2 egress is free only through Cloudflare (Bandwidth
 *               Alliance), and grey-clouded it is billed at $0.01/GB.
 *   rewrite     a zone URL-rewrite rule prefixes `/file/img-evergreencleaningservice`
 *               onto the path, because B2's download endpoint addresses objects
 *               as /file/<bucket>/<key> and nothing else. Without the rule every
 *               request returns B2's own JSON 404.
 *
 * Source stays root-relative (`/images/a.jpg`) everywhere — components, markdown,
 * redirect targets — so `astro dev` serves the local files and nothing in the
 * content is pinned to a hostname. `scripts/images.mjs` swaps the origin in
 * `dist` after the build, and `scripts/b2-sync.mjs` puts the files in the bucket.
 */
export const images = {
  /* Moved from img-evergreencleaningservice.10xconnections.com on 2026-09-28,
     once the client's zone was on Cloudflare. The old host was deleted the
     same day, and image-hosts.json forbids it in builds. */
  host: 'https://img.evergreencleaningservice.ca',
  bucket: 'img-evergreencleaningservice',
  /* Hosts that may appear in front of `/images/` in built output — og:image and
     JSON-LD are absolute, so they carry the canonical origin and need swapping
     too. Anything not listed here is left alone rather than guessed at. */
  rewriteOrigins: [
    'https://www.evergreencleaningservice.ca',
    'https://evergreencleaningservice.ca',
    `https://${PREVIEW_HOST}`,
  ],
} as const;

/**
 * The canonical NAP, Section 1 of the overhaul specification. One definition,
 * used by the footer, the contact page, the location pages, the landing pages
 * and the JSON-LD graph, so the six cannot drift apart. Anything that needs a
 * name, address, phone or email reads it from here.
 *
 * TWO THINGS TO CONFIRM BEFORE GO-LIVE:
 *
 *  1. `info@evergreencleaningservice.ca` is what the spec mandates and it
 *     replaces evergreencleaning416@gmail.com everywhere. The domain has MX
 *     records (SiteGround), so it accepts mail — but that does not prove this
 *     local-part is a real mailbox. If it bounces, every contact route on the
 *     site is dead. Send a test message to it before the domain is cut over.
 *  2. The coordinates were the spec's 43.6503, -79.3892, about 53 m from
 *     the business's own Google Business Profile pin. Since 2026-10-29 (SEO
 *     audit H12) they are that pin, 43.65019, -79.38856, so the JSON-LD and
 *     the listing a local pack reads put the business in the same place.
 *     `mapUrl` is the same listing, by its Maps id.
 */
export const nap = {
  name: 'Evergreen Office Cleaning',
  /* No period after "W": the Google Business Profile writes the address
     without one, and the string should match it character for character. */
  streetAddress: '243 Queen St W',
  addressLocality: 'Toronto',
  addressRegion: 'ON',
  postalCode: 'M5V 1Z4',
  addressCountry: 'CA',
  addressCountryName: 'Canada',
  /** One line, for places that cannot take the structured form. */
  addressLine: '243 Queen St W, Toronto, ON M5V 1Z4, Canada',
  phoneDisplay: '(416) 803-4880',
  /** The spec's anchor format, which is also the correct E.164 form. */
  phoneHref: 'tel:+14168034880',
  phoneSchema: '+1-416-803-4880',
  email: 'info@evergreencleaningservice.ca',
  latitude: 43.65019,
  longitude: -79.38856,
  mapUrl: 'https://maps.google.com/?cid=15602716773318351983',
  /* The same listing's "write a review" box, by its Place ID (27 Nov 2026).
     ChIJ-1EamtnN1IkRb1yrFD38h9g was read from the Maps page that mapUrl
     opens; its feature id 0x...:0xd887fc3d14ab5c6f is cid 15602716773318351983,
     so the two point at one listing. /review/ redirects here
     (scripts/redirects.mjs), so the short address can go in emails and on
     invoices and still be repointed later. */
  reviewUrl: 'https://search.google.com/local/writereview?placeid=ChIJ-1EamtnN1IkRb1yrFD38h9g',
  // Only the documented former trading name belongs in business markup.
  alternateNames: ['Evergreen Cleaning Service'],
  /* No priceRange: the client has not confirmed price guidance (decision
     D-D), and "$$" was a guess. */
} as const;

/**
 * Opening hours, once.
 *
 * These were previously a literal inside `schema.ts` and nowhere else, which
 * meant the only place the site stated its hours was a machine-readable block
 * no visitor ever sees. The quote page now shows them beside the phone number,
 * so the two have to agree: `hours` is the structured form the JSON-LD is
 * built from, and `hoursNote` is the same fact written for a person.
 *
 * Change one and change the other — they are checked against each other in
 * tests/unit/site-hours.test.ts.
 */
/* Since 30 Oct 2026 these follow the Google Business Profile exactly, by
   the client's decision: Monday to Friday 7am–6pm, closed at weekends. The
   site had said 7am–10pm and weekends 8am–8pm, which disagreed with the
   listing. These are office hours; cleaning itself is still done after
   hours and at weekends, as the service pages say. Closed days are left out
   of the structured data, which is how schema.org marks them. */
export const hours = [
  {
    days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
    opens: '07:00',
    closes: '18:00',
  },
] as const;

/** The same hours, for a human, beside the click-to-call. */
export const hoursNote = 'Office hours: Monday to Friday 7am–6pm';

/** The same hours in the short form the reply promise carries ("within 2
    hours during office hours (Mon–Fri 7am–6pm)"). Kept here, beside `hours`,
    so the promise cannot drift from them; tests/reply-promise.test.ts checks
    the three against each other. */
export const officeHoursShort = 'Mon–Fri 7am–6pm';

export const social = [
  { name: 'Facebook', href: 'https://www.facebook.com/Evergreen-Cleaning-Service-104007224426820' },
  { name: 'Twitter', href: 'https://x.com/EvergreenClean8' },
  { name: 'LinkedIn', href: 'https://www.linkedin.com/company/evergreen-cleaning-service-toronto/' },
] as const;

/**
 * Footer service-area list, in the order the original site shows it.
 *
 * Every entry on the original is `href="#"` — eight links that go nowhere.
 * That was faithfully ported and is pure loss now that the location pages
 * exist, so each one points at a real page.
 *
 * Richmond Hill and Scarborough have no page of their own. They are areas the
 * business serves, named in `serviceAreas` on the contact section, so they are
 * kept here and aimed at the /locations/ hub rather than dropped — removing a
 * claimed service area to tidy a list would be a change to what the business
 * says it covers, which is not a developer's call.
 */
/**
 * The service-area list in the footer, on every page.
 *
 * Anchors name the page they go to (SEO audit Phase 1, 6 Nov 2026). Before,
 * "Toronto" went to the downtown page and "Toronto & GTA" to the commercial
 * cleaning pillar, so three URLs (those two and the homepage) collected the
 * same "commercial cleaning Toronto" signal from sixty pages, and "Richmond
 * Hill" and "Scarborough" went to the bare /locations/ hub, which has nothing
 * about either. Cities without a page of their own are listed as text; the
 * hub link at the end covers them. Add an `href` when a city page exists.
 */
export const footerAreas: readonly { label: string; href?: string }[] = [
  { label: 'Downtown Toronto', href: '/locations/toronto-downtown/' },
  { label: 'North York', href: '/locations/north-york/' },
  { label: 'Scarborough', href: '/locations/scarborough/' },
  { label: 'Etobicoke', href: '/locations/etobicoke/' },
  { label: 'Mississauga', href: '/locations/mississauga/' },
  { label: 'Brampton', href: '/locations/brampton/' },
  { label: 'Oakville', href: '/locations/oakville/' },
  { label: 'Vaughan / Concord', href: '/locations/vaughan/' },
  { label: 'Markham', href: '/locations/markham/' },
  { label: 'Richmond Hill', href: '/locations/richmond-hill/' },
  { label: 'Pickering, Ajax & Oshawa', href: '/locations/durham-region/' },
  { label: 'All service areas', href: '/locations/' },
];

/**
 * The longer service-area line in the contact section. The original writes the
 * first name loose and the rest inside a span — a leftover from a paste — so it
 * is two pieces here too, which is how it reads on the page.
 */
export const serviceAreas = {
  first: 'Toronto,',
  rest: 'East York, Etobicoke, North York, Scarborough, York, Mississauga, Vaughan, Brampton, Markham, Oakville, Richmond Hill, Pickering, Ajax, Oshawa',
} as const;

export type NavItem = {
  label: string;
  href?: string;
  children?: NavItem[];
};

/**
 * The primary navigation (restructured 2026-10-15).
 *
 * Three hubs a buyer actually navigates by — what is cleaned (Services), whose
 * building it is (Industries) and where it is (Service Areas) — each a real,
 * crawlable page as well as a menu, so the hierarchy exists in links and not
 * only in a hover state. The telephone number and the quote button are no
 * longer menu items; Header.astro renders them as persistent actions.
 *
 * "Blog" points at /insights/, the indexable listing. /category/blog/ (the
 * original WordPress address, noindex) still resolves for old links.
 */
export const nav: NavItem[] = [
  {
    label: 'Services',
    href: '/services/',
    children: [
      { label: 'Office Cleaning', href: '/office-cleaning/' },
      { label: 'Commercial Cleaning', href: '/commercial-cleaning/' },
      { label: 'Janitorial Services', href: '/janitorial-services/' },
      { label: 'Post-Construction Cleaning', href: '/post-construction-cleaning/' },
      { label: 'Building Maintenance & Floor Care', href: '/building-maintenance/' },
      { label: 'Floor Stripping & Waxing', href: '/floor-stripping-waxing/' },
      { label: 'Industrial & Warehouse Cleaning', href: '/industrial-cleaning/' },
      { label: 'Disinfection Cleaning', href: '/disinfection-cleaning/' },
      { label: 'Emergency Cleaning', href: '/emergency-cleaning/' },
      { label: 'Pressure Washing', href: '/pressure-washing/' },
      { label: 'Graffiti Removal', href: '/graffiti-removal/' },
      { label: 'All services', href: '/services/' },
    ],
  },
  {
    label: 'Industries',
    href: '/industries/',
    children: [
      { label: 'Offices', href: '/office-cleaning/' },
      { label: 'Medical & Dental Clinics', href: '/medical-dental-clinics/' },
      { label: 'Property Managers & Condos', href: '/property-management/' },
      { label: 'Industrial & Warehouses', href: '/industrial-cleaning/' },
      { label: 'All industries', href: '/industries/' },
    ],
  },
  {
    label: 'Service Areas',
    href: '/locations/',
    children: [
      { label: 'Downtown Toronto', href: '/locations/toronto-downtown/' },
      { label: 'North York', href: '/locations/north-york/' },
      { label: 'Scarborough', href: '/locations/scarborough/' },
      { label: 'Etobicoke', href: '/locations/etobicoke/' },
      { label: 'Mississauga', href: '/locations/mississauga/' },
      { label: 'Brampton', href: '/locations/brampton/' },
      { label: 'Oakville', href: '/locations/oakville/' },
      { label: 'Vaughan & Concord', href: '/locations/vaughan/' },
      { label: 'Markham', href: '/locations/markham/' },
      { label: 'Richmond Hill', href: '/locations/richmond-hill/' },
      { label: 'Pickering, Ajax & Oshawa', href: '/locations/durham-region/' },
      { label: 'All service areas', href: '/locations/' },
    ],
  },
  {
    label: 'About',
    href: '/about-us/',
    children: [
      { label: 'About Evergreen', href: '/about-us/' },
      { label: 'How We Work', href: '/our-process/' },
      { label: 'Green Clean Products', href: '/green-clean-products/' },
      { label: 'Cleaning Gallery', href: '/cleaning-demo-gallery/' },
      { label: 'Submit Your Testimonial', href: '/reviews/' },
    ],
  },
  { label: 'Blog', href: '/insights/' },
  { label: 'Contact', href: '/contact-us/' },
];
