"use client";

// Formula-reference solver page: the governing equation, what it's for, and how to
// apply it, plus a done-for-you path (instant quote, or a hand-run within 24h).
import { SolverShell } from "./SolverShell";
import Link from "next/link";
import type { SolverMeta } from "@/data/solvers";

export function GenericSolverStub({ solver }: { solver: SolverMeta }) {
  const catLabel: Record<SolverMeta["category"], string> = {
    mechanics: "Mechanics", thermal: "Thermal", fluid: "Fluid Dynamics",
    machining: "Machining", math: "Math + GD&T", electrical: "Electrical",
    materials: "Materials",
  };
  return (
    <SolverShell title={solver.name} category={catLabel[solver.category]} formula={solver.formula}>
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="text-xs font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400 mb-2">Overview</div>
        <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{solver.short}</p>

        <div className="mt-6 rounded-lg bg-slate-50 dark:bg-slate-950 p-4">
          <div className="text-xs font-mono uppercase tracking-widest text-slate-500 mb-2">Governing formula</div>
          <div className="font-mono text-sm text-slate-800 dark:text-slate-200">{solver.formula}</div>
        </div>

        <div className="mt-6">
          <div className="text-xs font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400 mb-2">How to apply it</div>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Substitute your own values into the equation above in consistent SI units, then solve for the unknown. Keep units aligned (N, mm, MPa) so the result lands in the units you expect, and sanity-check against a known case before you commit it to a drawing.
          </p>
        </div>

        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          <Link href="/quote" className="inline-flex items-center justify-center rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold px-4 py-2.5">
            Upload a CAD file for an instant quote →
          </Link>
          <Link href="/contact" className="inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium px-4 py-2.5">
            Have us run it for you
          </Link>
        </div>
      </div>

      <div className="mt-6 text-xs text-slate-500">
        Send your inputs and we'll return the worked calculation against your part within one business day.
      </div>
    </SolverShell>
  );
}
