import type { Metadata } from "next";
import Link from "next/link";
import { Container, Section } from "@/components/Card";
import { GUARANTEE_HEADLINE, GUARANTEE_MIN_SCORE, GUARANTEE_TERMS } from "@/lib/print-guarantee";
import { listCatalogProducts } from "@/lib/catalog";
import { catalogPrintability } from "@/lib/printability";

export const metadata: Metadata = {
  title: "Print-Guaranteed — it prints to spec or we reprint it free | 3DBuildBot",
  description:
    "Every 3DBuildBot order at an 85%+ Print-Success score is Print-Guaranteed: it prints to the quoted geometry, material and tolerance, or we reprint it free. Backed by real mesh DFM + auto-repair, with the success score shown up front.",
  alternates: { canonical: "https://www.3dbuildbot.com/print-guaranteed" },
};

export default async function PrintGuaranteedPage() {
  const sample = await listCatalogProducts({ limit: 96 });
  const scored = sample.map((p) => catalogPrintability(p.model)).filter((x): x is NonNullable<typeof x> => x != null);
  const guaranteedCount = scored.filter((s) => s.guaranteed).length;
  const coveragePct = scored.length ? Math.round((guaranteedCount / scored.length) * 100) : 0;

  return (
    <Section>
      <Container className="max-w-3xl">
        <div className="text-xs font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400 mb-2">Print-Guaranteed</div>
        <h1 className="text-4xl font-semibold tracking-tight">{GUARANTEE_HEADLINE}</h1>
        <p className="mt-4 text-lg text-slate-600 dark:text-slate-400 leading-relaxed">
          Most shops make you gamble on whether your part will print. We don't. Every upload runs through the real mesh DFM analyzer and is auto-repaired where possible, and we show you a <strong>Print-Success score</strong> before you pay. At {GUARANTEE_MIN_SCORE}% or higher, your order is <strong>Print-Guaranteed</strong>. The score is on every design in the store too — so you know the odds before you even upload.
        </p>

        {scored.length > 0 && (
          <div className="mt-8 flex flex-wrap items-center gap-4 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/30 p-5">
            <div>
              <div className="text-3xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300">{coveragePct}%</div>
              <div className="text-xs text-slate-600 dark:text-slate-400">of store designs ship Print-Guaranteed</div>
            </div>
            <Link href="/store?guaranteed=1" className="ml-auto inline-flex items-center justify-center rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold px-4 py-2.5">Browse Print-Guaranteed designs →</Link>
          </div>
        )}

        <div className="mt-8 grid sm:grid-cols-3 gap-3">
          <Step n="1" title="Analyze" body="Real DFM on your geometry — thin walls, overhangs, non-manifold, trapped volume." />
          <Step n="2" title="Auto-repair" body="We fix what's repairable and flag what needs a design choice." />
          <Step n="3" title="Guarantee" body={`At ${GUARANTEE_MIN_SCORE}%+ success, it prints to spec or we reprint free.`} />
        </div>

        <div className="mt-10 space-y-6">
          {GUARANTEE_TERMS.map((t) => (
            <div key={t.heading}>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{t.heading}</h2>
              <p className="mt-1 text-slate-600 dark:text-slate-400 leading-relaxed">{t.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/quote" className="inline-flex items-center justify-center rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold px-5 py-3">Upload a part — see your score →</Link>
          <Link href="/tools/dfm" className="inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium px-5 py-3">Run the DFM check first</Link>
        </div>
      </Container>
    </Section>
  );
}

function Step({ n, title, body }: { n: string; title: string; body: string }) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
      <div className="text-xs font-mono text-brand-600 dark:text-brand-400">Step {n}</div>
      <div className="mt-1 font-semibold text-slate-900 dark:text-slate-100">{title}</div>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{body}</p>
    </div>
  );
}
