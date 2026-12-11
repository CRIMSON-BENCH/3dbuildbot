import type { Metadata } from "next";
import Link from "next/link";
import { Container, Section } from "@/components/Card";
import { listCatalogProducts } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Design store — print-ready, commercially-licensed packs",
  description:
    "Premium, commercially-licensed 3D design packs — parametric enclosures, VESA mounts, cable management, workshop organizers. Download the files or have 3DBuildBot print and ship them.",
  alternates: { canonical: "https://www.3dbuildbot.com/store" },
};

export default async function StoreIndex() {
  const products = await listCatalogProducts({ limit: 48 });
  return (
    <Section>
      <Container className="max-w-6xl">
        <div className="mb-8">
          <div className="text-xs font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400 mb-2">Store</div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Design packs, print-ready</h1>
          <p className="mt-2 text-slate-600 dark:text-slate-400 max-w-2xl">
            Commercially-licensed, engineer-grade design packs. Buy the files for instant download, or have 3DBuildBot print and ship the finished parts.
          </p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {products.map((p) => {
            const from = Math.min(...p.licenses.map((l) => l.priceUsdCents)) / 100;
            return (
              <Link key={p.slug} href={`/store/${p.slug}`} className="rounded-xl border border-slate-200 dark:border-slate-800 p-5 hover:border-brand-500 transition-colors">
                <div className="font-semibold text-slate-900 dark:text-slate-100">{p.name}</div>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 line-clamp-3">{p.tagline}</p>
                <div className="mt-3 text-sm font-semibold text-brand-600 dark:text-brand-400">{from === 0 ? "Free + commercial option" : `from $${from.toFixed(2)}`}</div>
              </Link>
            );
          })}
        </div>
      </Container>
    </Section>
  );
}
