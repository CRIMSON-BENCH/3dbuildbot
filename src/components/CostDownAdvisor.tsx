"use client";
// Deterministic "quote negotiator": concrete, priced ways to cut the current quote. Pure math over
// the same quote engine (no AI, no spend, no sign-in), so it's free and instant. Optionally wires a
// one-click apply callback so the host can re-price the change.
import { useMemo } from "react";
import { costDownLevers, type CostDownInput, type CostLever } from "@/lib/quote-optimizer";
import { formatUSD } from "@/lib/quote-engine";

export function CostDownAdvisor({
  input,
  onApply,
  className = "",
}: {
  input: CostDownInput;
  onApply?: (apply: CostLever["apply"]) => void;
  className?: string;
}) {
  const levers = useMemo(() => costDownLevers(input), [input]);
  if (levers.length === 0) {
    return (
      <div className={`rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/20 p-3 text-xs text-emerald-800 dark:text-emerald-200 ${className}`}>
        ✓ This is already the most cost-effective setup for your part and quantity.
      </div>
    );
  }
  return (
    <div className={`rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 ${className}`}>
      <div className="text-[10px] font-mono uppercase tracking-widest text-slate-500 mb-2">
        Cost-down advisor · {levers.length} way{levers.length > 1 ? "s" : ""} to save
      </div>
      <ul className="space-y-2">
        {levers.map((l) => {
          const perUnit = l.id === "volume";
          return (
            <li key={l.id} className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-2 last:border-0 last:pb-0">
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{l.label}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{l.detail}</div>
                <div className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
                  {perUnit
                    ? `Save ${formatUSD(l.savedCents)}/part (−${l.savedPct}%) · ${formatUSD(l.newUnitCents)}/part`
                    : `Save ${formatUSD(l.savedCents)} (−${l.savedPct}%) · new total ${formatUSD(l.newTotalCents)}`}
                </div>
              </div>
              {onApply && (
                <button
                  type="button"
                  onClick={() => onApply(l.apply)}
                  className="shrink-0 px-2.5 py-1 rounded-md text-[11px] font-medium border border-brand-300 dark:border-brand-700 text-brand-700 dark:text-brand-300 hover:bg-brand-50 dark:hover:bg-brand-950/40"
                >
                  Apply
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <div className="mt-2 text-[10px] text-slate-400 font-mono">Deterministic — computed from the live price engine, not an estimate.</div>
    </div>
  );
}
