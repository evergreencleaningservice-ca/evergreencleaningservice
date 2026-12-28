/**
 * @vitest-environment node
 *
 * Phase 10 — the two paid landing pages, as emitted.
 *
 * WHAT THIS FILE IS DEFENDING. Before Phase 10 these were two independent
 * implementations of one offer: two hero grids differing by 10px nobody could
 * explain, two sets of four "differentiators" of which only two agreed, two
 * honeypots, two sticky bars, ~400 lines of near-identical CSS each, and two
 * forms asking different questions. They drifted because nothing stopped
 * them, and the most expensive drift was Phase 7's: an invented "4.9/5 Google
 * Rating" had to be removed from BOTH, separately.
 *
 * So most of what follows is asserted for both pages from one table. A rule
 * that holds on one landing page and not the other is exactly the failure
 * this phase exists to end, and a test written twice is a test that gets
 * updated once.
 *
 * THE TWO THINGS THAT MUST NOT BE SHARED are the reporting identities. They
 * are checked here as explicitly as the shared parts, because "consolidate
 * the pages" and "merge their conversion data" are one careless edit apart,
 * and merging them destroys the only reason for running two pages.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BANNED_FIELDS, FIELDS } from '../fixtures/quick-quote';
import {
  BENEFITS,
  FACILITY_TYPES,
  FINE_PRINT,
  SERVICE_AREA_LINE,
  TRUST_POINTS,
} from '../../src/data/landing';
import { CAPTCHA_MARKUP, TURNSTILE, questionRequiredCount } from './captcha-markup';

const repo = path.resolve(import.meta.dirname, '../..');
const out = path.join(repo, '.astro-test-dist-lp');

/**
 * The two pages, and the one thing that legitimately differs between them.
 *
 * `anchor` is the DOM id and the `#` target — what an existing link resolves
 * against. `reportingId` is what lands in `form_id` on the conversion event
 * and in the `form_id` column in Neon. On the quote page these are NOT the
 * same string, and that is not a mistake: the element has always been
 * `lpq-form` and the value it has always reported is
 * `lp-commercial-cleaning-quote`, which two rows in the leads table already
 * carry. Both are preserved, each doing its own job.
 */
const PAGES = [
  {
    name: 'commercial-cleaning',
    file: 'lp/commercial-cleaning/index.html',
    url: '/lp/commercial-cleaning/',
    anchor: 'ppc-lead-form',
    reportingId: 'ppc-lead-form',
  },
  {
    name: 'commercial-cleaning-quote',
    file: 'lp/commercial-cleaning-quote/index.html',
    url: '/lp/commercial-cleaning-quote/',
    anchor: 'lpq-form',
    reportingId: 'lp-commercial-cleaning-quote',
  },
] as const;

const html: Record<string, string> = {};
let sitemap = '';

beforeAll(() => {
  fs.rmSync(out, { recursive: true, force: true });
  const build = spawnSync('npx', ['astro', 'build', '--outDir', out], {
    cwd: repo,
    encoding: 'utf8',
    env: { ...process.env, PUBLIC_TURNSTILE_SITE_KEY: '0x4AAAAAAABkMYinukE8nzYS' },
  });
  if (build.status !== 0) throw new Error(`astro build failed:\n${build.stdout}\n${build.stderr}`);
  for (const p of PAGES) html[p.name] = fs.readFileSync(path.join(out, p.file), 'utf8');
  sitemap = fs
    .readdirSync(out)
    .filter((f) => f.startsWith('sitemap'))
    .map((f) => fs.readFileSync(path.join(out, f), 'utf8'))
    .join('\n');
}, 180_000);


/**
 * Every stylesheet the build emitted. Since 2026-10-15 the build inlines CSS
 * (`build.inlineStylesheets: 'always'`), so the rules live in <style> blocks
 * inside the pages rather than in dist/_astro/*.css; both are read, so the
 * assertions below hold whichever way a future build emits them.
 */
function builtCss(): string {
  const dir = path.join(out, '_astro');
  const files = fs.existsSync(dir)
    ? fs.readdirSync(dir).filter((f) => f.endsWith('.css')).map((f) => fs.readFileSync(path.join(dir, f), 'utf8'))
    : [];
  const inline = Object.values(html).flatMap((page) =>
    [...String(page).matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1])
  );
  return [...files, ...inline].join('\n');
}

afterAll(() => fs.rmSync(out, { recursive: true, force: true }));

/* --- helpers -------------------------------------------------------------- */

const leadForm = (page: string) => {
  const h = html[page];
  const start = h.search(/<form\b[^>]*data-quick-quote/i);
  expect(start, `${page}: no short form on the page`).toBeGreaterThan(-1);
  return h.slice(start, h.indexOf('</form>', start) + 7);
};

/** Astro escapes `'` in text as `&#39;`; the constants carry the raw character. */
const escapeAmp = (s: string) => s.replace(/'/g, '&#39;');

const control = (fragment: string, name: string) =>
  fragment.match(new RegExp(`<(input|select|textarea)\\b[^>]*\\bname="${name}"[^>]*>`, 'i'))?.[0] ?? null;

/**
 * Where an ANCHOR can take a visitor, minus in-page targets and the phone.
 *
 * `<a href>` specifically, not every `href` in the document: `<link>` carries
 * the canonical, the preconnect, the icons, the stylesheets and the font
 * preloads, and none of those is a thing a person can click.
 */
const offPageLinks = (page: string) =>
  [...html[page].matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)]
    .map((m) => m[1])
    .filter((h) => !h.startsWith('#') && !h.startsWith('tel:') && !h.startsWith('mailto:'));

/* --- 1. both routes use the shared system --------------------------------- */

describe('the two pages are one implementation', () => {
  it.each(PAGES)('$name renders the shared landing components', ({ name }) => {
    const h = html[name];
    /* Each of these markers belongs to exactly one shared component, so all
       five present means the page is built from the system rather than from
       its own copy of the markup. */
    expect(h, 'LpHero').toContain('lpx-hero-grid');
    expect(h, 'LpBenefits or LpFacilities').toContain('lpx-cards');
    expect(h, 'LpReviews').toContain('lpx-reviews');
    expect(h, 'LpAreas').toContain('lpx-areas');
    expect(h, 'LpFinalCta').toContain('lpx-final');
    expect(h, 'LpSticky').toContain('lpx-sticky');
  });

  it.each(PAGES)('$name no longer carries its own hero or form CSS', ({ name }) => {
    /* The old per-page class prefixes. Their absence is what proves the
       duplication is gone rather than merely hidden behind new names. */
    for (const dead of ['lp-hero-grid', 'lpq-hero-grid', 'lp-form-col', 'lpq-form-col', 'lp-field', 'lpq-field']) {
      expect(html[name], `${dead} should be gone`).not.toContain(dead);
    }
  });

  it('both pages print the same benefits, facilities and trust points', () => {
    for (const { name } of PAGES) {
      for (const b of BENEFITS) expect(html[name]).toContain(b.title);
      for (const f of FACILITY_TYPES) expect(html[name]).toContain(f.title);
      for (const t of TRUST_POINTS) expect(html[name]).toContain(escapeAmp(t));
    }
  });

  it('neither page invents a benefit the other does not have', () => {
    /* The concrete form of "they agreed about the business". Both pages'
       card titles, as sets, must be identical. */
    const titles = (name: string) =>
      [...html[name].matchAll(/<strong>([^<]+)<\/strong>\s*<span>/g)].map((m) => m[1]).sort();
    expect(titles(PAGES[0].name)).toEqual(titles(PAGES[1].name));
  });
});

/* --- 2. the reporting identities stay distinct ---------------------------- */

describe('conversion identities', () => {
  it.each(PAGES)('$name reports as $reportingId', ({ name, reportingId }) => {
    const ids = [...html[name].matchAll(/data-form-id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids).toEqual([reportingId]);
  });

  it.each(PAGES)('$name keeps $anchor as its element id and anchor target', ({ name, anchor }) => {
    expect(html[name]).toContain(`id="${anchor}"`);
    /* Every in-page anchor on the page points at this form and nothing else,
       so the header button, the final CTA and the sticky bar all land on it. */
    const anchors = [...html[name].matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
    expect(anchors.length).toBeGreaterThanOrEqual(3);
    expect(new Set(anchors)).toEqual(new Set([anchor]));
  });

  it('the two pages do not share a reporting identity', () => {
    expect(PAGES[0].reportingId).not.toBe(PAGES[1].reportingId);
    expect(html[PAGES[0].name]).not.toContain(PAGES[1].reportingId);
    expect(html[PAGES[1].name]).not.toContain(PAGES[0].reportingId);
  });
});

/* --- 3. both use the shared quote form ------------------------------------- */

describe('the quote form', () => {
  it.each(PAGES)('$name renders exactly one lead form', ({ name }) => {
    const forms = (html[name].match(/<form\b[^>]*>/gi) ?? []).filter((t) => /data-endpoint=/.test(t));
    expect(forms).toHaveLength(1);
  });

  it.each(PAGES)('$name asks the four required questions', ({ name }) => {
    const form = leadForm(name);
    for (const spec of FIELDS) {
      const tag = control(form, spec.name);
      expect(tag, `${name}: missing ${spec.name}`).not.toBeNull();
      expect(new RegExp(`\\brequired(?=[\\s/>=])`, 'i').test(tag!)).toBe(spec.required);
    }
    /* Four since 27 Nov 2026 (client): name, business, email and city. It
       was eight from 22 Oct, with a four-box address and a required phone. */
    expect(questionRequiredCount(form)).toBe(4);
  });

  it.each(PAGES)('$name asks for none of the fields nothing on this site asks for', ({ name }) => {
    /* What is left is a second address line and the qualification
       questions that belong in the account executive's first call. */
    for (const banned of [...BANNED_FIELDS, 'fullName', 'workEmail', 'facilityType', 'facilitySize']) {
      expect(control(html[name], banned), `${name} still asks for ${banned}`).toBeNull();
    }
  });

  it.each(PAGES)('$name requires an email, leaves the phone optional, and gives each its own error', ({ name }) => {
    /* Phone has been optional since 27 Nov 2026 (client); email is the one
       required way to reply. Each keeps its own error slot: a phone number
       typed in can still be wrong. */
    const form = leadForm(name);
    expect(/\brequired(?=[\s/>=])/i.test(control(form, 'email')!)).toBe(true);
    expect(/\brequired(?=[\s/>=])/i.test(control(form, 'phone')!)).toBe(false);
    expect(form).not.toContain('data-qq-error="contact"');
    expect(form).toContain('data-qq-error="phone"');
    expect(form).toContain('data-qq-error="email"');
  });

  it.each(PAGES)('$name labels every field and uses no placeholder as a label', ({ name }) => {
    /* The rule is a placeholder standing IN for a label, which vanishes the
       moment someone types and is invisible to a screen reader looking for a
       label. A placeholder ALONGSIDE a real label is a format hint, and the
       form now carries six. So: placeholders allowed, missing labels not.
       Mirrored in tests/build/quote-page.test.ts. */
    const form = leadForm(name);
    const labelled = new Set([...form.matchAll(/<label\b[^>]*\bfor="([^"]+)"/g)].map((m) => m[1]));
    for (const spec of FIELDS) {
      const id = control(form, spec.name)!.match(/\bid="([^"]+)"/)![1];
      expect(labelled, `${name}: ${spec.name} unlabelled`).toContain(id);
    }
    for (const tag of [...form.matchAll(/<(?:input|textarea)\b[^>]*>/g)].map((m) => m[0])) {
      if (!/\bplaceholder=/i.test(tag)) continue;
      const id = tag.match(/\bid="([^"]+)"/)?.[1];
      expect(labelled, `${name}: placeholder with no label (${id})`).toContain(id!);
    }
  });
});

/* --- 4. distraction is gone ----------------------------------------------- */

describe('isolation from the rest of the site', () => {
  it.each(PAGES)('$name carries no site navigation', ({ name }) => {
    const h = html[name];
    for (const nav of ['/services/', '/about-us/', '/contact-us/', '/locations/', '/category/blog/', '/reviews/', '/search/']) {
      expect(h, `${name} links to ${nav}`).not.toContain(`href="${nav}"`);
    }
    /* The site header and footer components, by their own markers. */
    expect(h).not.toContain('site-logo');
    expect(h).not.toContain('widget-recent');
    expect(h).not.toContain('search-form');
  });

  it.each(PAGES)('$name offers only the homepage (its logo) and the privacy policy as links away', ({ name }) => {
    expect(new Set(offPageLinks(name))).toEqual(new Set(['/', '/privacy/']));
  });

  it.each(PAGES)('$name has no Terms link, because there is no terms page', ({ name }) => {
    expect(html[name]).not.toMatch(/Terms of Service|Terms &amp; Conditions/i);
    expect(fs.existsSync(path.join(out, 'terms/index.html'))).toBe(false);
  });

  it.each(PAGES)('$name keeps a minimal header with the telephone and a quote button', ({ name, anchor }) => {
    const h = html[name];
    const header = h.slice(h.search(/<header\b/i), h.search(/<\/header>/i));
    expect(header).toContain('tel:+14168034880');
    expect(header).toContain(`href="#${anchor}"`);
    /* Logo, phone, quote — three links and no more. */
    expect([...header.matchAll(/<a\b/g)]).toHaveLength(3);
  });

  it.each(PAGES)('$name keeps a legal footer with the business identity', ({ name }) => {
    const h = html[name];
    const footer = h.slice(h.search(/<footer\b/i), h.search(/<\/footer>/i));
    expect(footer).toContain('Evergreen Office Cleaning');
    expect(footer).toContain('243 Queen St W');
    expect(footer).toContain('/privacy/');
    expect([...footer.matchAll(/<a\b/g)]).toHaveLength(1);
  });
});

/* --- 4b. the Google Ads copy (2026-09-30) --------------------------------- */

describe('both pages match the ads', () => {
  /* Visible text: tags dropped WITHOUT adding space, so a missing space
     around a link shows up as run-together words, as a visitor would see. */
  const text = (h: string) => h.replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/\s+/g, ' ');

  it.each(PAGES)('$name puts the emergency line directly under the form, dialling the real number', ({ name }) => {
    const h = html[name];
    /* The form's own module script is emitted right after it; nothing else
       may come between the button and the note. */
    const note = h
      .slice(h.indexOf('</form>') + 7, h.indexOf('</form>') + 900)
      .replace(/^\s*<script\b[^>]*><\/script>/, '');
    expect(note).toMatch(/^\s*<p class="lpx-form-note"/);
    expect(text(note)).toContain(
      "Emergency cleaning? Call (416) 803-4880 and leave a message. We'll get back to you quickly.",
    );
    expect(note).toMatch(/<a href="tel:\+14168034880" data-call data-call-location="form_note">/);
  });

  it.each(PAGES)('$name closes with the two-hour reply', ({ name }) => {
    expect(text(html[name])).toContain(
      'We reply within 2 hours during office hours (Mon–Fri 7am–6pm) — no obligation, and no visit until you ask for one.',
    );
  });

  it.each(PAGES)('$name lists Pickering, Ajax and Oshawa where it works', ({ name }) => {
    expect(html[name]).toContain(SERVICE_AREA_LINE);
    expect(html[name]).toContain('Richmond Hill, Oakville, Pickering, Ajax and Oshawa.');
  });

  it.each(PAGES)('$name prints the small print in the footer, above the copyright, without a click', ({ name }) => {
    const h = html[name];
    const footer = h.slice(h.search(/<footer\b/i), h.search(/<\/footer>/i));
    const fine = footer.indexOf(escapeAmp(FINE_PRINT));
    expect(fine).toBeGreaterThan(-1);
    expect(fine).toBeLessThan(footer.indexOf('&copy;'));
    expect(footer).not.toMatch(/<details|hidden/);
  });
});

/* --- 5. the telephone number ---------------------------------------------- */

describe('the real telephone number, everywhere', () => {
  it.each(PAGES)('$name dials (416) 803-4880 and nothing else', ({ name }) => {
    const hrefs = [...html[name].matchAll(/href="(tel:[^"]+)"/g)].map((m) => m[1]);
    expect(hrefs.length).toBeGreaterThanOrEqual(3); // header, final CTA, sticky bar
    expect(new Set(hrefs)).toEqual(new Set(['tel:+14168034880']));
    expect(html[name]).toContain('(416) 803-4880');
  });

  it.each(PAGES)('$name shows no tracking or substitute number', ({ name }) => {
    const numbers = [...html[name].matchAll(/\(?\b(?:416|647|437|905|289|800|888|877)\)?[\s.-]?\d{3}[\s.-]?\d{4}/g)]
      .map((m) => m[0].replace(/\D/g, ''));
    expect(new Set(numbers)).toEqual(new Set(['4168034880']));
  });
});

/* --- 6. nothing unverifiable ---------------------------------------------- */

describe('claims', () => {
  it.each(PAGES)('$name makes no numeric rating or review-count claim', ({ name }) => {
    const h = html[name];
    expect(h).not.toMatch(/\b4\.9\b/);
    expect(h).not.toMatch(/\b\d(?:\.\d)?\s*(?:\/|out of)\s*5\b(?![^<]*<\/span>)/i);
    expect(h).not.toMatch(/\b\d+\+?\s*(?:google\s+)?reviews\b/i);
    expect(h).not.toMatch(/\b\d+\+?\s*(?:happy\s+)?(?:clients|customers|businesses)\b/i);
    expect(h).not.toMatch(/5-star|five-star/i);
  });

  it.each(PAGES)('$name claims no duration of trading except the founding year', ({ name }) => {
    /* Scoped to the page's OWN copy, with the review bodies removed: one of
       the genuine reviews says "for the past 3 years", which is the
       reviewer's sentence about their own contract and not a claim by the
       business. The claim being banned is the "20+ years" shape that Phase 7
       replaced with the founding year, because a computed duration goes
       stale and has to be right every January. */
    const ownCopy = html[name].replace(/<p class="lpx-review-body">[\s\S]*?<\/p>/g, '');
    expect(ownCopy).not.toMatch(/\b\d+\+\s*years\b/i);
    expect(ownCopy).not.toMatch(/\bover \d+ years\b/i);
    expect(ownCopy).not.toMatch(/\b\d+ years (?:of |in )?(?:experience|business|service)\b/i);
  });

  it.each(PAGES)('$name claims no certification beyond WSIB and bonded', ({ name }) => {
    const h = html[name];
    expect(h).not.toMatch(/\bISO\s?\d{3,}/i);
    expect(h).not.toMatch(/certified|accredited|award-winning/i);
    expect(h).not.toMatch(/good standing/i);
  });

  it.each(PAGES)('$name offers no guarantee and no promise faster than the published one', ({ name }) => {
    const h = html[name];
    expect(h).not.toMatch(/guarantee/i);
    expect(h).not.toMatch(/100%\s*(?:privacy|satisfaction)/i);
    expect(h).not.toMatch(/no spam,? ever/i);
    expect(h).not.toMatch(/same[- ]day|within (?:an|1) hour|instant quote/i);
    expect(h).not.toMatch(/business hours/i);
  });

  it.each(PAGES)('$name states exactly one reply promise: within 2 hours, in office hours', ({ name }) => {
    /* The Google Ads quote "within 2 hours" and Google checks the page
       against them, so "as soon as possible" must not survive anywhere on
       either page, including the success message the form carries in its
       markup. Since 7 Nov 2026 the page also says when the 2 hours apply
       (office hours), which narrows the ad's promise without contradicting it. */
    expect(html[name]).not.toMatch(/as soon as possible/i);
    expect(html[name]).toContain('We reply within 2 hours during office hours (Mon–Fri 7am–6pm)');
    expect(leadForm(name)).toContain('data-reply-promise="within 2 hours during office hours (Mon–Fri 7am–6pm)"');
  });

  it.each(PAGES)('$name states the founding year rather than a computed duration', ({ name }) => {
    expect(html[name]).toContain('Serving Toronto since 1989');
  });

  it('review stars belong to individual reviews, never to an aggregate', () => {
    for (const { name } of PAGES) {
      const stars = [...html[name].matchAll(/★+/g)].map((m) => m[0]);
      /* Three reviews, five stars each, and every run inside a review card. */
      expect(stars).toHaveLength(3);
      for (const run of stars) expect(run).toBe('★★★★★');
      expect(html[name]).toContain('lpx-review-stars');
    }
  });
});

/* --- 7. indexing ---------------------------------------------------------- */

describe('indexing', () => {
  it.each(PAGES)('$name is noindex, nofollow', ({ name }) => {
    expect(html[name]).toMatch(/<meta name="robots" content="noindex, nofollow">/);
  });

  it.each(PAGES)('$name canonicalises to its own production URL', ({ name, url }) => {
    expect(html[name]).toContain(
      `<link rel="canonical" href="https://www.evergreencleaningservice.ca${url}">`
    );
  });

  it.each(PAGES)('$name is absent from the sitemap', ({ url }) => {
    expect(sitemap).not.toContain(url);
  });

  it.each(PAGES)('$name is not linked from any indexable page', ({ url }) => {
    /* A noindex page that the whole site links to still gets crawled, and
       still competes for attention in Search Console. */
    const walk = (dir: string): string[] =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) return walk(full);
        return full.endsWith('.html') ? [full] : [];
      });
    const linking = walk(out).filter((f) => {
      const h = fs.readFileSync(f, 'utf8');
      if (/<meta name="robots" content="noindex/.test(h)) return false;
      return h.includes(`href="${url}"`);
    });
    expect(linking.map((f) => path.relative(out, f))).toEqual([]);
  });

  it.each(PAGES)('$name carries a social card that matches the page', ({ name, url }) => {
    /* An ad link pasted into a social platform or message builds its preview
       from these. They must name this page and repeat its own title. */
    const h = html[name];
    const title = h.match(/<title>([^<]*)<\/title>/)?.[1];
    expect(title).toBeTruthy();
    expect(h).toContain(`<meta property="og:url" content="https://www.evergreencleaningservice.ca${url}">`);
    expect(h).toContain(`<meta property="og:title" content="${title}">`);
    expect(h).toContain(`<meta name="twitter:title" content="${title}">`);
    expect(h).toMatch(/<meta property="og:description" content="[^"]{70,}">/);
    expect(h).toMatch(/<meta property="og:image" content="https:\/\/[^"]+-og\.jpg">/);
    expect(h).toContain('<meta name="twitter:card" content="summary_large_image">');
  });

  it('the URLs themselves are unchanged, so advertising links keep working', () => {
    for (const p of PAGES) expect(fs.existsSync(path.join(out, p.file))).toBe(true);
  });
});

/* --- 8. the protections that must survive a redesign ---------------------- */

describe('spam, attribution and conversion protections', () => {
  it.each(PAGES)('$name keeps the honeypot, hidden from people and assistive tech', ({ name }) => {
    const form = leadForm(name);
    expect(control(form, 'company-website')).not.toBeNull();
    expect(form).toMatch(/<div class="qq-hp"[^>]*aria-hidden="true"/);
    expect(control(form, 'company-website')).toMatch(/tabindex="-1"/);
  });

  it.each(PAGES)('$name renders the captcha widget', ({ name }) => {
    expect(html[name]).toMatch(CAPTCHA_MARKUP);
    if (TURNSTILE) expect(html[name]).toContain('data-response-field-name="cf-turnstile-response"');
    else expect(leadForm(name)).toMatch(/name="g-recaptcha-hidden"[^>]*\brequired/);
  });

  it.each(PAGES)('$name asks the captcha to load eagerly, since its form is in the first screen', ({ name }) => {
    /* Turnstile defers api.js unless told otherwise; reCAPTCHA's loader
       always injects it on page load. */
    if (TURNSTILE) expect(html[name]).toMatch(/class="cf-turnstile"[^>]*data-eager/);
    else expect(html[name]).toContain('recaptcha/api.js?onload=wpfRecaptchaLoad');
  });

  it.each(PAGES)('$name loads attribution and the tag container', ({ name }) => {
    expect(html[name]).toContain('GTM-5W69BTJQ');
    expect(html[name]).not.toContain('GTM-5PRC4HBV');
    /* Attribution runs in the head so a campaign arrival is recorded before
       anything else on the page can navigate. */
    expect(html[name]).toMatch(/first_touch|attribution/i);
  });

  it.each(PAGES)('$name no longer redirects to /thank-you/ on success', ({ name }) => {
    /* Phase 10 moved both pages to the in-page confirmation. The redirect is
       why they used to need `awaitTagDelivery` — a navigation can abort the
       conversion beacon it was racing. */
    expect(html[name]).not.toContain('/thank-you/');
  });

  it.each(PAGES)('$name pushes no conversion event in its own markup', ({ name }) => {
    /* `lead_form_submission` is pushed by lead-submit.ts after a 2xx and
       nowhere else. A page that names the event in its own HTML has grown a
       second path to it. */
    expect(html[name]).not.toContain('lead_form_submission');
  });
});

/* --- 9. the sticky bar cannot cover the form ------------------------------ */

describe('the mobile sticky bar', () => {
  /* Since 2026-10-29 the room is the footer's own padding rather than the
     body's, so it is grey footer under the bar, not a white strip: the
     footer's normal 28px plus at least the bar's height. */
  it.each(PAGES)('$name reserves footer padding at least as tall as the bar', ({ name }) => {
    expect(html[name]).toContain('lpx-sticky');
    const css = builtCss();

    const padded = Number(css.match(/body\.lp:has\(\.lpx-sticky\) \.lp-footer\{[^}]*padding-bottom:(\d+)px/)?.[1] ?? 0);
    const reserved = padded - 28;
    const barHeight = Number(css.match(/\.lpx-sticky a\{[^}]*min-height:(\d+)px/)?.[1] ?? 0);
    expect(barHeight).toBeGreaterThan(0);
    expect(reserved).toBeGreaterThanOrEqual(barHeight);
  });

  it.each(PAGES)('$name steps the bar aside while it would cover the form', ({ name, anchor }) => {
    expect(html[name]).toContain(`data-sticky-for="${anchor}"`);
    expect(builtCss()).toMatch(/\.lpx-sticky\.is-over-form\{[^}]*translateY\(100%\)/);
  });

  it('the bar is hidden on anything wider than a phone', () => {
    const css = builtCss();
    expect(css).toMatch(/@media \(width>=768px\)\{\.lpx-sticky\{display:none\}\}/);
  });
});

/* --- the hero photograph's scrim must stay BEHIND the content ------------- */

/**
 * This block exists because of a bug that looked like a colour choice.
 *
 * The quote page's hero sits on a photograph, and a `::after` scrim washes
 * that photograph pale so dark text has something safe to sit on. The scrim
 * was given `position: absolute; inset: 0`, and the content wrapper over it
 * was given `position: relative` — and nothing else.
 *
 * That is not enough. A `::after` pseudo-element is generated after the
 * element's last child, so with both at `z-index: auto` they paint in DOM
 * order and the SCRIM WINS. An 86% white wash (88%→55% on desktop) landed on
 * top of the heading, the trust points and the opaque white form card. The
 * rendered result, measured with Chromium at 1440px: heading ink #dedfe0 on
 * #f6f9fa, a contrast ratio of 1.26:1 against a 4.5:1 requirement. The form
 * card appeared translucent with the photo showing through it.
 *
 * It was reported as "the text and form is light and not very visible", which
 * is exactly right and points at the wrong layer — every colour in the file
 * was correct. With `z-index: 1` on the wrapper the same measurement gives
 * #424143 on #f3f7f7, 9.41:1.
 *
 * The rule this pins: any full-bleed scrim implies a lifted content layer.
 */
describe('the hero scrim', () => {
  const allCss = () =>
    builtCss();

  it('is a full-bleed overlay, which is what makes the stacking matter', () => {
    const scrim = allCss().match(/\.lpx-hero\.has-media:after\{([^}]*)\}/)?.[1] ?? '';
    expect(scrim, 'the scrim rule went missing').not.toBe('');
    expect(scrim).toContain('position:absolute');
    expect(scrim).toContain('inset:0');
  });

  it('is overpainted by the content, not the other way round', () => {
    const wrap = allCss().match(/\.lpx-hero\.has-media>\.lpx-wrap\{([^}]*)\}/)?.[1] ?? '';
    expect(wrap, 'the content wrapper rule went missing').not.toBe('');

    /* `position` is required for `z-index` to apply at all, so both halves of
       the contract are asserted — dropping either reintroduces the bug. */
    expect(wrap).toMatch(/position:(relative|absolute|sticky)/);

    const z = Number(wrap.match(/z-index:(-?\d+)/)?.[1] ?? NaN);
    expect(
      z,
      'the hero content needs a positive z-index or the scrim paints over it'
    ).toBeGreaterThanOrEqual(1);
  });
});

/* --- both heroes carry the photograph ------------------------------------ */

/**
 * The quote page had the photograph first and its sibling did not, which
 * made the pages differ by more than the thing they exist to compare. Both
 * carry it now, and these hold that.
 */
describe('the hero photograph', () => {
  const allCss = () =>
    builtCss();

  it.each(PAGES)('$name renders it eagerly and at high priority', ({ name }) => {
    const h = html[name];
    expect(h, 'the hero should be in its photograph variant').toContain('lpx-hero has-media');
    expect(h).toContain('lpx-hero-media');
    /* This is the first paint on a paid click. A hero image that lazy-loads
       is a hero image the visitor watches arrive. */
    expect(h).toContain('loading="eager"');
    expect(h).toContain('fetchpriority="high"');
  });

  it.each(PAGES)('$name offers every width in the srcset, including 1600', ({ name }) => {
    /* 1600 IS THE ONE THAT BITES. Three of the four hero image sets in
       `public/images/` stop at 1000px, so pointing this component at one of
       them emits a srcset entry that 404s on a wide screen — and only on a
       wide screen, which is not where anyone checks. */
    const widths = [...html[name].matchAll(/-(\d+)\.avif/g)].map((m) => Number(m[1]));
    expect([...new Set(widths)].sort((a, b) => a - b)).toEqual([480, 768, 1000, 1600]);
  });

  it.each(PAGES)('$name points at a set that exists on disk', ({ name }) => {
    const refs = [...new Set([...html[name].matchAll(/\/images\/([\w-]+\.(?:avif|webp|jpg))/g)].map((m) => m[1]))];
    const heroRefs = refs.filter((f) => /-(480|768|1000|1600)\./.test(f));
    expect(heroRefs.length).toBeGreaterThan(0);
    const missing = heroRefs.filter((f) => !fs.existsSync(path.join(out, 'images', f)));
    expect(missing, 'srcset entries with no file behind them').toEqual([]);
  });

  it('keeps the hero sub-line dark enough to read over the photograph', () => {
    /**
     * `--ink` (#6f6f6f) is the site's body colour and is fine on white. Over
     * the scrim'd photograph it measured 4.29:1 on the background's mean and
     * 2.97:1 over its darker regions — both under WCAG AA's 4.5:1 for text
     * this size. It shipped that way on the quote page before anyone looked.
     *
     * Asserted as a luminance bound rather than an exact hex, so the colour
     * can be tuned without editing this test, but cannot drift lighter than
     * the scrim's own worst case supports.
     */
    const rule = allCss().match(/\.lpx-sub\{([^}]*)\}/)?.[1] ?? '';
    expect(rule, 'the sub-line rule went missing').not.toBe('');

    const hex = rule.match(/color:#([0-9a-f]{3,6})/)?.[1];
    expect(hex, '.lpx-sub must set its own colour, not inherit --ink').toBeTruthy();

    const full = hex!.length === 3 ? hex!.replace(/./g, (c) => c + c) : hex!;
    const chan = (i: number) => {
      const c = parseInt(full.slice(i * 2, i * 2 + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    const L = 0.2126 * chan(0) + 0.7152 * chan(1) + 0.0722 * chan(2);

    /* Against #cccccc — the scrim's own stated floor, 0.80 white over black. */
    const FLOOR = 0.6038;
    const ratio = (FLOOR + 0.05) / (L + 0.05);
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });
});

/* --- 12 Dec 2026: the client's visual changes ------------------------------ */

describe('the 12 Dec 2026 layout', () => {
  it.each(PAGES.map((p) => p.name))('%s: the trust points come after the form in the page', (name) => {
    const h = html[name];
    const form = h.search(/<form\b[^>]*data-quick-quote/i);
    const trust = h.indexOf('class="lpx-trust-wrap');
    expect(trust).toBeGreaterThan(form);
    /* every one of the seven points carries a decorative icon */
    const icons = h.slice(trust).match(/<svg class="lpx-trust-icon[^"]*"[^>]*aria-hidden="true"/g) ?? [];
    expect(icons).toHaveLength(7);
  });

  it.each(PAGES.map((p) => p.name))('%s: placeholders instead of visible labels, names kept', (name) => {
    const form = leadForm(name);
    for (const field of ['name', 'business-name', 'email', 'phone', 'city', 'message']) {
      expect(control(form, field), field).toMatch(/placeholder="[^"]+"/);
    }
    /* the labels are still there for assistive technology, just hidden */
    expect(form.match(/<label\b[^>]*class="[^"]*qq-sr/g)?.length).toBe(7);
  });

  it.each(PAGES.map((p) => p.name))('%s: the form heading and button do not say "free"', (name) => {
    const form = leadForm(name);
    const heading = form.match(/<h2\b[^>]*qq-heading[^>]*>([^<]*)</)?.[1] ?? '';
    const button = form.match(/<button\b[^>]*qq-submit[^>]*>([^<]*)</)?.[1] ?? '';
    expect(heading).not.toMatch(/free/i);
    expect(button).not.toMatch(/free/i);
  });

  it.each(PAGES.map((p) => p.name))('%s: carries FAQs, visible and in FAQPage JSON-LD', (name) => {
    expect(html[name]).toMatch(/class="blk-faq"/);
    expect(html[name]).toMatch(/"@type":"FAQPage"/);
  });

  it.each(PAGES.map((p) => p.name))('%s: without a v3 key the checkbox stays, so the form is never unprotected', (name) => {
    if (process.env.PUBLIC_RECAPTCHA_V3_SITE_KEY || TURNSTILE) return;
    expect(leadForm(name)).toMatch(CAPTCHA_MARKUP);
    expect(leadForm(name)).not.toMatch(/data-captcha-version="v3"/);
  });
});
