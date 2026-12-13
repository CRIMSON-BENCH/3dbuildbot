import type { Metadata } from "next";
import Link from "next/link";
import { Container, Section } from "@/components/Card";

export const metadata: Metadata = {
  title: "Generative manufacturing — idea to a printed part, one loop | 3DBuildBot",
  description:
    "Describe it, photograph it, or remix it; we generate a printable model, prove it with real DFM and a Print-Success guarantee, price it instantly across five processes, and make it on a US/ITAR-filtered network. One loop, no CAD seat required.",
  alternates: { canonical: "https://www.3dbuildbot.com/generative-manufacturing" },
};

const STAGES = [
  {
    n: "1",
    title: "Generate",
    body: "Start from a sentence, a photo, or a catalog model. Text becomes a real parametric STL; a photo is reverse-engineered into a printable part; any model can be remixed to your spec.",
    href: "/quote",
    cta: "Start from an idea",
  },
  {
    n: "2",
    title: "Prove it",
    body: "Real mesh DFM runs on the geometry — walls, overhangs, manifold, trapped volume — and auto-repairs what it can. You get a Print-Success score before you pay, and at 85%+ it's Print-Guaranteed.",
    href: "/print-guaranteed",
    cta: "See the guarantee",
  },
  {
    n: "3",
    title: "Price it",
    body: "An instant, locked price across FDM, SLA, SLS, MJF and CNC — from the real geometry, with the cost drivers shown and held for 30 days.",
    href: "/quote",
    cta: "Get a quote",
  },
  {
    n: "4",
    title: "Make it",
    body: "The order routes to a US-based, ITAR-filterable network with capacity-aware lead times. Place it over the site, the API, or an AI agent — a human always confirms payment.",
    href: "/agent-commerce",
    cta: "How agents order",
  },
];

export default function GenerativeManufacturingPage() {
  return (
    <Section>
      <Container className="max-w-4xl">
        <div className="text-xs font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400 mb-2">Generative manufacturing</div>
        <h1 className="text-4xl font-semibold tracking-tight">Describe it. We make it.</h1>
        <p className="mt-4 text-lg text-slate-600 dark:text-slate-400 leading-relaxed">
          One loop from idea to a part in your hands — no CAD seat, no quote haggling, no gamble on whether it prints. Generate a model, prove it, price it, and make it, all in the same place.
        </p>

        <ol className="mt-10 space-y-4">
          {STAGES.map((s) => (
            <li key={s.n} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex gap-4">
              <div className="shrink-0 h-9 w-9 rounded-full bg-brand-600 text-white grid place-items-center font-semibold">{s.n}</div>
              <div className="min-w-0">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{s.title}</h2>
                <p className="mt-1 text-slate-600 dark:text-slate-400 leading-relaxed">{s.body}</p>
                <Link href={s.href} className="mt-2 inline-block text-sm font-medium text-brand-600 dark:text-brand-400 hover:underline">{s.cta} →</Link>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/quote" className="inline-flex items-center justify-center rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold px-6 py-3">Start the loop — upload or describe a part →</Link>
          <Link href="/store" className="inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium px-6 py-3">Or remix a catalog model</Link>
        </div>
      </Container>
    </Section>
  );
}
