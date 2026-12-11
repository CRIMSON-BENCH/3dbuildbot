// Print-on-demand (BUILD-SPEC §6.2). Quote a catalog design to be printed + shipped by 3DBuildBot
// using the same instant-quote engine as uploaded CAD; creator designs earn the creator a royalty.
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCatalogProduct } from "@/lib/catalog";
import { quote as computeQuote } from "@/lib/quote-engine";

const schema = z.object({
  process: z.string().optional(),
  material: z.string().optional(),
  quantity: z.number().int().min(1).max(1000).optional(),
});

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getCatalogProduct(slug);
  if (!p) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  if (!p.model) return NextResponse.json({ ok: false, error: "no_printable_model" }, { status: 400 });

  const b = schema.parse(await req.json().catch(() => ({})));
  const process = b.process || "fdm";
  const material = b.material || "pla";
  const quantity = b.quantity || 1;

  const q = computeQuote({ volumeCm3: p.model.volumeCm3, bboxMm: p.model.bboxMm, triangleCount: p.model.triangleCount, processSlug: process, materialSlug: material, quantity });
  if (!q.compatible) return NextResponse.json({ ok: false, error: q.reason || "incompatible" }, { status: 400 });

  return NextResponse.json({
    ok: true,
    total_cents: q.totalPriceCents,
    unit_cents: q.unitPriceCents,
    lead: q.leadTimeDays,
    process,
    material,
    quantity,
    creator: p.creator?.handle ?? null,
    note: p.creator ? "Printing this design pays the creator a royalty." : undefined,
    orderUrl: "/quote",
  });
}
