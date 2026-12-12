import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { PROCESSES, getProcessBySlug } from "@/data/processes";
import { MATERIALS, getMaterialBySlug } from "@/data/materials";
import { Container, Section, Badge } from "@/components/Card";
import { InlineQuoteCta, DisclaimerFooter, RelatedProducts } from "@/components/Upsell";
import { JsonLd } from "@/components/JsonLd";
import { referencePricing, formatUsd, REFERENCE_QTYS } from "@/lib/price-matrix";

export function generateStaticParams() {
  const params: { process: string; material: string }[] = [];
  for (const p of PROCESSES) {
    for (const m of MATERIALS) {
      if (m.processes.includes(p.code)) params.push({ process: p.slug, material: m.slug });
    }
  }
  return params;
}

export async function generateMetadata({ params }: { params: Promise<{ process: string; material: string }> }): Promise<Metadata> {
  const { process, material } = await params;
  const p = getProcessBySlug(process);
  const m = getMaterialBySlug(material);
  if (!p || !m) return { title: "Combination" };
  return {
    title: `${m.shortName} on ${p.short} — instant quote`,
    description: `${m.name} manufactured on ${p.name}. ${p.toleranceMm} tolerance, ${p.leadTimeDays} lead, $${m.costPerCm3.toFixed(2)}/cm³. Locked-price quote in seconds.`,
  };
}

export default async function ProcessMaterialPage({ params }: { params: Promise<{ process: string; material: string }> }) {
  const { process, material } = await params;
  const p = getProcessBySlug(process);
  const m = getMaterialBySlug(material);
  if (!p || !m || !m.processes.includes(p.code)) notFound();

  const priceRows = referencePricing(p.slug, m.slug);

  return (
    <>
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "Product",
        name: `${m.name} — ${p.name}`,
        description: `${m.overview.slice(0, 200)}`,
        offers: { "@type": "Offer", priceCurrency: "USD", price: m.costPerCm3.toFixed(2), availability: "https://schema.org/InStock" },
      }} />
      <Section>
        <Container className="max-w-4xl">
          <div className="text-xs font-mono text-slate-500">
            <Link href={`/processes/${p.slug}`} className="text-brand-600 hover:underline">{p.name}</Link> · <Link href={`/materials/${m.slug}`} className="text-brand-600 hover:underline">{m.name}</Link>
          </div>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight">{m.shortName} on {p.short}</h1>
          <p className="mt-3 text-lg text-slate-600 dark:text-slate-400">Combining {m.name} with {p.name} · {p.toleranceMm} tolerance · {p.leadTimeDays} lead · ${m.costPerCm3.toFixed(2)}/cm³.</p>

          <div className="mt-8 grid sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h2 className="text-sm font-semibold mb-3">Combined spec</h2>
              <dl className="text-sm space-y-2 font-mono">
                <Row k="Process tolerance" v={p.toleranceMm} />
                <Row k="Achievable min wall" v={`${m.minWallMm} mm`} />
                <Row k="Material tensile" v={`${m.tensileMpa} MPa`} />
                <Row k="Density" v={`${m.densityGcc} g/cm³`} />
                <Row k="Lead time" v={p.leadTimeDays} />
                <Row k="Cost per cm³" v={`$${m.costPerCm3.toFixed(2)}`} />
              </dl>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h2 className="text-sm font-semibold mb-3">Certifications on this combo</h2>
              <div className="flex flex-wrap gap-2">
                <Badge tone="brand">ISO 9001</Badge>
                <Badge tone="amber">AS9100D-aligned</Badge>
                {m.itarEligible && <Badge tone="red">ITAR</Badge>}
                {m.dfarsCompliant && <Badge tone="amber">DFARS</Badge>}
                {m.bioCompatible && <Badge tone="green">Biocompatible</Badge>}
              </div>
              <div className="mt-4 text-xs text-slate-600 dark:text-slate-400">Material certificate + Certificate of Conformance included on every shipment. AS9102 FAI report available as a paid add-on.</div>
            </div>
          </div>

          {priceRows && (
            <div className="mt-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h2 className="text-sm font-semibold">Transparent published pricing</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Live per-part price from the same engine that quotes your real upload — no quote form, no sales call. Reference parts at standard sizes; your part is priced on its actual geometry.</p>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs font-mono uppercase tracking-widest text-slate-500">
                      <th className="py-2 pr-4">Reference part</th>
                      {REFERENCE_QTYS.map((q) => <th key={q} className="py-2 px-3 text-right">×{q}</th>)}
                      <th className="py-2 pl-3 text-right">Lead</th>
                    </tr>
                  </thead>
                  <tbody>
                    {priceRows.map((r) => (
                      <tr key={r.label} className="border-t border-slate-100 dark:border-slate-800">
                        <td className="py-2 pr-4"><span className="font-medium text-slate-900 dark:text-slate-100">{r.label}</span> <span className="text-xs text-slate-500 font-mono">{r.volumeCm3}cm³ · {r.bboxMm.x}×{r.bboxMm.y}×{r.bboxMm.z}mm</span></td>
                        {r.unitByQty.map((c) => <td key={c.qty} className="py-2 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">{formatUsd(c.unitPriceCents)}</td>)}
                        <td className="py-2 pl-3 text-right text-xs font-mono text-slate-500">{r.leadTimeDays}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-3 text-[11px] text-slate-500">Per-unit price at each quantity · standard finish · locked 30 days. <Link href="/pricing/transparency" className="text-brand-600 hover:underline">See the full material × process matrix →</Link></div>
            </div>
          )}

          <InlineQuoteCta label={`Quote ${m.shortName} on ${p.short}`} href={`/quote?process=${p.slug}&material=${m.slug}`} />
          <RelatedProducts context={{ process: p.slug, material: m.slug }} />
          <DisclaimerFooter />
        </Container>
      </Section>
    </>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between border-b border-slate-100 dark:border-slate-800 pb-2 last:border-0"><dt className="text-slate-500 text-xs">{k}</dt><dd className="text-slate-900 dark:text-slate-100">{v}</dd></div>;
}
