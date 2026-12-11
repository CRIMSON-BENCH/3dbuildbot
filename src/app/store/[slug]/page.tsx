import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCatalogProduct, CATALOG_PRODUCTS } from "@/lib/catalog";
import { ProductPage } from "@/components/ProductPage";
import { StoreBuyPanel } from "@/components/StoreBuyPanel";

export function generateStaticParams() {
  return CATALOG_PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = getCatalogProduct(slug);
  if (!p) return {};
  return {
    title: p.name,
    description: p.tagline,
    alternates: { canonical: `https://www.3dbuildbot.com/store/${slug}` },
    openGraph: { title: p.name, description: p.tagline, url: `https://www.3dbuildbot.com/store/${slug}` },
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = getCatalogProduct(slug);
  if (!p) notFound();
  return <ProductPage product={p} panel={<StoreBuyPanel slug={slug} />} />;
}
