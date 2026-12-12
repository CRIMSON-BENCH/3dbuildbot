// Multi-vendor instant price arbitrage — ranks 3DBuildBot's own fulfillment routes for a part,
// with US-only / ITAR-required filters. Deterministic, no spend.
import { NextResponse } from "next/server";
import { z } from "zod";
import { guard } from "@/lib/abuse-guard";
import { vendorArbitrage } from "@/lib/vendor-arbitrage";

const schema = z.object({
  volumeCm3: z.number().positive(),
  bboxMm: z.object({ x: z.number(), y: z.number(), z: z.number() }),
  process: z.string().max(40),
  material: z.string().max(80),
  quantity: z.number().int().min(1).max(50000),
  itarRequired: z.boolean().optional(),
  usOnly: z.boolean().optional(),
});

export async function POST(req: Request) {
  const blocked = guard(req, "spam");
  if (blocked) return blocked;
  try {
    const b = schema.parse(await req.json());
    const result = vendorArbitrage({
      volumeCm3: b.volumeCm3, bboxMm: b.bboxMm, processSlug: b.process, materialSlug: b.material,
      quantity: b.quantity, itarRequired: b.itarRequired, usOnly: b.usOnly,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 400 });
  }
}
