"use client";
// Instant Quote Optimizer — upload once, see the cheapest / fastest / best-value way to make the
// part across ALL 5 processes and every compatible material, ranked, with per-option print-success
// and a cost-down advisor on the pick. Runs fully in the browser (the file never leaves it) over the
// same deterministic price engine the order flow uses.
import { useState, useRef, useEffect, useMemo } from "react";
import Link from "next/link";
import { ThreeViewer } from "./ThreeViewer";
import { Badge } from "./Card";
import { CostDownAdvisor } from "./CostDownAdvisor";
import { parseCad, type ParsedCad } from "@/lib/cad-parse";
import { optimizeQuote, type OptimizerOption } from "@/lib/quote-optimizer";
import { formatUSD } from "@/lib/quote-engine";

const TIERS = [1, 5, 25, 100, 500];

function bandTone(band: OptimizerOption["successBand"]) {
  return band === "high"
    ? "text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/50"
    : band === "medium"
      ? "text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/50"
      : "text-red-700 dark:text-red-300 bg-red-100 dark:bg-red-950/50";
}

function WinnerCard({ title, accent, opt, selected, onSelect }: { title: string; accent: string; opt: OptimizerOption | null; selected: boolean; onSelect: () => void }) {
  if (!opt) return null;
  return (
    <button
      onClick={onSelect}
      className={`text-left rounded-xl border p-4 transition-colors ${selected ? "border-brand-500 ring-2 ring-brand-500/30" : "border-slate-200 dark:border-slate-800 hover:border-brand-400"} bg-white dark:bg-slate-900`}
    >
      <div className={`text-[10px] font-mono uppercase tracking-widest ${accent}`}>{title}</div>
      <div className="mt-1 text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">{formatUSD(opt.totalPriceCents)}</div>
      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">{formatUSD(opt.unitPriceCents)}/part · {opt.leadTimeDays}</div>
      <div className="mt-2 text-sm font-medium text-slate-900 dark:text-slate-100">{opt.processShort}</div>
      <div className="text-xs text-slate-500 dark:text-slate-400">{opt.materialShort}{opt.itarEligible ? " · ITAR" : ""}</div>
      <div className={`mt-2 inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded-full ${bandTone(opt.successBand)}`}>✓ {opt.successScore}% print-success</div>
    </button>
  );
}

export function QuoteOptimizer() {
  const [file, setFile] = useState<File | null>(null);
  const [parsed, setParsed] = useState<ParsedCad | null>(null);
  const [qty, setQty] = useState(1);
  const [itarOnly, setItarOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const result = useMemo(() => {
    if (!parsed || !parsed.isReal) return null;
    return optimizeQuote({ volumeCm3: parsed.volumeCm3, bboxMm: parsed.bboxMm, triangleCount: parsed.triangleCount, quantity: qty, itarOnly });
  }, [parsed, qty, itarOnly]);

  // Default the selection to the best-value winner whenever the result changes.
  useEffect(() => {
    if (result?.bestValue) setSelectedKey(`${result.bestValue.processSlug}|${result.bestValue.materialSlug}`);
    else setSelectedKey(null);
  }, [result]);

  const selected = useMemo(() => {
    if (!result) return null;
    return result.options.find((o) => `${o.processSlug}|${o.materialSlug}` === selectedKey) ?? result.bestValue;
  }, [result, selectedKey]);

  async function handleFile(f: File) {
    setBusy(true);
    setNote("Parsing geometry…");
    setFile(f);
    try {
      const p = await parseCad(f);
      setParsed(p);
      setNote(p.isReal
        ? `Parsed via ${p.parser.toUpperCase()} · ${p.triangleCount.toLocaleString()} tris · ${p.volumeCm3.toFixed(2)} cm³`
        : `Can't measure ${(p.filename.split(".").pop() || "this file").toUpperCase()} in-browser — upload STEP, STL, OBJ or 3MF.`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xl shadow-brand-500/5">
      <div className="grid lg:grid-cols-2 gap-0">
        {/* Left: upload + controls */}
        <div className="p-6 sm:p-8 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <div>
              <div className="text-xs font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400">Step 1</div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Upload CAD</h3>
            </div>
            <Badge tone="green">Files never leave your browser</Badge>
          </div>

          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]); }}
            className={`block cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition-colors ${parsed ? "border-brand-500 bg-brand-50/40 dark:bg-brand-950/20" : "border-slate-300 dark:border-slate-700 hover:border-brand-500 hover:bg-brand-50/30 dark:hover:bg-brand-950/10"}`}
          >
            <input ref={inputRef} type="file" className="hidden" accept=".stl,.step,.stp,.iges,.igs,.3mf,.x_t,.x_b,.catpart,.sldprt,.ipt,.jt,.obj" onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />
            {parsed ? (
              <div>
                <div className="inline-flex items-center gap-2 text-sm font-mono text-slate-900 dark:text-slate-100">
                  <svg className="w-4 h-4 text-brand-600" viewBox="0 0 20 20" fill="currentColor"><path d="M9 2l6 6-6 6V2z" /></svg>
                  {parsed.filename}
                </div>
                <div className="text-xs text-slate-500 mt-1 font-mono">{note}</div>
              </div>
            ) : (
              <div>
                <svg className="mx-auto w-8 h-8 text-slate-400 mb-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M12 3v14m-6-6l6-6 6 6M4 21h16" /></svg>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">Drop your CAD file or click to browse</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono">.stl · .obj · .step · .stp · .3mf</div>
                <div className="text-[10px] text-slate-500 mt-2">Parsed in-browser · zero upload until you order</div>
              </div>
            )}
          </label>

          <div className="mt-6 space-y-4">
            <div>
              <div className="text-xs font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400 mb-2">Step 2 — Quantity</div>
              <div className="grid grid-cols-5 gap-1">
                {TIERS.map((n) => (
                  <button key={n} onClick={() => setQty(n)} className={`p-2 rounded-lg text-xs font-medium ${qty === n ? "bg-brand-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"}`}>×{n}</button>
                ))}
              </div>
              <input type="number" min={1} max={50000} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value)))} className="mt-2 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm text-center font-mono" placeholder="Or custom qty" />
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              <input type="checkbox" checked={itarOnly} onChange={(e) => setItarOnly(e.target.checked)} className="rounded border-slate-300 dark:border-slate-700" />
              ITAR-eligible materials only (defense / controlled work)
            </label>
          </div>

          {parsed?.isReal && (
            <div className="mt-6">
              <ThreeViewer file={file} fallbackShape="gear" height={220} />
            </div>
          )}
        </div>

        {/* Right: ranked results */}
        <div className="p-6 sm:p-8 bg-slate-50 dark:bg-slate-950">
          <div className="mb-4">
            <div className="text-xs font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400">The best way to make this part</div>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Every process, priced at once</h3>
          </div>

          {!parsed && (
            <div className="text-xs text-slate-500 dark:text-slate-500 font-mono leading-relaxed">
              → Upload a CAD file and 3DBuildBot prices it across FDM, SLA, SLS, MJF and 5-axis CNC in every compatible material — instantly — then ranks the cheapest, fastest and best overall.
            </div>
          )}

          {parsed && !parsed.isReal && (
            <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-200">
              We can&rsquo;t measure this file type in the browser. Upload a <strong>STEP, STL, OBJ or 3MF</strong> to optimize instantly.
            </div>
          )}

          {busy && (
            <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 flex items-center gap-3">
              <div className="w-4 h-4 rounded-full border-2 border-brand-500 border-t-transparent animate-spin" />
              <div className="text-xs text-slate-700 dark:text-slate-300">Parsing + pricing every option…</div>
            </div>
          )}

          {result && result.count === 0 && (
            <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-200">
              No compatible option under these filters. Turn off the ITAR-only filter to see every process.
            </div>
          )}

          {result && result.count > 0 && (
            <div className="space-y-4 animate-fade-in">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <WinnerCard title="Best value" accent="text-brand-600 dark:text-brand-400" opt={result.bestValue} selected={selected === result.bestValue} onSelect={() => result.bestValue && setSelectedKey(`${result.bestValue.processSlug}|${result.bestValue.materialSlug}`)} />
                <WinnerCard title="Cheapest" accent="text-emerald-600 dark:text-emerald-400" opt={result.cheapest} selected={selected === result.cheapest} onSelect={() => result.cheapest && setSelectedKey(`${result.cheapest.processSlug}|${result.cheapest.materialSlug}`)} />
                <WinnerCard title="Fastest" accent="text-cyan-600 dark:text-cyan-400" opt={result.fastest} selected={selected === result.fastest} onSelect={() => result.fastest && setSelectedKey(`${result.fastest.processSlug}|${result.fastest.materialSlug}`)} />
              </div>

              {selected && (
                <CostDownAdvisor
                  input={{ volumeCm3: parsed!.volumeCm3, bboxMm: parsed!.bboxMm, triangleCount: parsed!.triangleCount, processSlug: selected.processSlug, materialSlug: selected.materialSlug, quantity: qty }}
                />
              )}

              <details className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <summary className="cursor-pointer px-3 py-2 text-xs font-mono uppercase tracking-widest text-slate-500">All {result.count} options (best value first)</summary>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-slate-500 border-b border-slate-200 dark:border-slate-800">
                        <th className="px-3 py-2 font-medium">Process</th>
                        <th className="px-3 py-2 font-medium">Material</th>
                        <th className="px-3 py-2 font-medium text-right">Unit</th>
                        <th className="px-3 py-2 font-medium text-right">Total</th>
                        <th className="px-3 py-2 font-medium">Lead</th>
                        <th className="px-3 py-2 font-medium text-right">Success</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.options.map((o) => {
                        const key = `${o.processSlug}|${o.materialSlug}`;
                        return (
                          <tr key={key} onClick={() => setSelectedKey(key)} className={`cursor-pointer border-b border-slate-100 dark:border-slate-800 last:border-0 ${selected && `${selected.processSlug}|${selected.materialSlug}` === key ? "bg-brand-50 dark:bg-brand-950/30" : "hover:bg-slate-50 dark:hover:bg-slate-800/50"}`}>
                            <td className="px-3 py-2 font-medium text-slate-900 dark:text-slate-100">{o.processShort}{o.tags.length > 0 && <span className="ml-1 text-[9px] font-mono text-brand-600 dark:text-brand-400">{o.tags[0]}</span>}</td>
                            <td className="px-3 py-2 text-slate-600 dark:text-slate-400">{o.materialShort}{o.itarEligible ? " ·ITAR" : ""}</td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums">{formatUSD(o.unitPriceCents)}</td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">{formatUSD(o.totalPriceCents)}</td>
                            <td className="px-3 py-2 font-mono text-slate-600 dark:text-slate-400">{o.leadTimeDays}</td>
                            <td className="px-3 py-2 text-right"><span className={`inline-block px-1.5 py-0.5 rounded-full text-[10px] font-mono ${bandTone(o.successBand)}`}>{o.successScore}%</span></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </details>

              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="text-[11px] text-slate-500 dark:text-slate-500 font-mono">Deterministic price engine · locked for 30 days on order</div>
                <Link href="/quote" className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium">Order this part →</Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
