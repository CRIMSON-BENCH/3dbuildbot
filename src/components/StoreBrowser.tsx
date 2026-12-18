"use client";
// Marketplace browse: faceted filters + natural-language AI search over the catalog, with a
// one-click "Print this now" on every card. Facets + search call /api/catalog-search, which runs
// the catalog seam (Supabase at scale, else the sample set) — so this UX wires to the full 520K
// automatically once the Supabase/Blob creds land, no code change. SSR-seeded for SEO.
import { useState } from "react";
import Link from "next/link";
import { useHaptics } from "@crimson-bench/core/mobile-ui";
import { PrintThisNow, type PrintModel } from "./PrintThisNow";
import { PrintabilityBadge } from "./PrintabilityBadge";
import type { Printability } from "@/lib/printability";

export interface SlimProduct {
  slug: string; name: string; tagline: string; family: string;
  fromCents: number; previewShape: string; creator: string | null; model: PrintModel | null;
  printability: Printability | null;
}

const SORTS = [
  { key: "relevance", label: "Relevance" },
  { key: "printability", label: "Printability" },
  { key: "name", label: "Name" },
  { key: "price-asc", label: "Price ↑" },
  { key: "price-desc", label: "Price ↓" },
];

export function StoreBrowser({ initial, families, initialGuaranteed = false }: { initial: SlimProduct[]; families: string[]; initialGuaranteed?: boolean }) {
  const seed = initialGuaranteed ? initial.filter((p) => p.printability?.guaranteed) : initial;
  const [products, setProducts] = useState<SlimProduct[]>(seed);
  const [total, setTotal] = useState<number>(seed.length);
  const [q, setQ] = useState("");
  const [family, setFamily] = useState<string | null>(null);
  const [freeOnly, setFreeOnly] = useState(false);
  const [creatorOnly, setCreatorOnly] = useState(false);
  const [guaranteedOnly, setGuaranteedOnly] = useState(initialGuaranteed);
  const [sort, setSort] = useState("relevance");
  const [busy, setBusy] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const haptics = useHaptics(); // native tap on search/apply (no-op on web)

  async function run(opts: { ai?: boolean } = {}) {
    setBusy(true); setAiNote(null);
    haptics.light();
    try {
      const r = await fetch("/api/catalog-search", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          q: q.trim() || undefined, family: family || undefined,
          freeOnly: freeOnly || undefined, creatorOnly: creatorOnly || undefined,
          guaranteedOnly: guaranteedOnly || undefined,
          sort, limit: 48, ai: opts.ai || undefined,
        }),
      });
      const d = await r.json();
      if (d.ok) {
        setProducts(d.products); setTotal(d.total);
        if (opts.ai) setAiNote(d.aiPreview ? "AI search (free preview — sign in + tokens for Claude-ranked results)" : "AI-ranked by Claude");
      }
    } catch { /* keep current */ } finally { setBusy(false); }
  }

  function toggleFamily(f: string) { setFamily((cur) => (cur === f ? null : f)); }

  return (
    <div>
      {/* Search */}
      <form onSubmit={(e) => { e.preventDefault(); run({ ai: true }); }} className="flex flex-col sm:flex-row gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Describe what you need — e.g. “a vented enclosure for a Pi that I can sell”"
          className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-2.5 text-sm"
        />
        <div className="flex gap-2">
          <button type="submit" disabled={busy} className="rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-sm font-semibold px-4 py-2.5 whitespace-nowrap">{busy ? "Searching…" : "AI search"}</button>
          <button type="button" onClick={() => run()} disabled={busy} className="rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium px-4 py-2.5">Filter</button>
        </div>
      </form>
      {aiNote && <div className="mt-2 text-[11px] text-brand-600 dark:text-brand-400 font-mono">{aiNote}</div>}

      {/* Facets */}
      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
        {families.map((f) => (
          <button key={f} onClick={() => { toggleFamily(f); }} className={`rounded-full px-3 py-1 border capitalize ${family === f ? "border-brand-500 bg-brand-500/15 text-brand-700 dark:text-brand-300" : "border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-brand-400"}`}>{f}</button>
        ))}
        <label className="ml-1 inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400"><input type="checkbox" checked={freeOnly} onChange={(e) => setFreeOnly(e.target.checked)} /> Free tier</label>
        <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400"><input type="checkbox" checked={creatorOnly} onChange={(e) => setCreatorOnly(e.target.checked)} /> Creator designs</label>
        <label className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-medium"><input type="checkbox" checked={guaranteedOnly} onChange={(e) => setGuaranteedOnly(e.target.checked)} /> Print-Guaranteed</label>
        <select value={sort} onChange={(e) => setSort(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1 text-xs">
          {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
        </select>
        <button onClick={() => run()} disabled={busy} className="rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-3 py-1 font-medium">Apply</button>
        <span className="text-slate-400 ml-auto">{total} result{total === 1 ? "" : "s"}</span>
      </div>

      {/* Grid */}
      <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {products.map((p) => (
          <div key={p.slug} className="flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 p-5 hover:border-brand-500 transition-colors">
            {p.creator && <div className="mb-1 text-[10px] font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400">Creator · {p.creator}</div>}
            <Link href={`/store/${p.slug}`} className="font-semibold text-slate-900 dark:text-slate-100 hover:text-brand-600">{p.name}</Link>
            {p.printability && <div className="mt-1.5"><PrintabilityBadge printability={p.printability} as="span" /></div>}
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 line-clamp-3 flex-1">{p.tagline}</p>
            <div className="mt-3 flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-brand-600 dark:text-brand-400">{p.fromCents === 0 ? "Free + commercial" : `from $${(p.fromCents / 100).toFixed(2)}`}</span>
              <PrintThisNow slug={p.slug} model={p.model} />
            </div>
          </div>
        ))}
      </div>

      {products.length === 0 && !busy && (
        <div className="mt-10 text-center text-sm text-slate-500">No designs match. Try a broader search or clear the filters.</div>
      )}
    </div>
  );
}
