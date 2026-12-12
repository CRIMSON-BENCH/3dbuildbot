"use client";
// Multi-vendor instant price arbitrage UI. Pick a process/material/size/quantity and (optionally)
// require US-made or ITAR-eligible routing; see every eligible 3DBuildBot fulfillment route ranked
// by price, with best-value and fastest called out. All prices from the live quote engine.
import { useEffect, useState } from "react";
import Link from "next/link";
import { MATERIALS } from "@/data/materials";

const PROCS = [
  { key: "fdm", name: "FDM" },
  { key: "sla", name: "SLA" },
  { key: "sls", name: "SLS" },
  { key: "mjf", name: "MJF" },
  { key: "cnc-machining", name: "CNC" },
];
const SIZES = [
  { label: "Small", volumeCm3: 8, bboxMm: { x: 40, y: 25, z: 12 } },
  { label: "Medium", volumeCm3: 40, bboxMm: { x: 90, y: 60, z: 25 } },
  { label: "Large", volumeCm3: 120, bboxMm: { x: 160, y: 110, z: 45 } },
];
const codeFor = (p: string) => (p === "fdm" ? "FDM" : p === "sls" ? "SLS" : p === "sla" ? "SLA" : p === "mjf" ? "MJF" : "CNC-5");

interface Opt { routeId: string; name: string; kind: string; usMade: boolean; itarEligible: boolean; unitPriceCents: number; totalPriceCents: number; leadTimeDays: string; note: string; savingsPct: number }
interface Res { ok: boolean; base: { unitPriceCents: number; leadTimeDays: string; compatible: boolean; reason?: string }; options: Opt[]; bestValueId?: string; fastestId?: string }

export function VendorCompare() {
  const [process, setProcess] = useState("fdm");
  const [sizeIdx, setSizeIdx] = useState(1);
  const [qty, setQty] = useState(25);
  const [itar, setItar] = useState(false);
  const [usOnly, setUsOnly] = useState(false);
  const mats = MATERIALS.filter((m) => (m.processes as readonly string[]).includes(codeFor(process)));
  const [material, setMaterial] = useState(mats[0]?.slug ?? "");
  const [res, setRes] = useState<Res | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!mats.some((m) => m.slug === material)) setMaterial(mats[0]?.slug ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [process]);

  useEffect(() => {
    let cancel = false;
    async function run() {
      if (!material) return;
      setBusy(true);
      const size = SIZES[sizeIdx];
      try {
        const r = await fetch("/api/quote/vendors", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ volumeCm3: size.volumeCm3, bboxMm: size.bboxMm, process, material, quantity: qty, itarRequired: itar, usOnly }),
        });
        const d = await r.json();
        if (!cancel) setRes(d);
      } finally {
        if (!cancel) setBusy(false);
      }
    }
    run();
    return () => { cancel = true; };
  }, [process, material, sizeIdx, qty, itar, usOnly]);

  const fieldCls = "rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm";

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-lg">
      {/* Controls */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <div className="text-xs font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400 mb-2">Process</div>
          <div className="grid grid-cols-5 gap-1">
            {PROCS.map((p) => (
              <button key={p.key} onClick={() => setProcess(p.key)} className={`p-2 rounded-lg text-xs font-medium ${process === p.key ? "bg-brand-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"}`}>{p.name}</button>
            ))}
          </div>
        </div>
        <div>
          <div className="text-xs font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400 mb-2">Material</div>
          <select value={material} onChange={(e) => setMaterial(e.target.value)} className={`w-full ${fieldCls}`}>
            {mats.map((m) => <option key={m.slug} value={m.slug}>{m.name}{m.itarEligible ? " · ITAR" : ""}</option>)}
          </select>
        </div>
        <div>
          <div className="text-xs font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400 mb-2">Reference size</div>
          <div className="grid grid-cols-3 gap-1">
            {SIZES.map((s, i) => (
              <button key={s.label} onClick={() => setSizeIdx(i)} className={`p-2 rounded-lg text-xs font-medium ${sizeIdx === i ? "bg-brand-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"}`}>{s.label}<span className="block text-[9px] opacity-70 font-mono">{s.volumeCm3}cm³</span></button>
            ))}
          </div>
        </div>
        <div>
          <div className="text-xs font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400 mb-2">Quantity</div>
          <input type="number" min={1} max={50000} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value)))} className={`w-full ${fieldCls} font-mono`} />
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-xs">
        <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400"><input type="checkbox" checked={usOnly} onChange={(e) => setUsOnly(e.target.checked)} /> US-made only</label>
        <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400"><input type="checkbox" checked={itar} onChange={(e) => setItar(e.target.checked)} /> ITAR / controlled data</label>
      </div>

      {/* Results */}
      <div className="mt-6">
        {busy && <div className="text-xs text-slate-500">Comparing routes…</div>}
        {res && !res.base.compatible && <div className="rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 px-3 py-2 text-xs text-red-700 dark:text-red-300">{res.base.reason || "This material isn't offered on that process."}</div>}
        {res && res.base.compatible && res.options.length === 0 && <div className="text-xs text-slate-500">No routes match those filters — relax US-made / ITAR, or pick another process.</div>}
        {res && res.options.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-mono uppercase tracking-widest text-slate-500">
                  <th className="py-2 pr-3">Route</th>
                  <th className="py-2 px-3 text-right">Unit</th>
                  <th className="py-2 px-3 text-right">Total ×{qty}</th>
                  <th className="py-2 px-3 text-right">Lead</th>
                  <th className="py-2 pl-3">Flags</th>
                </tr>
              </thead>
              <tbody>
                {res.options.map((o) => (
                  <tr key={o.routeId} className="border-t border-slate-100 dark:border-slate-800 align-top">
                    <td className="py-2 pr-3">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-slate-900 dark:text-slate-100">{o.name}</span>
                        {o.routeId === res.bestValueId && <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">Best value</span>}
                        {o.routeId === res.fastestId && o.routeId !== res.bestValueId && <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-brand-100 dark:bg-brand-950/50 text-brand-700 dark:text-brand-300">Fastest</span>}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{o.note}</div>
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">${(o.unitPriceCents / 100).toFixed(2)}{o.savingsPct > 0 && <span className="block text-[10px] text-emerald-600 dark:text-emerald-400">−{o.savingsPct}%</span>}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">${(o.totalPriceCents / 100).toFixed(2)}</td>
                    <td className="py-2 px-3 text-right font-mono text-slate-500">{o.leadTimeDays}</td>
                    <td className="py-2 pl-3 text-[10px] font-mono">
                      <span className={o.usMade ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400"}>{o.usMade ? "US-made" : "offshore"}</span>
                      {o.itarEligible && <span className="ml-1.5 text-red-500">ITAR</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-4 flex items-center justify-between gap-2">
              <p className="text-[11px] text-slate-500">Routes across 3DBuildBot's own US + partner network. Prices from the live engine; your actual part is priced on its real geometry.</p>
              <Link href="/quote" className="inline-flex items-center justify-center rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold px-3 py-1.5 whitespace-nowrap">Quote your part →</Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
