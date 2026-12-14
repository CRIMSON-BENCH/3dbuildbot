"use client";
// Buy / download panel for a catalog product. Fetches the current user's entitlement from
// /api/store/[slug]/access, then shows either a license picker + Buy, or a gated Download that
// resolves to a short-lived signed URL.
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { acknowledgementText } from "@crimson-bench/core/legal";
import { useIsIOSCompanion } from "@/lib/useIsIOSCompanion";

// Digital license purchases use Apple IAP on iOS (Guideline 3.1.1). Client-only.
const MobileDigitalBuy = dynamic(() => import("./MobileDigitalBuy").then((m) => m.MobileDigitalBuy), { ssr: false });

interface License { id: string; name: string; priceUsdCents: number; terms: string; tokenCost: number }
interface Access { ok: boolean; signedIn: boolean; entitled: boolean; licenses: License[]; tokenBalance: number | null }

// Per-purchase clickwrap copy (operative, from the shared legal layer).
const ACK = acknowledgementText({ appName: "3DBuildBot", context: "purchase" });

export function StoreBuyPanel({ slug }: { slug: string }) {
  const [access, setAccess] = useState<Access | null>(null);
  const [licenseId, setLicenseId] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [printQuote, setPrintQuote] = useState<{ total: string; lead: string; creator: string | null } | null>(null);
  const isIOS = useIsIOSCompanion();

  useEffect(() => {
    fetch(`/api/store/${slug}/access`)
      .then((r) => r.json())
      .then((d: Access) => { if (d.ok) { setAccess(d); setLicenseId(d.licenses[0]?.id ?? ""); } })
      .catch(() => setErr("Could not load pricing."));
  }, [slug]);

  async function buy() {
    setBusy(true); setErr(null);
    try {
      const r = await fetch(`/api/store/${slug}/checkout`, {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ license: licenseId, acknowledged: agreed }),
      });
      if (r.status === 401) { window.location.href = `/sign-in?redirect_url=${encodeURIComponent(`/store/${slug}`)}`; return; }
      const d = await r.json();
      if (!d.ok) throw new Error(d.error || "Checkout failed");
      window.location.href = d.url;
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  async function printIt() {
    setPrinting(true); setErr(null); setPrintQuote(null);
    try {
      const r = await fetch(`/api/store/${slug}/print`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({}) });
      const d = await r.json();
      if (!d.ok) throw new Error(d.error || "Could not price a print.");
      setPrintQuote({ total: `$${(d.total_cents / 100).toFixed(2)}`, lead: d.lead, creator: d.creator });
    } catch (e) { setErr((e as Error).message); } finally { setPrinting(false); }
  }

  async function download() {
    setBusy(true); setErr(null);
    try {
      const r = await fetch(`/api/store/${slug}/download`, { method: "POST" });
      const d = await r.json();
      if (!d.ok) throw new Error(d.error || "Download failed");
      window.location.href = d.url;
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  const shell = "rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm";
  if (!access) return <div className={shell}><div className="h-28 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" /></div>;

  const lic = access.licenses.find((l) => l.id === licenseId) ?? access.licenses[0];
  const primary = "w-full rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-sm font-semibold py-3";

  if (access.entitled) {
    return (
      <div className={shell}>
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 mb-3">
          <span className="h-2 w-2 rounded-full bg-emerald-500" /> You own this
        </div>
        <button onClick={download} disabled={busy} className={primary}>{busy ? "Preparing…" : "Download files"}</button>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Secure link, valid for 5 minutes.</p>
        {err && <div className="mt-3 text-xs text-red-600 dark:text-red-400">{err}</div>}
      </div>
    );
  }

  return (
    <div className={shell}>
      {isIOS ? (
        // iOS: digital downloads are a digital good → Apple IAP (token packs),
        // not Stripe. Unlock a license by spending wallet tokens.
        <MobileDigitalBuy slug={slug} licenses={access.licenses} tokenBalance={access.tokenBalance} onUnlocked={() => window.location.reload()} />
      ) : (
        <>
          <div className="text-3xl font-bold text-slate-900 dark:text-slate-100">${(lic.priceUsdCents / 100).toFixed(2)}</div>
          <div className="mt-3 space-y-2">
            {access.licenses.map((l) => (
              <label key={l.id} className={`flex items-start gap-2 rounded-lg border p-2.5 cursor-pointer ${licenseId === l.id ? "border-brand-500 bg-brand-50/50 dark:bg-brand-950/20" : "border-slate-200 dark:border-slate-700"}`}>
                <input type="radio" name="license" value={l.id} checked={licenseId === l.id} onChange={() => setLicenseId(l.id)} className="mt-0.5" />
                <span>
                  <span className="text-sm font-medium text-slate-900 dark:text-slate-100">{l.name} — ${(l.priceUsdCents / 100).toFixed(2)}</span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">{l.terms}</span>
                </span>
              </label>
            ))}
          </div>
          {access.signedIn && (
            <label className="mt-4 flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400">
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5" />
              <span>{ACK} <a href="/terms" className="underline">Terms</a> · <a href="/refunds" className="underline">Refund Policy</a></span>
            </label>
          )}
          <button onClick={buy} disabled={busy || (access.signedIn && !agreed)} className={`mt-3 ${primary}`}>
            {busy ? "…" : access.signedIn ? "Buy & download" : "Sign in to buy"}
          </button>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Instant digital download. Files are served over a secure, expiring link after purchase.</p>
        </>
      )}

      <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
        <div className="text-xs text-slate-500 dark:text-slate-400 mb-2">Don&apos;t have a printer?</div>
        <button onClick={printIt} disabled={printing} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm font-medium hover:border-brand-500 disabled:opacity-60">
          {printing ? "Pricing print…" : "Print & ship it"}
        </button>
        {printQuote && (
          <div className="mt-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 px-3 py-2 text-sm text-emerald-800 dark:text-emerald-300">
            <strong>{printQuote.total}</strong> printed in FDM/PLA, lead {printQuote.lead}. <a href="/quote" className="underline">Order →</a>
            {printQuote.creator && <div className="text-xs mt-0.5">Supports the creator {printQuote.creator}.</div>}
          </div>
        )}
      </div>
      {err && <div className="mt-3 text-xs text-red-600 dark:text-red-400">{err}</div>}
    </div>
  );
}
