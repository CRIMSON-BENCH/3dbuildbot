// Public REST API — catalog listing. Bearer API key + plan rate limit (BUILD-SPEC §3.9).
import { NextResponse } from "next/server";
import { authApiKey } from "@/lib/api-auth";
import { listCatalogProducts, catalogProductId } from "@/lib/catalog";
import { catalogPrintability } from "@/lib/printability";

export async function GET(req: Request) {
  const ctx = await authApiKey(req);
  if (ctx instanceof NextResponse) return ctx;

  const url = new URL(req.url);
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") || 48)));
  const offset = Math.max(0, Number(url.searchParams.get("offset") || 0));
  const products = await listCatalogProducts({ limit, offset });

  return NextResponse.json(
    {
      data: products.map((p) => {
        const pr = catalogPrintability(p.model);
        return {
          id: catalogProductId(p),
          slug: p.slug,
          name: p.name,
          family: p.family,
          tagline: p.tagline,
          print_success: pr?.score ?? null,
          print_guaranteed: pr?.guaranteed ?? false,
          licenses: p.licenses.map((l) => ({ id: l.id, name: l.name, price_cents: l.priceUsdCents })),
          url: `https://www.3dbuildbot.com/store/${p.slug}`,
        };
      }),
      limit,
      offset,
    },
    { headers: ctx.rlHeaders },
  );
}
