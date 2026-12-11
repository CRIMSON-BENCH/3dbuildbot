import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Container, Section } from "@/components/Card";
import { PrintCheckTool } from "@/components/PrintCheckTool";
import { PRINTERS, getPrinter } from "@/data/printers";
import { webApplicationLd, faqLd, breadcrumbLd, jsonLdString } from "@crimson-bench/core/seo";

// One real page per printer — its genuine specs are the unique data point (SEO playbook §5).
export function generateStaticParams() {
  return PRINTERS.map((p) => ({ printer: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ printer: string }> }): Promise<Metadata> {
  const { printer } = await params;
  const p = getPrinter(printer);
  if (!p) return {};
  const bv = `${p.buildVolumeMm.x}×${p.buildVolumeMm.y}×${p.buildVolumeMm.z}mm`;
  return {
    title: `Print-ready STL for the ${p.name} — models that actually print`,
    description: `Generate AI 3D models validated for the ${p.name}: watertight mesh, ${p.minWallMm}mm walls, ±${p.toleranceMm}mm tolerance, inside its ${bv} build volume. Go/no-go + an auto-repaired file.`,
    alternates: { canonical: `https://www.3dbuildbot.com/print-ready/${p.slug}` },
    openGraph: { title: `Print-ready STL for the ${p.name}`, description: `Validated, print-guaranteed models for the ${p.name}.`, url: `https://www.3dbuildbot.com/print-ready/${p.slug}` },
  };
}

export default async function Page({ params }: { params: Promise<{ printer: string }> }) {
  const { printer } = await params;
  const p = getPrinter(printer);
  if (!p) notFound();

  const bv = `${p.buildVolumeMm.x}×${p.buildVolumeMm.y}×${p.buildVolumeMm.z}mm`;
  const minHole = (p.minFeatureMm + 2 * p.toleranceMm).toFixed(1);
  const url = `https://www.3dbuildbot.com/print-ready/${p.slug}`;

  const specs: [string, string][] = [
    ["Technology", p.tech.toUpperCase()],
    ["Build volume", bv],
    ["Min wall thickness", `${p.minWallMm} mm`],
    ["Smallest feature", `${p.minFeatureMm} mm`],
    ["Tolerance", `±${p.toleranceMm} mm`],
    ["Recommended clearance", `${p.clearanceMm} mm`],
    ["Materials", p.materials.join(", ")],
  ];

  const tips = [
    `Keep every wall at or above ${p.minWallMm}mm — that's the thinnest the ${p.name} prints reliably; thinner walls skip or tear.`,
    `Size holes and slots at ${minHole}mm or larger. At ±${p.toleranceMm}mm, smaller holes close up and press-fits seize.`,
    `Allow ${p.clearanceMm}mm clearance between mating parts so they actually assemble after printing.`,
    `Stay inside the ${bv} build volume — our checker scales a too-large part to fit (and tells you if it can't without going below ${p.minWallMm}mm walls).`,
  ];

  const faq = [
    { question: `Will my model print on the ${p.name}?`, answer: `Describe the part above and pick the ${p.name} — you get a go/no-go in seconds. We check the mesh is watertight, walls meet ${p.minWallMm}mm, holes clear ${minHole}mm, and it fits the ${bv} bed, auto-repairing where we can.` },
    { question: `What wall thickness should I use on the ${p.name}?`, answer: `At least ${p.minWallMm}mm. Our generator designs to that minimum and the validator enforces it before releasing a file.` },
    { question: `Can 3DBuildBot print it for me instead?`, answer: `Yes — every generated part can be printed and shipped from our US network if you don't want to run it on your ${p.name}.` },
  ];

  const ld = [
    webApplicationLd({ name: `Print-ready models for the ${p.name}`, url, description: `Generate and validate 3D models for the ${p.name}.`, category: "DesignApplication" }),
    faqLd(faq),
    breadcrumbLd([{ name: "Print-ready", url: "https://www.3dbuildbot.com/tools/print-check" }, { name: p.name, url }]),
  ];

  return (
    <Section>
      <Container className="max-w-5xl">
        {ld.map((o, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(o) }} />)}

        <nav className="text-xs text-slate-500 dark:text-slate-400 mb-6">
          <Link href="/tools/print-check" className="hover:text-brand-600">Print-Guaranteed</Link> <span className="mx-1">/</span>
          <span className="text-slate-700 dark:text-slate-300">{p.name}</span>
        </nav>

        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Print-ready STL for the {p.name}</h1>
        <p className="mt-3 text-lg text-slate-600 dark:text-slate-400 max-w-3xl">
          Yes — describe a part and get an STL validated for the {p.name}: a watertight mesh with {p.minWallMm}mm walls and {minHole}mm-safe holes, inside its {bv} build volume. {p.blurb}
        </p>

        <div className="mt-8 grid md:grid-cols-5 gap-8">
          <div className="md:col-span-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">{p.name} specs</h2>
            <dl className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
              {specs.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 px-4 py-2.5 text-sm">
                  <dt className="text-slate-500 dark:text-slate-400">{k}</dt>
                  <dd className="text-slate-900 dark:text-slate-100 font-medium text-right">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="md:col-span-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">Designing for the {p.name}</h2>
            <ul className="space-y-2.5">
              {tips.map((t) => (
                <li key={t} className="flex gap-2 text-sm text-slate-600 dark:text-slate-400">
                  <svg className="mt-0.5 shrink-0 text-brand-600" width="16" height="16" viewBox="0 0 20 20" fill="currentColor"><path d="M16.7 5.3a1 1 0 0 1 0 1.4l-7 7a1 1 0 0 1-1.4 0l-3-3a1 1 0 1 1 1.4-1.4L9 11.6l6.3-6.3a1 1 0 0 1 1.4 0z" /></svg>
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10">
          <PrintCheckTool printers={PRINTERS.map((x) => ({ slug: x.slug, name: x.name }))} defaultPrinter={p.slug} />
        </div>

        <div className="mt-10">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">FAQ</h2>
          <div className="space-y-4">
            {faq.map((f) => (
              <div key={f.question}>
                <div className="font-medium text-slate-900 dark:text-slate-100">{f.question}</div>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{f.answer}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-10">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">Other printers</h2>
          <div className="flex flex-wrap gap-2">
            {PRINTERS.filter((x) => x.slug !== p.slug).map((x) => (
              <Link key={x.slug} href={`/print-ready/${x.slug}`} className="text-sm rounded-full border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-slate-700 dark:text-slate-300 hover:border-brand-500">{x.name}</Link>
            ))}
          </div>
        </div>
      </Container>
    </Section>
  );
}
