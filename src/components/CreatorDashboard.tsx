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
  const [listing, setListing] = useState(false);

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
          No listings yet. Submit a design — name, price, license and file — and we publish it to the store and route payouts to your connected Stripe account.
        </p>
        {!listing ? (
          <button onClick={() => setListing(true)} className={`mt-3 ${primary}`}>List a design</button>
        ) : (
          <ListingForm primary={primary} onCancel={() => setListing(false)} />
        )}
      </div>

      {err && <div className="rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 px-3 py-2 text-xs text-red-700 dark:text-red-300">{err}</div>}
    </div>
  );
}

function ListingForm({ primary, onCancel }: { primary: string; onCancel: () => void }) {
  const [title, setTitle] = useState("");
  const [priceUsd, setPriceUsd] = useState(9);
  const [license, setLicense] = useState<"personal" | "commercial" | "editorial">("personal");
  const [fileUrl, setFileUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "ok" | "err">("idle");
  const [msg, setMsg] = useState<string | null>(null);

  const field = "mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm";
  const label = "block text-xs";
  const labelSpan = "text-slate-500 font-mono uppercase tracking-widest";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("busy"); setMsg(null);
    try {
      const r = await fetch("/api/creator/listing", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title, priceUsd, license, fileUrl: fileUrl || undefined, notes: notes || undefined }),
      });
      if (r.status === 401) { window.location.href = "/sign-in?redirect_url=/dashboard/creator"; return; }
      if (!r.ok) throw new Error((await r.json()).error || "submit failed");
      setState("ok");
    } catch (e) {
      setState("err");
      setMsg(e instanceof Error ? e.message : "submit failed");
    }
  }

  if (state === "ok") {
    return (
      <div className="mt-3 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2 text-sm text-emerald-800 dark:text-emerald-200">
        ✓ Submitted — we'll review your design and have it live in the store within one business day.
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-3 space-y-3">
      <div className="grid sm:grid-cols-2 gap-3">
        <label className={label}>
          <span className={labelSpan}>Design name</span>
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Parametric cable clip" className={field} />
        </label>
        <label className={label}>
          <span className={labelSpan}>Price (USD)</span>
          <input required type="number" min={0} step="0.01" value={priceUsd} onChange={(e) => setPriceUsd(Math.max(0, Number(e.target.value)))} className={field} />
        </label>
        <label className={label}>
          <span className={labelSpan}>License</span>
          <select value={license} onChange={(e) => setLicense(e.target.value as typeof license)} className={field}>
            <option value="personal">Personal use</option>
            <option value="commercial">Commercial</option>
            <option value="editorial">Editorial</option>
          </select>
        </label>
        <label className={label}>
          <span className={labelSpan}>File link (optional)</span>
          <input type="url" value={fileUrl} onChange={(e) => setFileUrl(e.target.value)} placeholder="https://… (STL / STEP / ZIP)" className={field} />
        </label>
      </div>
      <label className={label}>
        <span className={labelSpan}>Notes (optional)</span>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Materials, print settings, variants…" className={field} />
      </label>
      <div className="flex gap-2">
        <button type="submit" disabled={state === "busy"} className={primary}>{state === "busy" ? "Submitting…" : "Submit for listing"}</button>
        <button type="button" onClick={onCancel} className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-sm font-medium">Cancel</button>
      </div>
      {state === "err" && <div className="text-xs text-red-600">{msg}</div>}
    </form>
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
