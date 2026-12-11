import type { Metadata } from "next";
import { Container, Section } from "@/components/Card";
import { TextTo3DTool } from "@/components/TextTo3DTool";
import { AiDisclaimer } from "@/components/AiDisclaimer";
import { webApplicationLd, howToLd, faqLd, jsonLdString } from "@crimson-bench/core/seo";

export const metadata: Metadata = {
  title: "Text to 3D — describe a part, get a printable STL",
  description:
    "Describe a part in plain English and 3DBuildBot's AI designs a real, parametric 3D model you can preview, download as STL, and quote instantly for FDM, SLS, SLA, MJF, or CNC.",
  alternates: { canonical: "https://www.3dbuildbot.com/tools/text-to-3d" },
  openGraph: {
    title: "Text to 3D — describe a part, get a printable STL",
    description: "Plain-English part → parametric model → downloadable STL → instant quote.",
    url: "https://www.3dbuildbot.com/tools/text-to-3d",
  },
};

const FAQ = [
  { question: "How does text-to-3D work?", answer: "You describe the part in plain English. Claude designs it as a parametric constructive-solid-geometry spec — primitives added and subtracted in millimeters — which we render to a real, watertight STL you can download and print." },
  { question: "Is it free?", answer: "Everyone gets a free preview. The full Claude-designed part is a token-gated AI feature: sign in and spend prepaid tokens to generate it. Free tools never run paid AI." },
  { question: "Can I order the part I generate?", answer: "Yes. Every generated model gets an instant quote from the same engine as uploaded CAD — pick a process and material and order in US-made FDM, SLS, SLA, MJF, or 5-axis CNC." },
  { question: "What file do I get?", answer: "A binary STL in millimeters, ready for any slicer or for upload back into an instant quote." },
];

const HOWTO = [
  { name: "Describe the part", text: "Type what you need — dimensions, holes, mounting features — in a sentence or two." },
  { name: "Generate", text: "Claude designs a parametric model and renders it to a real STL you can orbit live." },
  { name: "Download or quote", text: "Download the STL, or get an instant price for FDM, SLS, SLA, MJF, or CNC." },
];

export default function TextTo3DPage() {
  const ld = [
    webApplicationLd({
      name: "3DBuildBot Text-to-3D",
      url: "https://www.3dbuildbot.com/tools/text-to-3d",
      description: "AI that turns a plain-English description into a printable, quotable 3D model (STL).",
      category: "DesignApplication",
    }),
    howToLd({ name: "Generate a 3D model from text", steps: HOWTO }),
    faqLd(FAQ),
  ];
  return (
    <Section>
      <Container className="max-w-5xl">
        {ld.map((obj, i) => (
          <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(obj) }} />
        ))}

        <div className="mb-8">
          <div className="text-xs font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400 mb-2">AI tool</div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Text to 3D</h1>
          <p className="mt-2 text-slate-600 dark:text-slate-400 max-w-2xl">
            Describe a part in plain English — Claude designs it as a real parametric model, renders a printable STL
            you can orbit live, and prices it instantly. From idea to US-made part without opening CAD.
          </p>
        </div>

        <TextTo3DTool />
        <AiDisclaimer className="mt-3" />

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
