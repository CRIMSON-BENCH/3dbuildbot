"use client";
// AI-assisted creator listing drafter. Describe a design; Claude drafts a full §3.7 store listing
// (tagline, who-it's-for, what's-inside, outcomes, FAQ, keywords, suggested prices) ready to review,
// copy, and publish. Token-gated with a free deterministic template.
import { useState } from "react";
import Link from "next/link";
import { AiDisclaimer } from "./AiDisclaimer";

interface Draft {
  name: string; tagline: string; family: string;
  whoFor: string[]; whatsInside: string[]; outcomes: string[];
  faq: { question: string; answer: string }[]; keywords: string;
  suggestedPriceUsd: { personal: number; commercial: number };
}

export function CreatorListingDraft() {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("design");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const field = "w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm";

  async function run() {
    if (name.trim().length < 2) return;
    setBusy(true); setErr(null); setCopied(false);
    try {
      const r = await fetch("/api/creator/draft-listing", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, description: description || undefined, category }) });
      if (r.status === 402) { setErr("Out of tokens — the free template still drafts it; sign in and add tokens for the Claude-written version."); }
      const d = await r.json();
      if (d.ok) { setDraft(d.draft); setPreview(!!d.preview); }
      else if (!err) setErr(d.error || "Draft failed");
    } catch { setErr("Draft failed"); } finally { setBusy(false); }
  }

  function copyJson() {
    if (!draft) return;
    navigator.clipboard?.writeText(JSON.stringify(draft, null, 2)).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => {});
  }

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 h-fit">
        <label className="block text-xs"><span className="text-slate-500 font-mono uppercase tracking-widest">Design name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Snap-fit cable comb" className={`mt-1 ${field}`} />
        </label>
        <label className="block text-xs"><span className="text-slate-500 font-mono uppercase tracking-widest">What is it? (optional)</span>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="A few words on what it does, who it's for, key dimensions…" className={`mt-1 ${field}`} />
        </label>
        <label className="block text-xs"><span className="text-slate-500 font-mono uppercase tracking-widest">Type</span>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={`mt-1 ${field}`}>
            <option value="design">Single design</option>
            <option value="pack">Pack (multiple parts)</option>
            <option value="kit">Kit / system</option>
          </select>
        </label>
        <button onClick={run} disabled={busy} className="w-full rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-sm font-semibold py-2.5">{busy ? "Drafting…" : "Draft my listing →"}</button>
        {err && <div className="text-xs text-amber-700 dark:text-amber-300">{err}</div>}
      </div>

      <div>
        {draft ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-xs font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400">Draft listing {preview ? "· free template" : "· Claude"}</div>
              <button onClick={copyJson} className="text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline">{copied ? "Copied ✓" : "Copy JSON"}</button>
            </div>
            <div>
              <div className="text-lg font-semibold text-slate-900 dark:text-slate-100">{draft.name}</div>
              <div className="text-sm text-slate-600 dark:text-slate-400">{draft.tagline}</div>
              <div className="mt-1 text-[11px] font-mono text-slate-500">{draft.family} · from ${draft.suggestedPriceUsd?.personal ?? "—"} personal / ${draft.suggestedPriceUsd?.commercial ?? "—"} commercial</div>
            </div>
            <Section title="Who it's for" items={draft.whoFor} />
            <Section title="What's inside" items={draft.whatsInside} />
            <Section title="Outcomes" items={draft.outcomes} />
            {draft.faq?.length > 0 && (
              <div>
                <div className="text-xs font-mono uppercase tracking-widest text-slate-500 mb-1">FAQ</div>
                <div className="space-y-2">
                  {draft.faq.map((f, i) => <div key={i}><div className="text-sm font-medium">{f.question}</div><div className="text-sm text-slate-600 dark:text-slate-400">{f.answer}</div></div>)}
                </div>
              </div>
            )}
            <div className="text-[11px] font-mono text-slate-500">keywords: {draft.keywords}</div>
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
              <Link href="/dashboard/creator" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium">Review &amp; publish in the creator dashboard →</Link>
            </div>
            <AiDisclaimer />
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 h-full min-h-[280px] flex items-center justify-center text-sm text-slate-500 p-6 text-center">Describe your design — get a complete, ready-to-edit store listing.</div>
        )}
      </div>
    </div>
  );
}

function Section({ title, items }: { title: string; items?: string[] }) {
  if (!items?.length) return null;
  return (
    <div>
      <div className="text-xs font-mono uppercase tracking-widest text-slate-500 mb-1">{title}</div>
      <ul className="space-y-1">
        {items.map((it, i) => <li key={i} className="text-sm text-slate-700 dark:text-slate-300 flex gap-2"><span className="text-brand-500">·</span>{it}</li>)}
      </ul>
    </div>
  );
}
