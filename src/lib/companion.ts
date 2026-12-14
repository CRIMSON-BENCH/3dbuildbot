// Native-app detection via the Capacitor WebView user-agent markers.
//
// The iOS and Android shells append a distinct token to the WebView UA
// (see capacitor.config.ts: ios.appendUserAgent / android.appendUserAgent).
// The iOS app runs as a FREE COMPANION — a viewer with no pricing, quote-pay,
// or purchase UI — to satisfy App Store Review Guideline 3.1.1. Android keeps
// the full commerce experience, and the normal web is untouched.
//
// This module is framework-agnostic (no React, no next/*) so it can be imported
// from middleware, server components, and the client alike.

export const IOS_COMPANION_UA = "3DBuildBotiOS";
export const ANDROID_APP_UA = "3DBuildBotAndroid";

export function isIOSCompanionUA(ua: string | null | undefined): boolean {
  return !!ua && ua.includes(IOS_COMPANION_UA);
}

export function isAndroidAppUA(ua: string | null | undefined): boolean {
  return !!ua && ua.includes(ANDROID_APP_UA);
}

// Commerce surfaces hidden from the iOS free-companion build. Page routes
// redirect to /companion; API routes return 403. Matched by prefix against the
// request pathname. Android and web never hit this gate.
export const COMMERCE_PAGE_PATTERNS: RegExp[] = [
  /^\/quote(\/|$)/,
  /^\/pricing(\/|$)/,
  /^\/checkout(\/|$)/,
  /^\/order(\/|$)/,
  /^\/store(\/|$)/,
  /^\/dashboard\/billing(\/|$)/,
  /^\/dashboard\/quotes(\/|$)/,
  /^\/dashboard\/orders(\/|$)/,
  /^\/dashboard\/creator(\/|$)/,
  /^\/tools\/vendor-compare(\/|$)/, // multi-vendor price arbitrage — pure pricing
];

export const COMMERCE_API_PATTERNS: RegExp[] = [
  /^\/api\/quote(\/|$)/,
  /^\/api\/orders(\/|$)/,
  /^\/api\/checkout(\/|$)/,
  /^\/api\/store\/[^/]+\/(checkout|print|access|download|file)(\/|$)/,
  /^\/api\/v1\/(quotes|orders)(\/|$)/,
];

export function matchesCommercePage(path: string): boolean {
  return COMMERCE_PAGE_PATTERNS.some((re) => re.test(path));
}

export function matchesCommerceApi(path: string): boolean {
  return COMMERCE_API_PATTERNS.some((re) => re.test(path));
}
