"use client";
// Apple In-App Purchase entry for DIGITAL downloads (STL / design-file licenses)
// on iOS. Apple Guideline 3.1.1 requires IAP — not Stripe — for digital goods
// unlocked in the app, so the catalog store's paid-license purchase swaps to
// this flow under the iOS UA (see StoreBuyPanel). Physical print-on-demand and
// the quote → order flow keep using Stripe and are unaffected.
//
// The real purchase UI is the shared `<MobileTokenStore appId="3db" …/>` from
// `@crimson-bench/core/mobile-iap` (the native CbStoreKit bridge lives under
// mobile/ios/), wired exactly like PolySim PR CRIMSON-BENCH/PolySimOS#24. That
// import needs @crimson-bench/core ^0.4.0, which can't be installed in this
// session (no registry token), so it is wired in the follow-up commit and
// build-verified on Vercel. This placeholder renders the license + price so the
// panel is coherent until the shared store component is swapped in.

interface License {
  id: string;
  name: string;
  priceUsdCents: number;
  terms: string;
}

export function MobileDigitalBuy({ licenses }: { slug: string; licenses: License[] }) {
  const lic = licenses[0];
  return (
    <div>
      {lic && <div className="text-3xl font-bold text-slate-900 dark:text-slate-100">${(lic.priceUsdCents / 100).toFixed(2)}</div>}
      <div className="mt-3 space-y-2">
        {licenses.map((l) => (
          <div key={l.id} className="rounded-lg border border-slate-200 dark:border-slate-700 p-2.5">
            <span className="text-sm font-medium text-slate-900 dark:text-slate-100">{l.name} — ${(l.priceUsdCents / 100).toFixed(2)}</span>
            <span className="block text-xs text-slate-500 dark:text-slate-400">{l.terms}</span>
          </div>
        ))}
      </div>
      <button
        type="button"
        className="mt-3 w-full rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold py-3"
      >
        Buy in the App Store
      </button>
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
        Digital downloads are purchased securely through the App Store. Your files unlock here right after purchase.
      </p>
    </div>
  );
}
