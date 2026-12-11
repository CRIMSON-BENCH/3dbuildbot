import type { Metadata } from "next";
import Link from "next/link";
import { Container, Section } from "@/components/Card";
import { PrintCheckTool } from "@/components/PrintCheckTool";
import { PRINTERS } from "@/data/printers";
import { webApplicationLd, faqLd, jsonLdString } from "@crimson-bench/core/seo";

export const metadata: Metadata = {
  title: "Will it print on my printer? — 3D models that actually print",
  description:
    "Describe a part, pick your printer, and get a go/no-go — with a file checked for manifold geometry, wall thickness, and your printer's tolerances, then auto-repaired. Models that print right the first time.",
  alternates: { canonical: "https://www.3dbuildbot.com/tools/print-check" },
  openGraph: { title: "Will it print on my printer?", description: "AI 3D models, validated against your exact printer — go/no-go + a fixed file.", url: "https://www.3dbuildbot.com/tools/print-check" },
};

const FAQ = [
  { question: "What does “print-guaranteed” mean?", answer: "Every model is validated before you can download it: the mesh is watertight (manifold), walls meet your printer's minimum thickness, holes survive its tolerance, and the part fits the build volume. If something's off, we auto-repair it — and if we can't, we tell you instead of handing you a file that fails." },
  { question: "How is this different from other AI 3D tools?", answer: "Most AI 3D generators ship meshes that fail slicer checks — non-manifold edges, paper-thin walls, holes that close up. We run the checks and the repairs up front, against your specific printer, so the STL actually prints." },
  { question: "Which printers are supported?", answer: "FDM (Prusa MK4/XL, Bambu X1 Carbon, Ender 3) and resin (Formlabs Form 4), plus a conservative generic FDM profile. Each uses that machine's real wall, tolerance, and build-volume limits." },
  { question: "Is it free?", answer: "You get a free deterministic preview. The full Claude-designed model is a token-gated AI feature — free tools never run paid AI. The validation and repair are always free." },
];

export default function Page() {
  const printers = PRINTERS.map((p) => ({ slug: p.slug, name: p.name }));
  const ld = [
    webApplicationLd({ name: "3DBuildBot Print-Check", url: "https://www.3dbuildbot.com/tools/print-check", description: "Validate and auto-repair AI-generated 3D models against a specific printer before download.", category: "DesignApplication" }),
    faqLd(FAQ),
  ];
  return (
    <Section>
      <Container className="max-w-5xl">
        {ld.map((o, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(o) }} />)}
        <div className="mb-8">
          <div className="text-xs font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400 mb-2">Print-Guaranteed</div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Will it print on <span className="text-brand-600 dark:text-brand-400">my printer?</span></h1>
          <p className="mt-2 text-slate-600 dark:text-slate-400 max-w-2xl">
            Describe a part and pick your printer. We generate it, then check the mesh is watertight, the walls are thick enough, the holes survive your printer&apos;s tolerance, and it fits the bed — auto-repairing what we can. You only download a file that actually prints.
          </p>
        </div>

        <PrintCheckTool printers={printers} />

        <div className="mt-10">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-3">Print-ready for your machine</h2>
          <div className="flex flex-wrap gap-2">
            {PRINTERS.map((p) => (
              <Link key={p.slug} href={`/print-ready/${p.slug}`} className="text-sm rounded-full border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-slate-700 dark:text-slate-300 hover:border-brand-500">{p.name}</Link>
            ))}
          </div>
        </div>

        <div className="mt-10">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">FAQ</h2>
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
