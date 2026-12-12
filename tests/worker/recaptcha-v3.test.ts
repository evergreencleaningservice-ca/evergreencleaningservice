/**
 * @vitest-environment node
 *
 * Invisible reCAPTCHA v3 on the paid landing pages (12 Dec 2026).
 *
 * A form built with PUBLIC_RECAPTCHA_V3_SITE_KEY sends `captchaVersion: 'v3'`.
 * The Worker must then verify against RECAPTCHA_V3_SECRET (never the v2
 * secret), and accept only the landing page's action at or above the minimum
 * score. Everything without the flag is verified exactly as before.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const queries: unknown[] = [];
vi.mock('@neondatabase/serverless', () => ({
  neon: () => (..._args: unknown[]) => (queries.push(_args), Promise.resolve([])),
}));

const worker = (await import('../../src/worker')).default;
const { captcha } = await import('../../src/data/site');

const HOST = 'stage.evergreencleaningservice.ca';
const ENV = {
  ASSETS: { fetch: async () => new Response('asset') } as unknown as Fetcher,
  DATABASE_URL: 'postgres://user:pw@example.neon.tech/evergreen',
  STAGING_DATABASE_URL: 'postgres://user:pw@staging.example.neon.tech/evergreen',
  RECAPTCHA_SECRET: 'v2-secret',
  RECAPTCHA_V3_SECRET: 'v3-secret',
};
const BODY = {
  form_id: 'lp-commercial-cleaning-quote',
  name: 'Jane Doe',
  email: 'jane@example.com',
  'business-name': 'Acme',
  city: 'Toronto',
  captcha: 'a-token',
  captchaVersion: 'v3',
  page_url: `https://${HOST}/lp/commercial-cleaning-quote/`,
};

const post = (body: unknown, env: Record<string, unknown> = {}) =>
  worker.fetch(
    new Request(`https://${HOST}/api/submit-lead`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
    { ...ENV, ...env } as never
  );

/** siteverify answers with this; records which secret it was asked with. */
const secretsUsed: string[] = [];
const verifyAnswers = (answer: Record<string, unknown>) =>
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    if (String(input).includes('siteverify')) {
      secretsUsed.push(new URLSearchParams(String(init?.body)).get('secret') ?? '');
      return Response.json({ success: true, hostname: HOST, ...answer });
    }
    return Response.json({ id: 'email-id' });
  });

const { action, minScore } = captcha.recaptcha.v3;

beforeEach(() => {
  queries.length = 0;
  secretsUsed.length = 0;
  vi.restoreAllMocks();
});

describe.runIf(captcha.provider === 'recaptcha')('reCAPTCHA v3', () => {
  it('accepts a v3 token with the right action and a passing score, verified with the v3 secret', async () => {
    verifyAnswers({ score: 0.9, action });
    const res = await post(BODY);
    expect(res.status).toBe(200);
    expect(secretsUsed).toEqual(['v3-secret']);
  });

  it('refuses a score below the minimum', async () => {
    verifyAnswers({ score: minScore - 0.1, action });
    expect((await post(BODY)).status).toBe(403);
    expect(queries).toHaveLength(0);
  });

  it('refuses a token minted for another action', async () => {
    verifyAnswers({ score: 0.9, action: 'login' });
    expect((await post(BODY)).status).toBe(403);
  });

  it('refuses a v3 answer with no score at all', async () => {
    verifyAnswers({ action });
    expect((await post(BODY)).status).toBe(403);
  });

  it('answers 503, not a pass, when the v3 secret is not set', async () => {
    verifyAnswers({ score: 0.9, action });
    expect((await post(BODY, { RECAPTCHA_V3_SECRET: undefined })).status).toBe(503);
    expect(secretsUsed).toEqual([]);
  });

  it('leaves the checkbox path alone: no flag, the v2 secret, no score needed', async () => {
    verifyAnswers({});
    const { captchaVersion: _drop, ...v2 } = BODY;
    expect((await post(v2)).status).toBe(200);
    expect(secretsUsed).toEqual(['v2-secret']);
  });
});
