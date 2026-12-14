// Token economics for the 3DBuildBot wallet.
//
// DIGITAL STL-license downloads are unlocked by spending wallet tokens. This
// lets Apple IAP work with a FIXED catalog (a handful of token packs) instead
// of an impossible per-STL IAP product, while the store keeps arbitrary
// per-license USD prices. On iOS the wallet is topped up via Apple IAP
// (MobileTokenStore); on web/Android a license is still bought directly with
// Stripe. Both paths grant the same entitlement.
//
// Rate: 1 token = 1 cent (100 tokens = $1.00). So a license costs exactly its
// USD-cents in tokens — no precision lost versus the store's per-product
// prices. The pack token amounts + USD prices are the source of truth in the
// shared wallet config; they are mirrored here for display + validation and
// must match App Store Connect / Play product definitions.

export const TOKENS_PER_USD = 100; // 1 token = 1¢

/** Tokens required to unlock a license priced at `priceUsdCents`. */
export function licenseTokenCost(priceUsdCents: number): number {
  return Math.max(0, Math.round(priceUsdCents)); // 1 token = 1¢ → tokens === cents
}

export interface TokenPack {
  /** Fixed App Store / Play product id (MobileTokenStore productIds). */
  id: string;
  usd: number;
  tokens: number;
  label: string;
}

// Fixed IAP token packs for 3DBuildBot. Bigger packs carry a bulk bonus
// (tokens > usd×100). Report these to the shared wallet config owner.
// Par is tokens = usd × 100 (1 token = 1¢); bigger packs add a bulk bonus. Sized
// so the largest pack covers a top-tier commercial license (≈ $29 → 2,900) in a
// single purchase, with headroom.
export const TOKEN_PACKS: TokenPack[] = [
  { id: "com.threedbuildbot.app.tokens.small", usd: 4.99, tokens: 550, label: "Starter" },
  { id: "com.threedbuildbot.app.tokens.medium", usd: 14.99, tokens: 1750, label: "Maker" },
  { id: "com.threedbuildbot.app.tokens.large", usd: 39.99, tokens: 5000, label: "Studio" },
];

export const TOKEN_PACK_IDS: string[] = TOKEN_PACKS.map((p) => p.id);
