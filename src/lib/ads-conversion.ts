/**
 * The Google Ads conversion "Submit lead form (LP)" for AW-18472921801, sent
 * from /thank-you/ (5 Dec 2026, at the client's request).
 *
 * The client's snippet fires `gtag('event', 'conversion', …)` on every load of
 * the page. Sent that way a reload, a back-button return, a bookmark or a
 * direct visit would each count as a lead. So it is sent only when the page
 * consumed the one-time marker that `lead-submit.ts` writes after a lead is
 * actually stored (`src/lib/confirmation.ts`): one stored lead, one
 * conversion.
 *
 * It goes through the global `gtag` the head tag defines
 * (src/components/GoogleAdsTag.astro), and only on `site.analyticsHosts`,
 * the same guard as the tag's `config`.
 *
 * This is a different Ads account from the one the GTM container reports
 * `lead_form_submission` to, so the two do not count the same lead twice.
 */
import { site } from '../data/site';
import type { Confirmation } from './confirmation';

export const ADS_LEAD_SEND_TO = `${site.googleAdsId}/gu9jCLqh74sdEMnVyehE`;

type Gtag = (...args: unknown[]) => void;

export function sendAdsLeadConversion(
  confirmation: Confirmation | null,
  win: Window & { gtag?: Gtag } = window,
): boolean {
  if (!confirmation) return false;
  if (!(site.analyticsHosts as readonly string[]).includes(win.location.hostname)) return false;
  if (typeof win.gtag !== 'function') return false;
  win.gtag('event', 'conversion', { send_to: ADS_LEAD_SEND_TO });
  return true;
}
