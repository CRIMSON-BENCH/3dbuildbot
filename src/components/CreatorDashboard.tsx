"use client";
// Creator marketplace dashboard: Stripe Connect onboarding + status + earnings.
import { useEffect, useState } from "react";

interface Status {
  ok: boolean;
  connected: boolean;
  chargesEnabled?: boolean;
  payoutsEnabled?: boolean;
  detailsSubmitted?: boolean;
  demo?: boolean;
  feePct: number;
}

export function CreatorDashboard() {
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/connect/status")
      .then((r) => r.json())
      .then((d: Status) => setStatus(d))
      .catch(() => setErr("Could not load creator status."));
  }, []);

  async function onboard() {
    setBusy(true); setErr(null);
    try {
      const r = await fetch("/api/connect/onboard", { method: "POST" });
      if (r.status === 401) { window.location.href = "/sign-in?redirect_url=/dashboard/creator"; return; }
      const d = await r.json();
      if (!d.ok) throw new Error(d.error || "Onboarding failed");
      window.location.href = d.url;
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  if (!status) return <div className="h-40 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />;

  const creatorShare = Math.round((1 - status.feePct) * 100);
  const card = "rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5";
  const primary = "rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-sm font-semibold px-4 py-2.5";

  return (
    <div className="space-y-5">
      {!status.connected ? (
        <div className={card}>
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">Become a seller</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Onboard with Stripe to list designs and get paid. You keep <strong>{creatorShare}%</strong> of every sale; 3DBuildBot keeps {Math.round(status.feePct * 100)}%. Print-on-demand orders of your designs earn you a royalty too.
          </p>
          <button onClick={onboard} disabled={busy} className={`mt-4 ${primary}`}>{busy ? "Starting…" : "Start creator onboarding"}</button>
        </div>
      ) : (
        <div className={card}>
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">Payouts</h2>
            {status.demo && <span className="text-[10px] font-mono uppercase tracking-widest px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">demo</span>}
          </div>
          <div className="mt-3 grid grid-cols-3 gap-3 text-center">
            <Stat label="Charges" ok={!!status.chargesEnabled} />
            <Stat label="Payouts" ok={!!status.payoutsEnabled} />
            <Stat label="Details" ok={!!status.detailsSubmitted} />
          </div>
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">You keep <strong>{creatorShare}%</strong> of each sale. Payouts land in your connected Stripe account automatically.</p>
          {!status.payoutsEnabled && !status.demo && (
            <button onClick={onboard} disabled={busy} className={`mt-3 ${primary}`}>{busy ? "…" : "Finish onboarding"}</button>
          )}
        </div>
      )}

      <div className={card}>
        <h2 className="font-semibold text-slate-900 dark:text-slate-100">Your listings</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          No listings yet. Design uploads (name, price, license, files) publish straight to the store and are paid out via Connect.
        </p>
        <button disabled className="mt-3 rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-sm font-medium opacity-60 cursor-not-allowed">List a design — coming soon</button>
      </div>

      {err && <div className="rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 px-3 py-2 text-xs text-red-700 dark:text-red-300">{err}</div>}
    </div>
  );
}

function Stat({ label, ok }: { label: string; ok: boolean }) {
  return (
    <div className="rounded-lg bg-slate-50 dark:bg-slate-800/50 p-2.5">
      <div className="text-[10px] font-mono uppercase tracking-widest text-slate-500">{label}</div>
      <div className={`mt-0.5 text-sm font-semibold ${ok ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400"}`}>{ok ? "Enabled" : "Pending"}</div>
    </div>
  );
}
