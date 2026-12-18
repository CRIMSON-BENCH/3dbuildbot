// Faceted + natural-language catalog search. Facets (family/license/price/creator/sort) run through
// the catalog seam (Supabase at scale, else the sample set). When `ai` is set, the shopper's
// natural-language query is parsed into facets by Claude via cb-core meteredGenerate — token-gated,
// with a free deterministic preview (the raw text is used as keywords).
import { NextResponse } from "next/server";
import { z } from "zod";
import { guard } from "@/lib/abuse-guard";
import { getAuthedUserId, runMeteredOrPreview } from "@/lib/ai";
import { searchCatalogProducts, minPriceCents, type CatalogFacets } from "@/lib/catalog";
import { catalogPrintability } from "@/lib/printability";

const schema = z.object({
  q: z.string().max(300).optional(),
  family: z.string().max(40).optional(),
  license: z.enum(["personal", "commercial"]).optional(),
  maxPriceCents: z.number().int().nonnegative().max(10_000_00).optional(),
  freeOnly: z.boolean().optional(),
  creatorOnly: z.boolean().optional(),
  guaranteedOnly: z.boolean().optional(),
  sort: z.enum(["relevance", "name", "price-asc", "price-desc", "printability"]).optional(),
  limit: z.number().int().min(1).max(96).optional(),
  offset: z.number().int().min(0).optional(),
  ai: z.boolean().optional(),
  preview: z.boolean().optional(),
});

interface AiFacets {
  keywords?: string;
  family?: "pack" | "kit" | "design";
  license?: "personal" | "commercial";
  maxPriceUsd?: number;
  freeOnly?: boolean;
  creatorOnly?: boolean;
}

export async function POST(req: Request) {
  const blocked = guard(req, "ai-cheap");
  if (blocked) return blocked;
  try {
    const b = schema.parse(await req.json());
    let facets: CatalogFacets = {
      q: b.q, family: b.family, license: b.license, maxPriceCents: b.maxPriceCents,
      freeOnly: b.freeOnly, creatorOnly: b.creatorOnly, guaranteedOnly: b.guaranteedOnly,
      sort: b.sort, limit: b.limit, offset: b.offset,
    };
    let aiUsed = false;
    let aiPreview = false;

    if (b.ai && b.q && b.q.trim()) {
      const userId = await getAuthedUserId();
      const result = await runMeteredOrPreview<AiFacets>(
        {
          feature: "catalog-search",
          tier: "cheap",
          json: true,
          maxTokens: 300,
          userId,
          preview: b.preview,
          system:
            "You turn a shopper's natural-language request for a 3D-printable design into structured catalog facets. Return STRICT JSON with any of: keywords (string), family (one of 'pack'|'kit'|'design'), license ('personal'|'commercial'), maxPriceUsd (number), freeOnly (boolean), creatorOnly (boolean). Only include fields the request clearly implies; keywords should be the core nouns to match.",
          prompt: `Shopper request: ${b.q}`,
        },
        () => ({ keywords: b.q }),
      );
      aiUsed = true;
      aiPreview = result.preview;
      const a = (result.data || {}) as AiFacets;
      facets = {
        ...facets,
        q: a.keywords ?? b.q,
        family: a.family ?? facets.family,
        license: a.license ?? facets.license,
        maxPriceCents: a.maxPriceUsd != null ? Math.round(a.maxPriceUsd * 100) : facets.maxPriceCents,
        freeOnly: a.freeOnly ?? facets.freeOnly,
        creatorOnly: a.creatorOnly ?? facets.creatorOnly,
      };
    }

    const { products, total } = await searchCatalogProducts(facets);
    const slim = products.map((p) => ({
      slug: p.slug, name: p.name, tagline: p.tagline, family: p.family,
      fromCents: minPriceCents(p), previewShape: p.previewShape ?? "bracket",
      creator: p.creator?.handle ?? null, model: p.model ?? null,
      printability: catalogPrintability(p.model),
    }));
    return NextResponse.json({ ok: true, products: slim, total, ai: aiUsed, aiPreview });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 400 });
  }
}
