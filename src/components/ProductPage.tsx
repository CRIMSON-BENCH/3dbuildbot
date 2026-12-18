// §3.7 "every product page" template — long-form, branded, SEO + AI-readable. One reusable layout
// the catalog renders for every item: title, who-it's-for, what's-inside, outcomes, preview, FAQ,
// related, and full JSON-LD. The buy/download panel is passed in as `panel`.
import type { ReactNode } from "react";
import Link from "next/link";
import { Container, Section } from "@/components/Card";
import { PartViewer } from "@/components/PartViewer";
import { productLd, faqLd, breadcrumbLd, jsonLdString } from "@crimson-bench/core/seo";
import type { CatalogProduct } from "@/lib/catalog";
import { defaultLicense } from "@/lib/catalog";
import { catalogPrintability, GUARANTEE_MIN_SCORE } from "@/lib/printability";
import { PrintabilityBadge } from "@/components/PrintabilityBadge";

export function ProductPage({ product, panel, related = [] }: { product: CatalogProduct; panel: ReactNode; related?: CatalogProduct[] }) {
  const price = (defaultLicense(product).priceUsdCents / 100).toFixed(2);
  const printability = catalogPrintability(product.model);
  const url = `https://www.3dbuildbot.com/store/${product.slug}`;
  const ld = [
    productLd({ name: product.name, description: product.tagline, url, priceUsd: price, sku: product.slug, brand: "3DBuildBot" }),
    faqLd(product.faq),
    breadcrumbLd([
      { name: "Store", url: "https://www.3dbuildbot.com/store" },
      { name: product.name, url },
    ]),
  ];
  return (
    <Section>
      <Container className="max-w-6xl">
        {ld.map((obj, i) => (
          <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(obj) }} />
        ))}

        <nav className="text-xs text-slate-500 dark:text-slate-400 mb-6">
          <Link href="/store" className="hover:text-brand-600">Store</Link> <span className="mx-1">/</span>
          <span className="text-slate-700 dark:text-slate-300">{product.name}</span>
        </nav>

        <div className="grid lg:grid-cols-5 gap-8">
          {/* Left: preview + long-form */}
          <div className="lg:col-span-3 space-y-8">
            <div>
              {product.creator && (
                <div className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-brand-700 dark:text-brand-300 bg-brand-50 dark:bg-brand-950/40 border border-brand-200 dark:border-brand-800 rounded-full px-2.5 py-1">
                  <svg width="12" height="12" viewBox="0 0 20 20" fill="currentColor"><path d="M10 2l2.4 4.9 5.4.8-3.9 3.8.9 5.4L10 14.3 5.2 16.9l.9-5.4L2.2 7.7l5.4-.8z" /></svg>
                  Creator design by {product.creator.handle}
                </div>
              )}
              <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">{product.name}</h1>
              <p className="mt-2 text-lg text-slate-600 dark:text-slate-400">{product.tagline}</p>
              {printability && <div className="mt-3"><PrintabilityBadge printability={printability} size="md" /></div>}
            </div>

            <PartViewer shape={product.previewShape ?? "bracket"} />

            <Block title="Who it's for" items={product.whoFor} />
            <Block title="What's inside" items={product.whatsInside} />
            <Block title="Outcomes" items={product.outcomes} />

            {product.model && (
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-3">Model</h2>
                <div className="grid grid-cols-3 gap-3">
                  <Stat label="Bounding box" value={`${product.model.bboxMm.x}×${product.model.bboxMm.y}×${product.model.bboxMm.z}`} unit="mm" />
                  <Stat label="Volume" value={String(product.model.volumeCm3)} unit="cm³" />
                  {product.model.triangleCount != null && <Stat label="Triangles" value={product.model.triangleCount.toLocaleString()} unit="" />}
                </div>
              </div>
            )}

            {printability && (
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/30 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Printability</h2>
                  <PrintabilityBadge printability={printability} size="md" />
                </div>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {printability.guaranteed ? (
                    <>This design scores <strong>{printability.score}%</strong> print-success on our deterministic DFM engine at the print-on-demand default (FDM, PLA) — so it ships <strong>Print-Guaranteed</strong>: order it printed and it prints to the quoted geometry, material and tolerance, or we reprint it free.</>
                  ) : (
                    <>This design scores <strong>{printability.score}%</strong> print-success at the print-on-demand default (FDM, PLA). Print-Guaranteed coverage kicks in at {GUARANTEE_MIN_SCORE}%+ — upload your own settings or pick a different process on the quote step to see the score move.</>
                  )}{" "}
                  <Link href="/print-guaranteed" className="text-brand-600 dark:text-brand-400 font-medium hover:underline">How the guarantee works →</Link>
                </p>
              </div>
            )}

            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-3">FAQ</h2>
              <div className="space-y-4">
                {product.faq.map((f) => (
                  <div key={f.question}>
                    <div className="font-medium text-slate-900 dark:text-slate-100">{f.question}</div>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{f.answer}</p>
                  </div>
                ))}
              </div>
            </div>

            {related.length > 0 && (
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-3">Related</h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  {related.map((r) => (
                    <Link key={r.slug} href={`/store/${r.slug}`} className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 hover:border-brand-500">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{r.name}</div>
                      <div className="mt-1 text-sm text-slate-500 dark:text-slate-400 line-clamp-2">{r.tagline}</div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: buy/download panel (sticky) */}
          <div className="lg:col-span-2">
            <div className="lg:sticky lg:top-20">{panel}</div>
          </div>
        </div>
      </Container>
    </Section>
  );
}

function Block({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-3">{title}</h2>
      <ul className="space-y-2">
        {items.map((it) => (
          <li key={it} className="flex gap-2 text-sm text-slate-600 dark:text-slate-400">
            <svg className="mt-0.5 shrink-0 text-brand-600" width="16" height="16" viewBox="0 0 20 20" fill="currentColor"><path d="M16.7 5.3a1 1 0 0 1 0 1.4l-7 7a1 1 0 0 1-1.4 0l-3-3a1 1 0 1 1 1.4-1.4L9 11.6l6.3-6.3a1 1 0 0 1 1.4 0z" /></svg>
            <span>{it}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Stat({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="rounded-lg bg-slate-50 dark:bg-slate-800/50 p-3 text-center">
      <div className="text-[10px] font-mono uppercase tracking-widest text-slate-500">{label}</div>
      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">{value}<span className="text-xs font-normal text-slate-500 ml-0.5">{unit}</span></div>
    </div>
  );
}
