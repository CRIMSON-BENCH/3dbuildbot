// Server-side funnel analytics via Vercel Analytics.
//
// Events only, never PII — plan / kind / amount, never emails or names (privacy canon).
// Wrapped so a tracking failure can never break the request it measures. In local/dev or
// when Analytics isn't configured, @vercel/analytics/server is a no-op, so this is safe to
// call unconditionally from route handlers and webhooks.
import { track } from "@vercel/analytics/server";

type EventProps = Record<string, string | number | boolean>;

export async function trackEvent(event: string, props?: EventProps): Promise<void> {
  try {
    await track(event, props);
  } catch {
    /* analytics must never break the funnel it measures */
  }
}
