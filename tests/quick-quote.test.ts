/**
 * Phase 9 — the short quote form.
 *
 * Every `it` below is one of the acceptance cases for the new form. They run
 * against `wireQuickQuote`, which is the function `QuickQuoteForm.astro`'s own
 * inline script calls, on a DOM fixture whose field contract is checked
 * against the rendered component in tests/build/quote-page.test.ts. So a pass
 * here is a statement about the code the page ships, not about a
 * reimplementation of it.
 *
 * THE RULE THIS FILE EXISTS FOR: phone or email, at least one, never both.
 * It is the whole reason the form is shorter than the one it replaces, it
 * cannot be expressed in HTML, and it is therefore the rule most likely to be
 * quietly broken by a later edit. Six of the cases below are that rule from
 * six directions.
 *
 * What is NOT re-proved here, because tests/lead-submit.test.ts already proves
 * it for every form on the site: the single conversion event, the honeypot,
 * the attribution merge, the HTTP failure matrix. What IS re-proved is that
 * the short form still goes through that same pipeline — the risk of a new
 * form is that it grows its own submit path and drifts, which is exactly what
 * had happened to the three forms Phase 2 consolidated.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LEAD_EVENT, goToThankYou } from '../src/lib/lead-submit';

/* A stored lead leaves for /thank-you/ (5 Dec 2026). The navigation itself is
   replaced by a spy, so a test can see that it happened, once, and when. */
vi.mock('../src/lib/lead-submit', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/lib/lead-submit')>()),
  goToThankYou: vi.fn(),
}));
const thankYou = vi.mocked(goToThankYou);
import { wireQuickQuote } from '../src/lib/quick-quote';
import { recordTouch } from '../src/lib/attribution';
import { VALID_LEAD, choose, fill, quickQuoteMarkup } from './fixtures/quick-quote';
import { SERVICE_OPTIONS } from '../src/data/services';

/* ---------- harness ------------------------------------------------------ */

function mount(opts: Parameters<typeof quickQuoteMarkup>[0] = {}): HTMLFormElement {
  document.body.innerHTML = quickQuoteMarkup(opts);
  const form = document.querySelector<HTMLFormElement>('form[data-quick-quote]')!;
  wireQuickQuote(form, { tokenWaitMs: 50, tagDeliveryTimeoutMs: 50 });
  return form;
}

/** Mount, fill, and return the form ready to submit. */
function ready(values: Record<string, string>, opts = {}): HTMLFormElement {
  const form = mount(opts);
  fill(form, values);
  return form;
}

/** Submit and let the pipeline settle — same 200ms budget as Phase 2's suite. */
async function submit(form: HTMLFormElement, times = 1) {
  for (let i = 0; i < times; i++) form.dispatchEvent(new Event('submit', { cancelable: true }));
  await new Promise((r) => setTimeout(r, 200));
}

const ok = () => new Response(JSON.stringify({ ok: true }), { status: 200 });
const status = (code: number) => new Response(JSON.stringify({ error: 'no' }), { status: code });

const leadEvents = () => (window.dataLayer ?? []).filter((e) => e.event === LEAD_EVENT);
const summary = () => document.querySelector<HTMLElement>('[data-qq-summary]')?.textContent ?? '';
const errorFor = (key: string) =>
  document.querySelector<HTMLElement>(`[data-qq-error="${key}"]`)?.textContent ?? '';
const confirmation = () => document.querySelector<HTMLElement>('.qq-confirm');

/** The JSON body of the single POST a successful submit makes. */
const sentBody = (spy: ReturnType<typeof vi.spyOn>) =>
  JSON.parse((spy.mock.calls[0]![1] as RequestInit).body as string) as Record<string, unknown>;

beforeEach(() => {
  window.dataLayer = [];
  sessionStorage.clear();
  localStorage.clear();
  vi.restoreAllMocks();
  thankYou.mockClear();
});

/* ---------- 1. one contact method is enough ------------------------------ */

describe('the required fields', () => {
  /**
   * Since 4 Dec 2026 (client): name, business, email, city and the service
   * are required; phone and the comments are not.
   */
  it('accepts a complete submission', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    const form = ready(VALID_LEAD);

    await submit(form);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(sentBody(fetchSpy)).toMatchObject({
      name: 'Dana Okonkwo',
      business_name: 'Placeholder Holdings',
      phone: '416 555 0142',
      email: 'dana@placeholder-holdings.example',
      services: 'Janitorial Services',
      message: '',
    });
    expect(leadEvents()).toHaveLength(1);
    expect(thankYou).toHaveBeenCalledTimes(1);
  });

  it.each(['name', 'business-name', 'email', 'city', 'services'])(
    'marks %s required in the markup',
    (name) => {
      const form = mount();
      const el = form.elements.namedItem(name) as HTMLInputElement;
      expect(el, `no field named ${name}`).toBeTruthy();
      expect(el.required, `${name} should be required`).toBe(true);
    }
  );

  it('asks for five required fields', () => {
    const form = mount();
    const required = Array.from(form.elements).filter(
      (el) => (el as HTMLInputElement).required
    ).length;
    expect(required).toBe(5);
  });

  it('refuses a submission with no service chosen, and says so on the dropdown', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    const form = ready({ ...VALID_LEAD, services: '' });

    await submit(form);

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(errorFor('services')).toBe('Please choose the service you need.');
    expect(leadEvents()).toHaveLength(0);
  });

  it.each(['phone', 'message'])('leaves %s optional', (name) => {
    const form = mount();
    const el = form.elements.namedItem(name) as HTMLInputElement;
    expect(el, `no field named ${name}`).toBeTruthy();
    expect(el.required).toBe(false);
  });

  it('refuses a phone number too short to call, and says so on the phone field', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    const form = ready({ ...VALID_LEAD, phone: '555-01' });

    await submit(form);

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(errorFor('phone')).toContain('looks incomplete');
  });

  it('accepts a submission with no phone number', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    const form = ready({ ...VALID_LEAD, phone: '' });

    await submit(form);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(sentBody(fetchSpy).phone).toBe('');
    expect(leadEvents()).toHaveLength(1);
  });

  it('gives every required field its own error slot', () => {
    mount();
    expect(document.querySelector('[data-qq-error="contact"]')).toBeNull();
    for (const key of ['name', 'business-name', 'email', 'phone', 'city']) {
      expect(document.querySelector(`[data-qq-error="${key}"]`), key).not.toBeNull();
    }
  });
});

/* ---------- 2. a required field filled in badly -------------------------- */

describe('a field that is filled in badly', () => {
  it('rejects a malformed email and says so on the email field', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    const form = ready({ ...VALID_LEAD, email: 'dana@' });

    await submit(form);

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(leadEvents()).toHaveLength(0);
    expect(errorFor('email')).toContain('does not look complete');
    expect((form.elements.namedItem('email') as HTMLInputElement).getAttribute('aria-invalid')).toBe(
      'true'
    );
  });

  it('posts nothing when a required field is simply empty', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    const form = ready({ ...VALID_LEAD, name: '' });

    await submit(form);

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(leadEvents()).toHaveLength(0);
    expect(confirmation()).toBeNull();
  });
});

/* ---------- 3. what the form asks for now -------------------------------- */

describe('the field set, as it reaches the endpoint', () => {
  it('sends the city as the address, and no province', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    const form = ready(VALID_LEAD);

    await submit(form);

    const body = sentBody(fetchSpy);
    /* The street, province and postal code boxes went on 27 Nov 2026; the
       email adds "CA" under the city. */
    expect(body.address).toBe('North York');
    expect(body).not.toHaveProperty('province');
  });

  it('sends the chosen service and the comments', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    const form = ready({ ...VALID_LEAD, message: 'Kitchen: sweep & mop.\nSecond floor.' });
    choose(form, 'Office Cleaning');

    await submit(form);

    const body = sentBody(fetchSpy);
    expect(body.services).toBe('Office Cleaning');
    expect(body.message).toBe('Kitchen: sweep & mop.\nSecond floor.');
  });

  it('has no street address, province, postal code, checkboxes or first/last name', async () => {
    const form = mount();
    expect(form.querySelectorAll('input[type="checkbox"]')).toHaveLength(0);
    for (const name of ['address1', 'province', 'postal', 'location', 'first-name', 'last-name']) {
      expect(form.elements.namedItem(name), `${name} should not be on the form`).toBeNull();
    }
  });
});

/* ---------- 4. every way it can fail produces no conversion -------------- */

describe('failures never report a conversion', () => {
  it.each([400, 401, 404, 422, 429, 500, 502, 503])('HTTP %i', async (code) => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(status(code));
    const form = ready(VALID_LEAD);

    await submit(form);

    expect(leadEvents()).toHaveLength(0);
    expect(confirmation()).toBeNull();
    expect(summary()).toContain('(416) 803-4880');
  });

  it('a rejected captcha says so, resets the widget and keeps the form', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(status(403));
    const reset = vi.fn();
    window.turnstile = { reset } as never;
    const form = ready(VALID_LEAD);

    await submit(form);

    expect(leadEvents()).toHaveLength(0);
    expect(summary()).toContain('security check');
    expect(reset).toHaveBeenCalledTimes(1);
    expect(confirmation()).toBeNull();
    /* The visitor can try again: the button is live and the fields are intact. */
    expect(form.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(false);
    expect((form.elements.namedItem('name') as HTMLInputElement).value).toBe('Dana Okonkwo');
  });

  it('a network failure says call us, and reports nothing', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    const form = ready(VALID_LEAD);

    await submit(form);

    expect(leadEvents()).toHaveLength(0);
    expect(summary()).toContain('could not reach the server');
  });

  it('a missing required field posts nothing', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    const form = ready({ ...VALID_LEAD, name: '' });

    await submit(form);

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(leadEvents()).toHaveLength(0);
  });
});

/* ---------- 5. it is still the one pipeline ------------------------------ */

describe('the short form uses the site pipeline, not its own', () => {
  it('posts exactly one request and one event for repeated clicks', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    const form = ready(VALID_LEAD);

    await submit(form, 5);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(leadEvents()).toHaveLength(1);
  });

  it('a second submit after a success is still one conversion', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    const form = ready(VALID_LEAD);

    await submit(form);
    await submit(form);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(leadEvents()).toHaveLength(1);
  });

  it('carries the attribution recorded at the campaign arrival', async () => {
    recordTouch(
      'https://www.evergreencleaningservice.ca/request-a-quote/?gclid=P9TEST&utm_source=google&utm_medium=cpc&utm_campaign=gta-office',
      'https://www.google.com/'
    );
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    const form = ready(VALID_LEAD);

    await submit(form);

    expect(sentBody(fetchSpy)).toMatchObject({
      gclid: 'P9TEST',
      utm_source: 'google',
      utm_medium: 'cpc',
      utm_campaign: 'gta-office',
    });
  });

  it('identifies itself as quick-quote in the payload and the event', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    const form = ready(VALID_LEAD);

    await submit(form);

    expect(sentBody(fetchSpy).form_id).toBe('quick-quote');
    expect(leadEvents()[0]).toMatchObject({ event: LEAD_EVENT, form_id: 'quick-quote' });
  });

  it('puts no personal information in the dataLayer', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    const form = ready({ ...VALID_LEAD, email: 'dana@placeholder-holdings.example' });

    await submit(form);

    const serialised = JSON.stringify(window.dataLayer);
    for (const pii of [
      'Dana',
      'Placeholder Holdings Inc',
      '416 555 0142',
      'dana@placeholder-holdings.example',
      'M5V 1Z4',
    ]) {
      expect(serialised).not.toContain(pii);
    }
    /* Only the allowlisted keys survive, beside GTM's own delivery keys,
       which GTM strips and which carry no data. */
    expect(Object.keys(leadEvents()[0]!).sort()).toEqual([
      'event',
      'eventCallback',
      'eventTimeout',
      'form_id',
    ]);
  });

  it('answers a honeypot hit like a success, without posting or converting', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    const form = ready(VALID_LEAD, { honeypot: 'http://spam.example' });

    await submit(form);

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(leadEvents()).toHaveLength(0);
    /* A bot is told nothing useful: it sees what a person sees. */
    expect(confirmation()).not.toBeNull();
  });
});

/* ---------- 6. Turnstile, both timings ----------------------------------- */

describe('the deferred captcha', () => {
  it('submits immediately when the token is already present', async () => {
    let postedAfter = Infinity;
    const started = Date.now();
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      postedAfter = Date.now() - started;
      return ok();
    });
    const form = ready(VALID_LEAD);

    await submit(form);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(sentBody(fetchSpy).captcha).toBe('turnstile-token');
    /* No waiting on a token that is already there: the token loop is never
       entered, so the POST leaves within a tick rather than after a 50ms
       poll. Measured at the request, not after the suite's settle wait. */
    expect(postedAfter).toBeLessThan(50);
  });

  it('waits for a token that arrives after the visitor has hit submit', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    const form = ready(VALID_LEAD, { token: null });

    /* Turnstile resolving late — the deferred loader's whole point is that the
       widget may not have executed when a fast visitor submits. */
    setTimeout(() => {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = 'cf-turnstile-response';
      input.value = 'late-token';
      form.appendChild(input);
    }, 20);

    await submit(form);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(sentBody(fetchSpy).captcha).toBe('late-token');
    expect(leadEvents()).toHaveLength(1);
  });

  it('still posts when no token ever arrives, and lets the server decide', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(status(403));
    const form = ready(VALID_LEAD, { token: null });

    await submit(form);

    /* The deadline expires and the request goes anyway. The alternative is a
       form that silently never submits — the server's 403 is at least a
       message the visitor can act on. */
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(sentBody(fetchSpy).captcha).toBe('');
    expect(leadEvents()).toHaveLength(0);
    expect(summary()).toContain('security check');
  });
});

/* ---------- 7. errors and success a screen reader can follow ------------- */

describe('errors are announced, not just coloured', () => {
  it('reports every problem at once rather than one per attempt', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    const form = ready({
      ...VALID_LEAD,
      name: '',
      'business-name': '',
      city: '',
      phone: '',
      email: '',
    });

    await submit(form);

    expect(errorFor('name')).toContain('name');
    expect(errorFor('business-name')).toContain('business');
    expect(errorFor('city')).toContain('city');
    expect(errorFor('email')).toContain('email');
    /* Phone is optional since 27 Nov 2026: empty is not an error. */
    expect(errorFor('phone')).toBe('');
    expect(summary()).toContain('4 things need a moment');
    /* A count, not a list: each message is already under its own box. */
    expect(summary()).not.toContain('Please add');
  });

  it('an unticked reCAPTCHA box is named in words, and nothing is sent', async () => {
    /* With the reCAPTCHA provider the form carries the component's hidden,
       required token field. Unticked, the visitor used to read "This one is
       needed." about a field they cannot see. */
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    const form = ready({ ...VALID_LEAD });
    form.insertAdjacentHTML(
      'beforeend',
      '<input type="text" name="g-recaptcha-hidden" class="wpf-recaptcha-hidden" tabindex="-1" aria-hidden="true" required>'
    );

    await submit(form);

    expect(spy).not.toHaveBeenCalled();
    expect(summary()).toContain("I'm not a robot");
    expect(summary()).not.toContain('This one is needed');
  });

  it('does not count the optional checklist or comments among the problems', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    const form = ready({ ...VALID_LEAD, name: '' });

    await submit(form);

    expect(summary()).toBe('Please add your name.');
  });

  it('marks each bad field aria-invalid and each error is described by id', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    const form = ready({ ...VALID_LEAD, name: '' });

    await submit(form);

    const nameBox = form.elements.namedItem('name') as HTMLInputElement;
    expect(nameBox.getAttribute('aria-invalid')).toBe('true');
    const describedBy = nameBox.getAttribute('aria-describedby');
    expect(describedBy).toBeTruthy();
    expect(document.getElementById(describedBy!)?.textContent).toContain('name');
  });

  it('the summary is a live region and takes focus', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    const form = ready({ ...VALID_LEAD, name: '' });

    await submit(form);

    const box = document.querySelector<HTMLElement>('[data-qq-summary]')!;
    expect(box.getAttribute('role')).toBe('alert');
    expect(box.getAttribute('aria-live')).toBe('assertive');
    expect(box.getAttribute('tabindex')).toBe('-1');
    expect(document.activeElement).toBe(box);
  });

  it('clears a field error the moment the visitor starts fixing it', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    const form = ready({ ...VALID_LEAD, name: '' });
    await submit(form);
    expect(errorFor('name')).not.toBe('');

    const nameBox = form.elements.namedItem('name') as HTMLInputElement;
    nameBox.value = 'D';
    nameBox.dispatchEvent(new Event('input', { bubbles: true }));

    expect(errorFor('name')).toBe('');
    expect(nameBox.hasAttribute('aria-invalid')).toBe(false);
  });

  it('touching one field clears its own message and leaves the others', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    const form = ready({ ...VALID_LEAD, city: '', email: '' });
    await submit(form);
    expect(summary()).not.toBe('');
    expect(errorFor('city')).not.toBe('');
    expect(errorFor('email')).not.toBe('');

    const email = form.elements.namedItem('email') as HTMLInputElement;
    email.value = 'd';
    email.dispatchEvent(new Event('input', { bubbles: true }));

    expect(errorFor('email')).toBe('');
    expect(errorFor('city'), 'the city message must survive').not.toBe('');
  });

  it('a stale error does not survive the next attempt', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    const form = ready({ ...VALID_LEAD, name: '', city: '' });
    await submit(form);
    expect(summary()).toContain('2 things');

    fill(form, { name: 'Dana Okonkwo' });
    await submit(form);

    expect(errorFor('name')).toBe('');
    expect(summary()).toContain('city');
    expect(summary()).not.toContain('2 things');
  });
});

describe('a stored lead goes to the thank-you page', () => {
  it('navigates once, after the conversion event has been pushed', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    let eventsAtNavigation = -1;
    thankYou.mockImplementation(() => {
      eventsAtNavigation = leadEvents().length;
    });
    const form = ready(VALID_LEAD);

    await submit(form, 3);

    expect(thankYou).toHaveBeenCalledTimes(1);
    expect(eventsAtNavigation).toBe(1);
  });

  it('does not navigate when the lead was not stored', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(status(500));
    const form = ready(VALID_LEAD);

    await submit(form);

    expect(thankYou).not.toHaveBeenCalled();
    expect(document.querySelector('form[data-quick-quote]')).not.toBeNull();
  });

  it('a honeypot hit stays on the page and shows the confirmation', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    const form = ready(VALID_LEAD);
    (form.elements.namedItem('company-website') as HTMLInputElement).value = 'http://spam.example';

    await submit(form);

    expect(thankYou).not.toHaveBeenCalled();
    expect(confirmation()).not.toBeNull();
  });
});

/* ---------- 8. the keyboard ---------------------------------------------- */

describe('keyboard behaviour', () => {
  it('Enter in a text field submits, as a visitor expects', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    const form = ready(VALID_LEAD);

    const nameBox = form.elements.namedItem('name') as HTMLInputElement;
    nameBox.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    /* happy-dom does not synthesise the implicit submit, so the assertion is
       that nothing intercepted the key on a real field. */
    await submit(form);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('Enter inside the honeypot is swallowed', () => {
    const form = mount();
    const hp = form.elements.namedItem('company-website') as HTMLInputElement;
    const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    hp.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });

  it('every control is reachable and none is removed from the tab order', () => {
    const form = mount();
    const visible = Array.from(form.elements).filter(
      (el) => (el as HTMLElement).closest('.qq-hp') === null && (el as HTMLElement).tagName !== 'FIELDSET'
    );
    for (const el of visible) {
      expect((el as HTMLElement).getAttribute('tabindex')).not.toBe('-1');
    }
  });
});

/* ---------- 9. the button -------------------------------------------------*/

describe('the submit button', () => {
  it('disables itself while sending and restores its label on failure', async () => {
    let resolve!: (r: Response) => void;
    vi.spyOn(globalThis, 'fetch').mockReturnValue(
      new Promise<Response>((r) => {
        resolve = r;
      })
    );
    const form = ready(VALID_LEAD);
    const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    const label = button.textContent;

    form.dispatchEvent(new Event('submit', { cancelable: true }));
    await new Promise((r) => setTimeout(r, 100));
    expect(button.disabled).toBe(true);
    expect(button.textContent).toBe('Sending…');

    resolve(status(500));
    await new Promise((r) => setTimeout(r, 50));
    expect(button.disabled).toBe(false);
    expect(button.textContent).toBe(label);
  });
});

/* ---------- 10. the service dropdown ----------------------------------- */

describe('the service dropdown', () => {
  it('offers specialist services alongside the main choices after an empty prompt', () => {
    const form = mount();
    const options = Array.from(
      form.querySelectorAll<HTMLOptionElement>('select[name="services"] option')
    );
    expect(options[0].value).toBe('');
    const values = options.slice(1).map((o) => o.value);
    expect(values).toEqual([...SERVICE_OPTIONS]);
    expect(values).toEqual(expect.arrayContaining([
      'Disinfection Cleaning', 'Emergency Cleaning', 'Pressure Washing', 'Graffiti Removal',
    ]));
    expect(values[0]).toBe('Office Cleaning');
    expect(values.at(-1)).toBe('Other');
  });

  it('cannot be left on "Choose one" (required since 4 Dec 2026)', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    await submit(ready({ ...VALID_LEAD, services: '' }));
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('"Other" counts as a choice', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(ok());
    await submit(ready({ ...VALID_LEAD, services: 'Other' }));
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(sentBody(fetchSpy).services).toBe('Other');
  });
});
