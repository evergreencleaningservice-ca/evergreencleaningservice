/**
 * The Google Ads conversion on /thank-you/ (5 Dec 2026): sent once per stored
 * lead, never for a reload, a bookmark or a direct visit, and never off the
 * site's own hostnames.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ADS_LEAD_SEND_TO, sendAdsLeadConversion } from '../src/lib/ads-conversion';
import { applyThankYouConfirmation, markLeadConfirmed } from '../src/lib/confirmation';

const fakeWindow = (hostname: string, gtag?: (...a: unknown[]) => void) =>
  ({ location: { hostname }, gtag }) as unknown as Window & { gtag?: (...a: unknown[]) => void };

beforeEach(() => {
  sessionStorage.clear();
});

describe('the thank-you conversion', () => {
  it('is the account and label the client supplied', () => {
    expect(ADS_LEAD_SEND_TO).toBe('AW-18472921801/gu9jCLqh74sdEMnVyehE');
  });

  it('is sent once for a genuine arrival, and not again on reload', () => {
    const gtag = vi.fn();
    const win = fakeWindow('www.evergreencleaningservice.ca', gtag);
    markLeadConfirmed('quick-quote');

    expect(sendAdsLeadConversion(applyThankYouConfirmation(), win)).toBe(true);
    expect(sendAdsLeadConversion(applyThankYouConfirmation(), win)).toBe(false);

    expect(gtag).toHaveBeenCalledTimes(1);
    expect(gtag).toHaveBeenCalledWith('event', 'conversion', { send_to: ADS_LEAD_SEND_TO });
  });

  it('is not sent for a direct visit', () => {
    const gtag = vi.fn();
    expect(sendAdsLeadConversion(applyThankYouConfirmation(), fakeWindow('www.evergreencleaningservice.ca', gtag))).toBe(false);
    expect(gtag).not.toHaveBeenCalled();
  });

  it('is not sent from a dev server or a preview URL', () => {
    const gtag = vi.fn();
    markLeadConfirmed('quick-quote');
    expect(sendAdsLeadConversion(applyThankYouConfirmation(), fakeWindow('localhost', gtag))).toBe(false);
    expect(gtag).not.toHaveBeenCalled();
  });

  it('does nothing when the tag has not defined gtag', () => {
    markLeadConfirmed('quick-quote');
    expect(sendAdsLeadConversion(applyThankYouConfirmation(), fakeWindow('www.evergreencleaningservice.ca'))).toBe(false);
  });
});
