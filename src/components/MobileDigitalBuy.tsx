"use client";
// Apple In-App Purchase entry for DIGITAL downloads (STL / design-file licenses)
// on iOS. Apple Guideline 3.1.1 requires IAP — not Stripe — for digital goods
// unlocked in the app, so the catalog store's paid-license purchase swaps to
// this flow under the iOS UA (see StoreBuyPanel). Physical print-on-demand and
// the quote → order flow keep using Stripe and are unaffected.
//
// Uses the shared `<MobileTokenStore appId="3db" …/>` from
// `@crimson-bench/core/mobile-iap` (native CbStoreKit bridge under mobile/ios/),
// the same pattern as PolySim PR CRIMSON-BENCH/PolySimOS#24.
//
// NOTE (mother-verified via Vercel): this import needs @crimson-bench/core
// ^0.4.0, which cannot be installed in this session (no GitHub Packages token),
// so it is not locally type-checked/built. The exact MobileTokenStore prop
// surface is reconciled against the published 0.4.0 package on the Vercel build.
import { MobileTokenStore } from "@crimson-bench/core/mobile-iap";

interface License {
  id: string;
  name: string;
  priceUsdCents: number;
  terms: string;
}

export function MobileDigitalBuy({ slug, licenses }: { slug: string; licenses: License[] }) {
  return (
    <MobileTokenStore
      appId="3db"
      // The design-file license is the purchasable digital product; map each
      // license to its App Store product id via the shared store config.
      productId={`store:${slug}`}
      products={licenses.map((l) => ({ id: l.id, name: l.name, priceUsdCents: l.priceUsdCents, terms: l.terms }))}
      // On a completed App Store purchase the native bridge grants the
      // entitlement; refresh so the panel flips to the gated download.
      onPurchased={() => window.location.reload()}
    />
  );
}
