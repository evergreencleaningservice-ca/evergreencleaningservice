/**
 * What the paid landing pages are allowed to say.
 *
 * Both pages read from here rather than each carrying its own copy, because
 * the two had already drifted: one said "WSIB compliant & bonded", the other
 * "WSIB Ontario — Registered and in good standing"; one listed four
 * differentiators, the other four different ones; one had five facility types,
 * the other five slightly different ones. Two pages selling the same service
 * to the same city should not disagree about what the business does.
 *
 * EVERY CLAIM BELOW IS ONE THE SITE ALREADY MAKES AND CAN SUPPORT. That is the
 * standing rule from Phase 7, which had to remove an invented "4.9/5 Google
 * Rating" from both of these pages, and from Phase 9, which held the quote
 * page's sidebar to the same line. Specifically there is:
 *
 *   no numeric rating and no review count   — four recovered Google reviews,
 *                                             no verified aggregate
 *   no certification beyond WSIB and bonded — both are the client's own words
 *   no guarantee                            — "100% Privacy Protected" and
 *                                             "No spam, ever" were guarantees
 *                                             and are gone
 *   no invented customer count              — nobody has one
 *   no claim of a service not on the site
 *
 * THE GOOGLE ADS COPY. "Evergreen Landing Page — Copy Changes" (Paolo Leone,
 * 2026-09-30) set the reply promise, the offer bullets, the emergency line,
 * the service area and the fine print below, first on the quote page and
 * then on both pages. The ads quote this text and Google checks the page
 * against them, so every string is the document's wording exactly: do not
 * tidy it. The offer (first month free, from $30/hr, 30 days' notice) and
 * the two-hour reply are the client's commitments as stated there, not
 * claims recovered from the old site.
 *
 * TWO THINGS THAT LOOK LIKE EXCEPTIONS AND ARE NOT:
 *
 *   "Serving Toronto since 1989" is on the homepage, /about-us/ and the
 *   service pages. It is the founding year, not a computed duration, so it
 *   does not go stale and does not need to be right every January.
 *
 *   "We reply within 2 hours" is the reply promise, stated once here rather
 *   than three times in three wordings. Its history: "within 2 business
 *   hours" from Phase 3; "as soon as possible" from earlier on 2026-09-30,
 *   when the client asked for no time to be named; then "within 2 hours" the
 *   same day, from the Google Ads copy document below. On 30 Oct 2026 the
 *   client made "within 2 hours" the promise everywhere: the site's own
 *   quote page and every form, not just the landing pages. On 7 Nov 2026
 *   it was qualified with the office hours everywhere (see REPLY_PROMISE).
 *   "Same-day walkthrough" — which the quote page's submit button used to
 *   promise — is gone, because nobody has committed to it.
 */

import { officeHoursShort } from './site';

/** The reasons to choose this business, as the site states them. */
export const BENEFITS = [
  {
    title: 'WSIB covered, bonded and insured',
    body: 'Full commercial liability cover, and crews vetted before they hold a key to your building.',
  },
  {
    title: 'After hours and weekends',
    body: 'Cleaning scheduled around your operating hours, so nobody works around us.',
  },
  {
    title: 'The same crew every visit',
    body: 'A dedicated team and one account executive who knows your building, not a rota of strangers.',
  },
  {
    title: 'A free on-site walkthrough',
    body: 'We scope the work in your space rather than pricing it down the phone.',
  },
] as const;

/**
 * The property types the business cleans, in the words the service pages use.
 *
 * `image` is the base name of a photo set in /images/ (-480 and -768, AVIF,
 * WebP and JPEG), all already on the image host. `LpFacilities` shows them
 * only when a page asks for its photo variant; elsewhere these stay text cards.
 */
export const FACILITY_TYPES = [
  { title: 'Offices', body: 'Corporate floors, professional suites and multi-tenant buildings.', image: 'office-backpack-vacuum-toronto' },
  { title: 'Medical and dental clinics', body: 'Treatment rooms, waiting areas and washrooms.', image: 'gallery-medical-clinic-cleaning' },
  { title: 'Industrial and warehouse', body: 'Production floors, loading areas and staff facilities.', image: 'warehouse-floor-scrubber-industrial' },
  { title: 'Retail and showrooms', body: 'Sales floors, glass, entrances and back of house.', image: 'gallery-retail-store-cleaning' },
  { title: 'Post-construction', body: 'Renovation and build-out clean-up before handover.', image: 'gallery-industrial-cleaning-toronto' },
  { title: 'Building maintenance', body: 'Carpet, hard floors, pressure washing and periodic work.', image: 'gallery-office-cleaning-services' },
] as const;

/**
 * The reply promise, written once.
 *
 * Qualified with the office hours on 7 Nov 2026 (SEO re-audit, GEO N2, at the
 * owner's request): "within 2 hours" on its own reads as round the clock, and
 * nobody answers a 3am enquiry in two hours. The Google Ads copy still says
 * "within 2 hours"; the page now says when that applies, which narrows the
 * ad's promise rather than contradicting it, so the ad and page still agree.
 * `REPLY_PROMISE` completes a sentence ("We reply …"); `REPLY_PROMISE_SHORT`
 * is for bullets, trust rows and meta descriptions, where space is short.
 */
export const REPLY_PROMISE = `within 2 hours during office hours (${officeHoursShort})`;
export const REPLY_PROMISE_SHORT = `within 2 hours, ${officeHoursShort}`;

/**
 * The trust line: four points, each verifiable, then the offer the Google
 * Ads make, which `FINE_PRINT` qualifies.
 */
export const TRUST_POINTS = [
  'Serving Toronto since 1989',
  'WSIB covered and bonded',
  `We reply ${REPLY_PROMISE_SHORT}`,
  'No obligation quote',
  'First month free on a signed recurring contract',
  'From $30/hr, supplies and equipment included',
  "Cancel anytime with 30 days' notice",
] as const;

/**
 * Where the crews go. Plain text, not links — a paid landing page that links
 * out to ten location pages is a paid landing page a visitor leaves.
 */
export const SERVICE_AREA_LINE =
  'Toronto, North York, Scarborough, Etobicoke, East York and York, plus Mississauga, ' +
  'Vaughan, Markham, Brampton, Richmond Hill, Oakville, Pickering, Ajax and Oshawa.';

/** Under the submit button. The number itself comes from `nap`. */
export const EMERGENCY_NOTE = {
  before: 'Emergency cleaning? Call',
  after: "and leave a message. We'll get back to you quickly.",
} as const;

/** Footer small print, above the copyright line. Qualifies the offer bullets. */
export const FINE_PRINT =
  'First month free applies to new clients on a signed monthly or recurring cleaning contract. ' +
  "Starting rate of $30/hr varies by scope. Cancellation requires 30 days' notice.";

/**
 * The questions on the two original paid pages (12 Dec 2026, client: "include
 * relevant FAQs"). Visible, and in FAQPage JSON-LD through `LpFaq`.
 *
 * NOTHING HERE IS A NEW CLAIM. Each answer restates something the site or
 * the Google Ads copy already says: the homepage FAQ (src/data/home-faq.ts)
 * for price, hours, insurance and scope; the offer and its fine print above
 * for the contract terms; REPLY_PROMISE for the reply. Plain text only, so
 * the page and the schema cannot diverge.
 */
export const LP_FAQS: { q: string; a: string }[] = [
  {
    q: 'How is the price worked out?',
    a: 'After a free on-site walkthrough. The size and layout of the space, how often it is cleaned, the number of washrooms, the floor types and the hours the work must happen in all change it. Rates start from $30/hr, supplies and equipment included, and vary by scope.',
  },
  {
    q: 'What happens after I send the form?',
    a: `We reply ${REPLY_PROMISE}, arrange a walkthrough at a time that suits you, and send a written proposal with the task list and how often each task is done. There is no obligation to go ahead.`,
  },
  {
    q: 'Do you clean after hours?',
    a: 'Yes. Cleaning is normally done in the evening or overnight after your staff leave, or at weekends, so nobody has to work around the crew.',
  },
  {
    q: 'Are your cleaners insured and screened?',
    a: 'Yes. The business is bonded and covered by liability insurance and WSIB Ontario, and our cleaning staff undergo background screening.',
  },
  {
    q: 'Am I locked into a long contract?',
    a: "No. A recurring contract can be cancelled with 30 days' notice. New clients on a signed monthly or recurring contract get the first month free.",
  },
  {
    q: 'What does a regular clean include?',
    a: 'Trash and recycling emptied, carpets vacuumed and hard floors swept and mopped, desks and common surfaces wiped, touch points disinfected, washrooms cleaned and sanitized, and kitchens and break rooms cleaned. The exact list is set out in your proposal.',
  },
  {
    q: 'Which areas do you serve?',
    a: `${SERVICE_AREA_LINE}`,
  },
];
