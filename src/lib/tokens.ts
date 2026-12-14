// Token economics for the 3DBuildBot wallet.
//
// DIGITAL STL-license downloads are unlocked by spending WALLET TOKENS. This
// lets Apple IAP work with a FIXED catalog (a handful of token packs) instead
// of an impossible per-STL IAP product, while the store keeps arbitrary
// per-license USD prices. On iOS the wallet is topped up via Apple IAP
// (MobileTokenStore); on web/Android a license is still bought directly with
// Stripe. Both paths grant the same entitlement.
//
// Rate: 1 token = 1 cent (100 tokens = $1.00). So a license costs exactly its
// USD-cents in tokens — no precision lost versus the store's per-product prices.
//
// The token-pack PRODUCT IDS are the shared source of truth in
// @crimson-bench/core/mobile-iap (CB_IAP_APPS["3db"] + productIdsForApp("3db") =
// com.threedbuildbot.app.tokens.{small,medium,large}). The USD price + tokens
// GRANTED per pack live in App Store Connect + the shared wallet config (filled
// by the config owner). Proposed 3db amounts: small $4.99 → 550, medium
// $14.99 → 1,750, large $39.99 → 5,000 (bulk bonus; the largest covers a
// top-tier ~$29 commercial license in one purchase).

export const TOKENS_PER_USD = 100; // 1 token = 1¢

/** Tokens required to unlock a license priced at `priceUsdCents`. */
export function licenseTokenCost(priceUsdCents: number): number {
  return Math.max(0, Math.round(priceUsdCents)); // 1 token = 1¢ → tokens === cents
}
