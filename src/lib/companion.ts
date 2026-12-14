// Native-app detection via the Capacitor WebView user-agent markers.
//
// The iOS and Android shells append a distinct token to the WebView UA
// (see capacitor.config.ts: ios.appendUserAgent / android.appendUserAgent).
//
// Payment policy (App Store Review Guideline 3.1.1 / 3.1.3):
//   • PHYSICAL goods — printed + shipped parts (the instant-quote → order flow,
//     print-on-demand) — may be sold in-app with Stripe. Apple does NOT allow
//     IAP for physical goods, so these run the normal Stripe flow on iOS, same
//     as web and Android.
//   • DIGITAL goods — downloadable model files / STLs sold as digital downloads
//     (the catalog store's paid license → gated download) — MUST use Apple IAP
//     on iOS, not Stripe. The store buy panel swaps to the IAP flow under the
//     iOS UA; the Stripe digital-license checkout API is blocked there as a
//     backstop.
// Android and the normal web are never gated — full Stripe commerce.
//
// Framework-agnostic (no React, no next/*) so it can be imported from
// middleware, server components, and the client alike.

export const IOS_COMPANION_UA = "3DBuildBotiOS";
export const ANDROID_APP_UA = "3DBuildBotAndroid";

export function isIOSCompanionUA(ua: string | null | undefined): boolean {
  return !!ua && ua.includes(IOS_COMPANION_UA);
}

export function isAndroidAppUA(ua: string | null | undefined): boolean {
  return !!ua && ua.includes(ANDROID_APP_UA);
}

// Digital-goods Stripe purchase endpoints that must NOT be reachable under the
// iOS UA (Apple requires IAP for digital downloads). Matched by prefix against
// the request pathname. The store buy panel already swaps to the IAP flow on
// iOS; this is the server-side backstop. Physical endpoints (/api/quote,
// /api/orders, /api/store/*/print, …) are intentionally NOT listed.
export const DIGITAL_CHECKOUT_API_PATTERNS: RegExp[] = [
  /^\/api\/store\/[^/]+\/checkout(\/|$)/, // paid digital-license Stripe checkout
  /^\/api\/checkout\/subscription(\/|$)/, // recurring digital plan (no live UI today; backstop)
];

export function matchesDigitalCheckoutApi(path: string): boolean {
  return DIGITAL_CHECKOUT_API_PATTERNS.some((re) => re.test(path));
}
