import type { Metadata } from "next";
import { Container, Section } from "@/components/Card";
import { searchCatalogProducts, catalogFamilies, minPriceCents } from "@/lib/catalog";
import { catalogPrintability } from "@/lib/printability";
import { StoreBrowser, type SlimProduct } from "@/components/StoreBrowser";

export const metadata: Metadata = {
  title: "Design store — print-ready, commercially-licensed packs",
  description:
    "Search thousands of print-ready, commercially-licensed 3D designs — parametric enclosures, VESA mounts, cable management, workshop organizers. Describe what you need in plain language, filter by family, license and price, then download the files or have 3DBuildBot print and ship with one click.",
  alternates: { canonical: "https://www.3dbuildbot.com/store" },
};

export default async function StoreIndex({ searchParams }: { searchParams: Promise<{ guaranteed?: string }> }) {
  const { guaranteed } = await searchParams;
  const guaranteedOnly = guaranteed === "1" || guaranteed === "true";
  const { products } = await searchCatalogProducts({ limit: 48, sort: "printability" });
  const initial: SlimProduct[] = products.map((p) => ({
    slug: p.slug,
    name: p.name,
    tagline: p.tagline,
    family: p.family,
    fromCents: minPriceCents(p),
    previewShape: p.previewShape ?? "bracket",
    creator: p.creator?.handle ?? null,
    model: p.model ?? null,
    printability: catalogPrintability(p.model),
  }));

  return (
    <Section>
      <Container className="max-w-6xl">
        <div className="mb-6">
          <div className="text-xs font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400 mb-2">Store</div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Design marketplace</h1>
          <p className="mt-2 text-slate-600 dark:text-slate-400 max-w-2xl">
            Commercially-licensed, engineer-grade designs. Search in plain language, filter by family, license and price, then buy the files for instant download — or print &amp; ship the finished part in one click.
          </p>
        </div>
        <StoreBrowser initial={initial} families={catalogFamilies()} initialGuaranteed={guaranteedOnly} />
      </Container>
    </Section>
  );
}
