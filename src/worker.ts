import { neon } from '@neondatabase/serverless';
import { captcha } from './data/site';
import { isHoneypotHit, leadProblems, normalizeLead, str } from './lib/lead-fields';
import { normalizeSubmission, submissionProblems } from './lib/submission-fields';
import { notificationPayload, notifyCcFor, notifyRecipientFor } from './lib/notification';
import { allowedCaptchaHostnames, isProductionHost, isPublishedTestSecret } from './lib/captcha-hosts';
import { databaseSecretFor, databaseUrlFor } from './lib/database-url';
import { parsePosts, syncPosts, type Sql } from './lib/posts-sync';
import { handleAdmin, isAdminPath, type AdminEnv } from './lib/admin/api';
import { serveSite } from './lib/admin/live-posts';
import { cspReport } from './lib/csp-report';

/**
 * The site's Worker.
 *
 * Everything on this site is static except the form posts, the admin, and the
 * posts published from the admin. Cloudflare serves the built assets first and
 * only calls this script for a request that matches no asset, or one whose
 * path is in wrangler.jsonc `run_worker_first`, so the cost of having it is a
 * single `env.ASSETS.fetch()` on the paths that fall through.
 *
 * POST /api/submit-lead — Section 4.1 of the overhaul specification.
 * POST /api/submit-post — comments and testimonials (not leads).
 * /admin/ and /api/admin/ — leads, jobs and the blog, behind the admin's
 *   own emailed-code sign-in (src/lib/admin/api.ts; HANDOFF.md section 7.6).
 * /<slug>/, /insights/, the sitemap and RSS — posts published from the admin,
 *   served from Neon (src/lib/admin/live-posts.ts).
 *
 * WHY A WORKER AT ALL. The PPC form posts here and redirects to /thank-you/ on
 * a 200. Before this, every form on the site posted to `action="#"` and a
 * visitor's enquiry was dropped silently; that was the launch blocker.
 */

/**
 * The admin's settings (its sign-in, B2 uploads) are in `AdminEnv`; see
 * src/lib/admin/session.ts and src/lib/admin/b2.ts.
 */
export interface Env extends AdminEnv {
  ASSETS: Fetcher;
  /**
   * Neon Postgres connection strings, set as Worker secrets. Which one a
   * request uses depends on the hostname it arrived on — see
   * `lib/database-url.ts`:
   *   wrangler secret put DATABASE_URL           branch `main`, www. and the apex
   *   wrangler secret put STAGING_DATABASE_URL   branch `staging`, everything else
   *
   * Neon rather than D1 because the account is at its D1 database limit, and
   * Neon's serverless driver talks HTTP rather than raw TCP, so it works from a
   * Worker with no tunnel, no pooler and nothing of ours to keep running.
   */
  DATABASE_URL?: string;
  STAGING_DATABASE_URL?: string;
  /** Optional. When set, the lead is also emailed to the client via Resend. */
  RESEND_API_KEY?: string;
  LEAD_NOTIFY_TO?: string;
  /**
   * Optional. Where staging leads are emailed instead of LEAD_NOTIFY_TO, so
   * the forms can be tested without touching where real leads go — see
   * `notifyRecipientFor` in `lib/notification.ts`.
   *   wrangler secret put STAGING_LEAD_NOTIFY_TO
   */
  STAGING_LEAD_NOTIFY_TO?: string;
  /**
   * Optional. Copied (CC) on every production lead email; see `notifyCcFor`
   * in `lib/notification.ts`.
   *   wrangler secret put LEAD_NOTIFY_CC
   */
  LEAD_NOTIFY_CC?: string;
  LEAD_NOTIFY_FROM?: string;
  /**
   * The captcha secret, paired with whatever `captcha.provider` renders:
   *   wrangler secret put TURNSTILE_SECRET     (provider 'turnstile')
   *   wrangler secret put RECAPTCHA_SECRET     (provider 'recaptcha')
   *
   * Required. With no secret this endpoint answers 503 rather than accepting
   * unverified posts — an unconfigured captcha that quietly passes everything
   * is worse than no captcha, because the form looks protected.
   */
  TURNSTILE_SECRET?: string;
  RECAPTCHA_SECRET?: string;
  /**
   * Invisible reCAPTCHA v3, used by the paid landing pages when they were
   * built with PUBLIC_RECAPTCHA_V3_SITE_KEY (see `captcha.recaptcha.v3`).
   *   wrangler secret put RECAPTCHA_V3_SECRET
   */
  RECAPTCHA_V3_SECRET?: string;
}

type LeadBody = Record<string, unknown>;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });

const LOGGABLE_ERROR_NAMES = new Set([
  'Error', 'TypeError', 'RangeError', 'SyntaxError', 'AbortError', 'TimeoutError',
  'NeonDbError', 'DatabaseError', 'NeonDbConnectionError',
]);
/* Resend's documented error names. Anything else is logged as `unknown`. */
const LOGGABLE_RESEND_NAMES = new Set([
  'validation_error', 'missing_required_field', 'invalid_parameter', 'invalid_access', 'invalid_api_Key',
  'invalid_from_address', 'invalid_to_address', 'missing_api_key', 'restricted_api_key', 'not_found',
  'method_not_allowed', 'rate_limit_exceeded', 'daily_quota_exceeded', 'monthly_quota_exceeded',
  'security_error', 'application_error', 'internal_server_error', 'concurrent_idempotent_requests',
  'invalid_idempotent_request', 'invalid_idempotency_key', 'invalid_attachment', 'invalid_scope',
]);
/* A Postgres SQLSTATE (five characters, digit first) or a Node/network errno. */
const LOGGABLE_CODE = /^(?:[0-9][0-9A-Z]{4}|E[A-Z]{3,14})$/;

/**
 * What may be logged about a failure. Error messages from the database driver
 * and Resend can echo submitted values (an email address, a name) or a
 * connection string, and observability retains logs, so only an allowlisted
 * error class and a strictly shaped code are written. Anything outside the
 * allowlists is dropped, never truncated, so provider-controlled text cannot
 * reach the log � never `message`, the body or the object.
 */
function errorCode(err: unknown): string {
  const e = err as { name?: unknown; code?: unknown } | null;
  const name = typeof e?.name === 'string' && LOGGABLE_ERROR_NAMES.has(e.name) ? e.name : 'Error';
  const code = typeof e?.code === 'string' && LOGGABLE_CODE.test(e.code) ? e.code : '';
  return code ? `${name}:${code}` : name;
}

/** Resend's error `name` (e.g. validation_error); its message can quote the address. */
async function resendErrorName(res: Response): Promise<string> {
  try {
    const { name } = (await res.json()) as { name?: unknown };
    return typeof name === 'string' && LOGGABLE_RESEND_NAMES.has(name) ? name : 'unknown';
  } catch {
    return 'unknown';
  }
}

/**
 * Email the lead to the client.
 *
 * A failure here must not fail the submission — the lead is already stored and
 * can be read back — but it must not be invisible either. An earlier version
 * swallowed everything, and a wrong API key then looked exactly like success:
 * the endpoint answered 200, the row landed, and no email was sent or logged
 * anywhere. Every outcome below is logged.
 */
async function notify(env: Env, lead: Record<string, string>, host: string) {
  const to = notifyRecipientFor(host, env);
  const missing = [
    ...(['RESEND_API_KEY', 'LEAD_NOTIFY_FROM'] as const).filter((k) => !env[k]),
    ...(to ? [] : ['LEAD_NOTIFY_TO']),
  ];
  if (missing.length || !to) {
    console.warn('notify: not configured, no email sent. missing:', missing.join(', '));
    return;
  }
  /* The body and the reply address are built in `lib/notification.ts`, where
     the exact JSON can be asserted on without an API key or a network. That
     matters here more than it usually would: `reply_to` used to be set from
     `work_email` unconditionally, which was fine only while the endpoint
     required an email on every lead. The short quote form takes a phone
     number instead, so an empty `reply_to` would now be sent — and a lead
     whose notification Resend refuses is a lead nobody is told about. */
  const payload = notificationPayload(lead, env.LEAD_NOTIFY_FROM!, to, new Date(), notifyCcFor(host, env));

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${env.RESEND_API_KEY}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      // the body carries Resend's reason — an invalid key, an unverified
      // sender — and without it this is undiagnosable from the outside
      console.error('notify: resend rejected the send', res.status, await resendErrorName(res));
      return;
    }
    console.log('notify: sent', (await res.json<{ id?: string }>()).id ?? '');
  } catch (err) {
    console.error('notify: request to resend failed', errorCode(err));
  }
}

/**
 * Ask the provider whether this token is real, and where it was solved.
 *
 * Turnstile and reCAPTCHA take the same form-encoded `secret`/`response` pair
 * and answer with the same `{ success, hostname, "error-codes" }` shape, so
 * one function covers both and only the URL changes.
 *
 * The reason is returned rather than logged here so the caller says something
 * specific — `timeout-or-duplicate` (a replayed or stale token) and
 * `invalid-input-secret` (the wrong key) look identical from the visitor's
 * side and need completely different fixes.
 *
 * `hostname` is where the visitor solved the challenge, which is not
 * necessarily this site: a token minted on any page carrying the same site key
 * verifies here too. The caller checks it against an allowlist.
 */
interface CaptchaResult {
  ok: boolean;
  reason: string;
  hostname: string;
  /** reCAPTCHA v3 only: 0.0 (bot) to 1.0 (person), and the page's action. */
  score?: number;
  action?: string;
}

async function verifyCaptcha(
  url: string,
  token: string,
  secret: string,
  ip: string
): Promise<CaptchaResult> {
  if (!token) return { ok: false, reason: 'no token submitted', hostname: '' };

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret, response: token, ...(ip ? { remoteip: ip } : {}) }),
    });
    if (!res.ok) return { ok: false, reason: `siteverify http ${res.status}`, hostname: '' };

    const body = await res.json<{
      success?: boolean;
      hostname?: string;
      'error-codes'?: string[];
      score?: number;
      action?: string;
    }>();
    const hostname = typeof body.hostname === 'string' ? body.hostname : '';
    if (!body.success) {
      return { ok: false, reason: (body['error-codes'] ?? ['unknown']).join(','), hostname };
    }
    return {
      ok: true,
      reason: '',
      hostname,
      ...(typeof body.score === 'number' ? { score: body.score } : {}),
      ...(typeof body.action === 'string' ? { action: body.action } : {}),
    };
  } catch (err) {
    /* Provider unreachable. Reject rather than fail open: an outage that turns
       the captcha off is exactly when the form gets hammered. */
    return { ok: false, reason: `siteverify unreachable: ${errorCode(err)}`, hostname: '' };
  }
}

/**
 * The captcha gate, shared by every endpoint that accepts a public form.
 *
 * Extracted from `submitLead` when the comment and testimonial forms were
 * wired up. It is the same gate, not a second implementation of it, and that
 * is the whole reason it is a function: a copy would eventually differ, and
 * the endpoint that drifted would be the one nobody was watching.
 *
 * Returns the rejection to send, or null to carry on. `label` only names the
 * endpoint in the logs, so a failure says which form it came from.
 */
async function captchaGuard(
  request: Request,
  env: Env,
  body: Record<string, unknown>,
  label: string
): Promise<Response | null> {
  const turnstile = captcha.provider === 'turnstile';
  /* The landing pages' invisible v3 says so in the body. A v2 token sent as
     'v3' (or the reverse) fails siteverify against the other key, so the
     flag chooses the secret and buys nothing on its own. */
  const v3 = !turnstile && body.captchaVersion === 'v3';
  const secret = turnstile ? env.TURNSTILE_SECRET : v3 ? env.RECAPTCHA_V3_SECRET : env.RECAPTCHA_SECRET;
  const secretName = turnstile ? 'TURNSTILE_SECRET' : v3 ? 'RECAPTCHA_V3_SECRET' : 'RECAPTCHA_SECRET';

  if (!secret) {
    console.error(`${label}: no ${secretName}; refusing to accept unverified submissions`);
    return json({ error: 'captcha unavailable' }, 503);
  }

  /* Both providers publish a test pair that passes for any token on any
     domain. Either is the right default for staging and catastrophic on
     production, where it would wave through every bot on the internet. This
     is the ONLY layer that can see the secret's value, and therefore the only
     one that can catch this at all — a build cannot, and `wrangler secret
     list` shows names, not values. Cloudflare's always-fails test secret is
     refused too: on production it would reject every real submission. */
  const host = new URL(request.url).hostname;
  if (isPublishedTestSecret(secret) && isProductionHost(host)) {
    console.error(`${label}: ${secretName} is a published test key, on production host`, host);
    return json({ error: 'captcha misconfigured' }, 503);
  }

  const result = await verifyCaptcha(
    turnstile ? captcha.turnstile.verifyUrl : captcha.recaptcha.verifyUrl,
    str(
      body.captcha ?? body.recaptcha ?? body['g-recaptcha-response'] ?? body['cf-turnstile-response'],
      4000
    ),
    secret,
    request.headers.get('cf-connecting-ip') ?? ''
  );
  if (!result.ok) {
    console.warn(`${label}: captcha rejected —`, result.reason);
    return json({ error: 'captcha failed' }, 403);
  }

  /* v3 passes every real token; the verdict is the score, and the action
     must be the one the landing page asks for, so a token minted for some
     other action on a page carrying the same key cannot be replayed here. */
  if (v3) {
    const { action, minScore } = captcha.recaptcha.v3;
    if (result.action !== action || typeof result.score !== 'number' || result.score < minScore) {
      console.warn(
        `${label}: recaptcha v3 refused —`,
        JSON.stringify({ score: result.score ?? null, action: result.action ?? null, minScore })
      );
      return json({ error: 'captcha failed' }, 403);
    }
  }

  /* The token is real. That is not the same as the token being ours.
     `hostname` is where the challenge was actually solved; a copy of this
     page on a host someone else controls, carrying the same public site key,
     mints tokens that verify here perfectly well. See `lib/captcha-hosts.ts`
     for the allowlist and for why production's is a closed one.

     An absent hostname is treated as a mismatch rather than waved through.
     Both providers document it as present on success, so its absence means
     either a provider change or something answering in their place, and
     neither should quietly buy a submission. If genuine submissions ever
     start failing, this is the log line to look for. */
  const allowed = allowedCaptchaHostnames(host, secret);
  if (!allowed.includes(result.hostname)) {
    console.warn(
      `${label}: captcha solved on an unexpected hostname —`,
      JSON.stringify({ solvedOn: result.hostname, requestHost: host, allowed })
    );
    return json({ error: 'captcha failed' }, 403);
  }

  return null;
}

async function submitLead(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') return json({ error: 'method not allowed' }, 405);

  let body: LeadBody;
  try {
    body = (await request.json()) as LeadBody;
  } catch {
    return json({ error: 'bad request' }, 400);
  }

  /* Honeypot. A real person never sees this field, so anything in it is a bot.
     Answer 200 rather than an error — telling a bot it failed teaches it to try
     again with the field left blank. Nothing is stored. */
  if (isHoneypotHit(body)) return json({ ok: true });

  /* After the honeypot, so a bot that fell into it costs nothing, and before
     the database, so an unverified post never reaches Neon or Resend. */
  const rejected = await captchaGuard(request, env, body as Record<string, unknown>, 'submit-lead');
  if (rejected) return rejected;

  /* Normalisation, length limits and the sanitising of everything that came
     off a query string live in `src/lib/lead-fields.ts`, which is a pure
     function and is tested as one. */
  const lead = normalizeLead(body);

  /* A name, and one way to reply. Phone OR email — requiring both refused a
     visitor who only wanted a call unless they also handed over an email
     address, and the short quote form no longer asks for both. An address is
     not required and never was here. */
  const problems = leadProblems(lead);
  if (problems.length) return json({ error: 'invalid lead', fields: problems }, 422);

  const host = new URL(request.url).hostname;
  const databaseUrl = databaseUrlFor(host, env);
  if (!databaseUrl) {
    /* No database configured for this host. Say so loudly rather than
       returning 200 and losing the enquiry — a form that reports success and
       drops the lead is the failure this endpoint exists to end. */
    console.error(`submit-lead: no ${databaseSecretFor(host)} for ${host}; lead not stored`);
    return json({ error: 'lead storage unavailable' }, 503);
  }

  try {
    const sql = neon(databaseUrl);
    await sql`
      INSERT INTO leads
        (form_id, full_name, work_email, phone, facility_size, facility_type,
         business_name, address, province, services, message, page_url,
         gclid, gbraid, wbraid, msclkid, gad_source, gclsrc,
         utm_source, utm_medium, utm_campaign, utm_term, utm_content, utm_id,
         landing_page, referrer, touch_at,
         first_gclid, first_msclkid, first_utm_source, first_utm_medium,
         first_utm_campaign, first_landing_page, first_referrer, first_touch_at,
         marketing_consent, consent_text,
         ip_country, user_agent)
      VALUES
        (${lead.form_id}, ${lead.full_name}, ${lead.work_email}, ${lead.phone},
         ${lead.facility_size}, ${lead.facility_type},
         ${lead.business_name}, ${lead.address}, ${lead.province || null}, ${lead.services}, ${lead.message},
         ${lead.page_url},
         ${lead.gclid}, ${lead.gbraid}, ${lead.wbraid}, ${lead.msclkid},
         ${lead.gad_source}, ${lead.gclsrc},
         ${lead.utm_source}, ${lead.utm_medium}, ${lead.utm_campaign},
         ${lead.utm_term}, ${lead.utm_content}, ${lead.utm_id},
         ${lead.landing_page}, ${lead.referrer}, ${lead.touch_at},
         ${lead.first_gclid}, ${lead.first_msclkid}, ${lead.first_utm_source},
         ${lead.first_utm_medium}, ${lead.first_utm_campaign},
         ${lead.first_landing_page}, ${lead.first_referrer}, ${lead.first_touch_at},
         ${lead.marketing_consent}, ${lead.consent_text || null},
         ${(request as Request & { cf?: { country?: string } }).cf?.country ?? ''},
         ${str(request.headers.get('user-agent'), 300)})
    `;
  } catch (err) {
    console.error('submit-lead: insert failed', errorCode(err));
    return json({ error: 'lead storage failed' }, 500);
  }

  await notify(env, lead, host);
  return json({ ok: true });
}

/**
 * POST /api/submit-post — a blog comment or a testimonial.
 *
 * SEPARATE FROM /api/submit-lead ON PURPOSE. Neither of these is a sales
 * enquiry. Routing them through the lead endpoint would put them in `leads`,
 * where they would be counted as conversions and emailed to the client as
 * enquiries to follow up — so the client would chase a blog comment as a
 * prospect, and the one number their ad spend is judged on would be wrong.
 *
 * Same gate, though: the same honeypot, the same captcha, the same hostname
 * check, via `captchaGuard`.
 *
 * Nothing stored here is published by storing it. Every row lands `pending`
 * and the site renders neither comment threads nor submitted testimonials
 * yet, so moderation is a decision that still has to be made by a person with
 * somewhere to make it.
 */
async function submitPost(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') return json({ error: 'method not allowed' }, 405);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ error: 'bad request' }, 400);
  }

  /* Honeypot first, and answering 200 for the same reason the lead endpoint
     does: an error teaches a bot to retry with the field left empty. */
  if (isHoneypotHit(body)) return json({ ok: true });

  const rejected = await captchaGuard(request, env, body, 'submit-post');
  if (rejected) return rejected;

  const submission = normalizeSubmission(body);
  const problems = submissionProblems(submission);
  if (problems.length) return json({ error: 'invalid submission', fields: problems }, 422);

  const host = new URL(request.url).hostname;
  const databaseUrl = databaseUrlFor(host, env);
  if (!databaseUrl) {
    /* Say so loudly rather than returning 200 and dropping it. A form that
       reports success and discards the submission is the exact bug these two
       forms had for the whole port, and it is not worth re-creating one layer
       further down. */
    console.error(`submit-post: no ${databaseSecretFor(host)} for ${host}; submission not stored`);
    return json({ error: 'submission storage unavailable' }, 503);
  }

  try {
    const sql = neon(databaseUrl);
    await sql`
      INSERT INTO submissions
        (kind, post_slug, author_name, author_email, author_url,
         business_title, body, page_url, ip_country, user_agent)
      VALUES
        (${submission.kind}, ${submission.post_slug || null}, ${submission.author_name},
         ${submission.author_email}, ${submission.author_url || null},
         ${submission.business_title || null}, ${submission.body},
         ${submission.page_url || null},
         ${(request as Request & { cf?: { country?: string } }).cf?.country ?? ''},
         ${str(request.headers.get('user-agent'), 300)})
    `;
  } catch (err) {
    console.error('submit-post: insert failed', errorCode(err));
    return json({ error: 'submission storage failed' }, 500);
  }

  /* No notification and no conversion event. A comment is not a lead, and
     `lead_form_submission` stays the site's only conversion. */
  return json({ ok: true });
}

/**
 * The scheduled mirror of the blog into Neon — both branches, every run.
 *
 * Reads /data/blog-posts.json from this Worker's own assets, so the posts
 * are exactly the deployed build's, and the database credentials never leave
 * Cloudflare. A branch whose secret is missing is reported and skipped; any
 * failure is rethrown at the end so the run shows as failed in the dashboard
 * rather than as a quiet success with a stale table.
 */
export async function syncBlogPosts(env: Env): Promise<void> {
  const res = await env.ASSETS.fetch('https://assets.local/data/blog-posts.json');
  if (!res.ok) throw new Error(`posts-sync: blog-posts.json answered ${res.status}`);
  const posts = parsePosts(await res.json());

  const failures: string[] = [];
  for (const [branch, url] of [
    ['main', env.DATABASE_URL],
    ['staging', env.STAGING_DATABASE_URL],
  ] as const) {
    if (!url) {
      console.warn(`posts-sync: ${branch} has no connection string; skipped`);
      continue;
    }
    try {
      const result = await syncPosts(neon(url) as unknown as Sql, posts);
      console.log(`posts-sync: ${branch}`, JSON.stringify(result));
    } catch (err) {
      console.error(`posts-sync: ${branch} failed`, errorCode(err));
      failures.push(branch);
    }
  }
  if (failures.length) throw new Error(`posts-sync failed on ${failures.join(', ')}`);
}

export default {
  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(syncBlogPosts(env));
  },

  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/api/submit-lead') return submitLead(request, env);
    if (url.pathname === '/api/submit-post') return submitPost(request, env);
    if (url.pathname === '/api/csp-report') return cspReport(request);
    if (isAdminPath(url.pathname)) return handleAdmin(request, env);
    // Posts published from the admin, at their addresses and on the lists.
    return serveSite(
      request,
      env,
      (dbUrl) => neon(dbUrl) as unknown as Sql,
      (host) => ({
        url: databaseUrlFor(host, env),
        key: databaseSecretFor(host) === 'DATABASE_URL' ? 'main' : 'staging',
        production: isProductionHost(host),
      })
    );
  },
} satisfies ExportedHandler<Env>;
