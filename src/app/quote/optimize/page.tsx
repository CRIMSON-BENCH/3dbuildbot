import type { Metadata } from "next";
import { Container, Section } from "@/components/Card";
import { QuoteOptimizer } from "@/components/QuoteOptimizer";
import { webApplicationLd, howToLd, faqLd, jsonLdString } from "@crimson-bench/core/seo";

export const metadata: Metadata = {
  title: "Quote Optimizer — the cheapest, fastest way to make your part",
  description:
    "Upload one CAD file and 3DBuildBot instantly prices it across FDM, SLA, SLS, MJF and 5-axis CNC in every compatible material — then ranks the cheapest, fastest and best-value way to make it, with print-success odds and a cost-down advisor. US-made, instant, no sign-in.",
  alternates: { canonical: "https://www.3dbuildbot.com/quote/optimize" },
  openGraph: {
    title: "Quote Optimizer — every process priced at once",
    description: "One upload → the cheapest, fastest and best-value way to manufacture your part, ranked instantly.",
    url: "https://www.3dbuildbot.com/quote/optimize",
  },
};

const FAQ = [
  { question: "What does the optimizer do?", answer: "It takes the measured geometry of your part and prices it on every one of our five processes (FDM, SLA, SLS, MJF, 5-axis CNC) in every material that process supports — all at once — then ranks them so you can see the cheapest, fastest, and best overall option without re-quoting by hand." },
  { question: "How is the price calculated?", answer: "By the same deterministic quote engine the order flow uses: per-process setup, machine time, material cost, geometry complexity, finish, expedite and volume discounts. It is a real locked price, not an estimate." },
  { question: "Does my file get uploaded?", answer: "No. Your CAD file is parsed and priced entirely in your browser. Nothing is uploaded until you choose to order." },
  { question: "What is the print-success number?", answer: "A deterministic, explainable manufacturability score for each option — it weighs aspect ratio, overall section vs the material's minimum wall, part size, and process repeatability — so you don't pick a cheap option that won't build." },
  { question: "What is the cost-down advisor?", answer: "Concrete, priced ways to cut your bill — switch to the economy lead time, a cheaper compatible material or process, drop a premium finish, or hit a volume break — each showing exactly how much you save. No AI, no sign-in, no cost." },
];

const HOWTO = [
  { name: "Upload your CAD", text: "Drop an STL, STEP, OBJ or 3MF. It's measured in your browser — nothing is uploaded." },
  { name: "See every option ranked", text: "All five processes and every compatible material, priced instantly, with print-success odds." },
  { name: "Pick and save", text: "Take the cheapest, fastest or best-value pick, apply cost-down levers, then order it US-made." },
];

export default function QuoteOptimizerPage() {
  const ld = [
    webApplicationLd({
      name: "3DBuildBot Quote Optimizer",
      url: "https://www.3dbuildbot.com/quote/optimize",
      description: "Upload one CAD file and instantly compare the price, lead time and manufacturability of every 3D printing and CNC process + material, ranked cheapest / fastest / best value.",
      category: "BusinessApplication",
    }),
    howToLd({ name: "Find the best way to manufacture a part", steps: HOWTO }),
    faqLd(FAQ),
  ];
  return (
    <Section>
      <Container className="max-w-5xl">
        {ld.map((obj, i) => (
          <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(obj) }} />
        ))}

        <div className="mb-8">
          <div className="text-xs font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400 mb-2">Instant quoting</div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Quote Optimizer</h1>
          <p className="mt-2 text-slate-600 dark:text-slate-400 max-w-2xl">
            Upload once and see the cheapest, fastest and best-value way to make your part across all five
            processes and every compatible material — ranked instantly, with print-success odds and a cost-down
            advisor. The one-upload answer to &ldquo;what&rsquo;s the smartest way to manufacture this?&rdquo;
          </p>
        </div>

        <QuoteOptimizer />

        <div className="mt-12 grid md:grid-cols-3 gap-6">
          {HOWTO.map((s, i) => (
            <div key={s.name} className="rounded-xl border border-slate-200 dark:border-slate-800 p-5">
              <div className="text-brand-600 dark:text-brand-400 font-mono text-sm">{String(i + 1).padStart(2, "0")}</div>
              <div className="mt-1 font-semibold text-slate-900 dark:text-slate-100">{s.name}</div>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{s.text}</p>
            </div>
          ))}
        </div>

        <div className="mt-12">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 mb-4">FAQ</h2>
          <div className="space-y-4">
            {FAQ.map((f) => (
              <div key={f.question}>
                <div className="font-medium text-slate-900 dark:text-slate-100">{f.question}</div>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{f.answer}</p>
              </div>
            ))}
          </div>
        </div>
      </Container>
    </Section>
  );
}
