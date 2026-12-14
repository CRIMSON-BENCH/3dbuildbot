"use client";
// Apple IAP path for DIGITAL downloads (STL / design-file licenses) on iOS.
// Apple requires IAP (not Stripe) for digital goods, and the IAP catalog is
// FIXED — you can't mint a product per STL. So digital licenses are unlocked by
// spending WALLET TOKENS: the user tops up the wallet with a fixed set of token
// packs via Apple IAP (the shared MobileTokenStore), then spends tokens to
// unlock a license (POST /api/store/[slug]/unlock → grants the entitlement →
// the panel flips to the gated download). Physical print-on-demand and the
// quote → order flow keep using Stripe and are unaffected; web/Android buy a
// license directly with Stripe.
//
// Token packs are bought with the shared <MobileTokenStore appId="3db" …/> from
// `@crimson-bench/core/mobile-iap` (native CbStoreKit bridge under mobile/ios/),
// the PolySim PR #24 pattern. That import needs @crimson-bench/core ^0.4.0,
// which can't be installed in this session (no registry token), so this file is
// build-verified on Vercel; the token-spend unlock below builds locally.
import { useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { MobileTokenStore, productIdsForApp } from "@crimson-bench/core/mobile-iap";

// 3db's fixed token-pack product ids, from the shared IAP config (not hardcoded).
const TOKEN_PACK_IDS = productIdsForApp("3db").filter((id) => id.includes(".tokens."));

export interface MobileLicense {
  id: string;
  name: string;
  priceUsdCents: number;
  terms: string;
  tokenCost: number;
}

export function MobileDigitalBuy({
  slug,
  licenses,
  tokenBalance,
  onUnlocked,
}: {
  slug: string;
  licenses: MobileLicense[];
  tokenBalance: number | null;
  onUnlocked: () => void;
}) {
  const { getToken } = useAuth();
  const lic = licenses[0];
  const cost = lic?.tokenCost ?? 0;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const enough = tokenBalance != null && tokenBalance >= cost;

  async function unlock() {
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch(`/api/store/${slug}/unlock`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ license: lic?.id }),
      });
      if (r.status === 401) {
        window.location.href = `/sign-in?redirect_url=${encodeURIComponent(`/store/${slug}`)}`;
        return;
      }
      const d = await r.json();
      if (!d.ok) {
        throw new Error(
          d.error === "need_tokens"
            ? `Need ${d.needed} tokens — you have ${d.balance}. Add a token pack below.`
            : d.error === "wallet_unavailable"
              ? "Token wallet isn't available yet."
              : d.error || "Unlock failed",
        );
      }
      onUnlocked();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {lic && (
        <>
          <div className="text-3xl font-bold text-slate-900 dark:text-slate-100">{cost.toLocaleString()} tokens</div>
          <div className="text-xs text-slate-500 dark:text-slate-400">${(lic.priceUsdCents / 100).toFixed(2)} value · {lic.name}</div>
        </>
      )}
      {tokenBalance != null && (
        <div className="mt-2 text-xs text-slate-600 dark:text-slate-400">Your balance: <strong>{tokenBalance.toLocaleString()}</strong> tokens</div>
      )}
      <button
        onClick={unlock}
        disabled={busy || !enough}
        className="mt-3 w-full rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-sm font-semibold py-3"
      >
        {busy ? "Unlocking…" : `Unlock for ${cost.toLocaleString()} tokens`}
      </button>

      {!enough && (
        <div className="mt-3 rounded-lg border border-slate-200 dark:border-slate-700 p-3">
          <div className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Add tokens</div>
          <MobileTokenStore
            appId="3db"
            getToken={getToken}
            productIds={TOKEN_PACK_IDS}
            fallback={<p className="text-xs text-slate-500 dark:text-slate-400">Open the 3DBuildBot app to buy a token pack, then unlock instantly.</p>}
            // A completed App Store purchase credits the wallet; refresh so the
            // new balance enables the unlock button.
            onCredited={() => window.location.reload()}
          />
        </div>
      )}

      {err && <div className="mt-3 text-xs text-red-600 dark:text-red-400">{err}</div>}
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Digital downloads unlock with wallet tokens, topped up securely through the App Store.</p>
    </div>
  );
}
