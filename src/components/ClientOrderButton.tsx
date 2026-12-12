"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

interface DfmIssue { level: string; text: string }

export function ClientOrderButton({ quoteId }: { quoteId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [dfm, setDfm] = useState<{ summary: string; issues: DfmIssue[] } | null>(null);

  async function order(dfmAck: boolean) {
    setBusy(true);
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ quoteId, dfmAck }),
    });
    const data = await res.json();
    setBusy(false);
    if (res.status === 409 && data.error === "dfm_approval_required") { setDfm(data.dfm); return; }
    if (data.ok) {
      if (data.checkoutUrl) window.location.href = data.checkoutUrl;
      else router.push(`/dashboard/orders/${data.order.id}`);
    } else {
      alert(data.error || "Order failed");
    }
  }

  if (dfm) {
    return (
      <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 text-left max-w-xs">
        <div className="text-xs font-semibold text-amber-800 dark:text-amber-200">DFM review — {dfm.issues.length} issue{dfm.issues.length > 1 ? "s" : ""} found</div>
        {dfm.summary && <p className="mt-1 text-[11px] text-slate-700 dark:text-slate-300">{dfm.summary}</p>}
        <ul className="mt-1.5 space-y-1">
          {dfm.issues.map((i, idx) => (
            <li key={idx} className="text-[11px] flex items-start gap-1.5">
              <span className={i.level === "error" ? "text-red-500" : "text-amber-500"}>{i.level === "error" ? "✕" : "⚠"}</span>
              <span className="text-slate-700 dark:text-slate-300">{i.text}</span>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex gap-2">
          <button onClick={() => order(true)} disabled={busy} className="text-[11px] font-medium px-2.5 py-1 rounded-md bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white">{busy ? "…" : "Approve & continue"}</button>
          <button onClick={() => setDfm(null)} disabled={busy} className="text-[11px] px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700">Cancel</button>
        </div>
      </div>
    );
  }

  return (
    <button onClick={() => order(false)} disabled={busy} className="text-xs font-medium px-3 py-1.5 rounded-md bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white">
      {busy ? "…" : "Order"}
    </button>
  );
}
