import type { Metadata } from "next";
import Link from "next/link";
import { Container, Section } from "@/components/Card";
import { PROCESSES } from "@/data/processes";
import { MATERIALS } from "@/data/materials";
import { fullMatrix, REFERENCE_PARTS, formatUsd } from "@/lib/price-matrix";

export const metadata: Metadata = {
  title: "Transparent price matrix — every material × process | 3DBuildBot",
  description:
    "Published per-part pricing for every material and process we run, computed by the same engine that quotes your real upload. No quote form, no sales call — see the price before you commit.",
  alternates: { canonical: "https://www.3dbuildbot.com/pricing/transparency" },
};

export default function TransparencyPage() {
  const ref = REFERENCE_PARTS[1]; // Medium
  const entries = fullMatrix(ref);
  const price = new Map(entries.map((e) => [`${e.processSlug}|${e.materialSlug}`, e.unitPriceCents]));
  const procs = PROCESSES.filter((p) => entries.some((e) => e.processSlug === p.slug));
  const mats = MATERIALS.filter((m) => entries.some((e) => e.materialSlug === m.slug));

  return (
    <Section>
      <Container className="max-w-5xl">
        <div className="text-xs font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400 mb-2">Pricing · transparency</div>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">The whole price matrix, published</h1>
        <p className="mt-3 text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
          Per-part price for a {ref.volumeCm3}cm³ reference part ({ref.bboxMm.x}×{ref.bboxMm.y}×{ref.bboxMm.z}mm) at quantity 1, across every material and process we run — computed live by the same deterministic engine that prices your real upload. Most shops hide this behind a form; we publish it.
        </p>

        <div className="mt-8 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-900">
              <tr>
                <th className="py-2.5 px-4 text-left text-xs font-mono uppercase tracking-widest text-slate-500">Material \ Process</th>
                {procs.map((p) => (
                  <th key={p.slug} className="py-2.5 px-3 text-right text-xs font-mono uppercase tracking-widest text-slate-500">
                    <Link href={`/processes/${p.slug}`} className="hover:text-brand-600">{p.short ?? p.name}</Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {mats.map((m) => (
                <tr key={m.slug} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="py-2 px-4">
                    <Link href={`/materials/${m.slug}`} className="font-medium text-slate-900 dark:text-slate-100 hover:text-brand-600">{m.shortName ?? m.name}</Link>
                  </td>
                  {procs.map((p) => {
                    const c = price.get(`${p.slug}|${m.slug}`);
                    return (
                      <td key={p.slug} className="py-2 px-3 text-right font-mono tabular-nums">
                        {c != null ? (
                          <Link href={`/processes/${p.slug}/${m.slug}`} className="text-slate-900 dark:text-slate-100 hover:text-brand-600">{formatUsd(c)}</Link>
                        ) : (
                          <span className="text-slate-300 dark:text-slate-700">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-4 text-xs text-slate-500">
          Standard finish, quantity 1, prices locked 30 days. Volume discounts up to 40% at 500+ units. <Link href="/quote" className="text-brand-600 hover:underline">Upload your part for its exact price →</Link>
        </p>
      </Container>
    </Section>
  );
}
