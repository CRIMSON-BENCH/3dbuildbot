// Public REST API v1 — Quote Optimizer. Prices a part across every process × compatible material
// and returns the ranked options plus the cheapest / fastest / best-value picks. Auth via Bearer API
// key. Deterministic (no AI spend), so no budget gate — just a per-key rate limit.
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { optimizeQuote } from "@/lib/quote-optimizer";
import crypto from "crypto";
import { checkRate, rateLimitHeaders } from "@/lib/rate-limit";

async function auth(req: Request) {
  const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || "";
  if (!bearer) return null;
  const hash = crypto.createHash("sha256").update(bearer).digest("hex");
  const key = await db.apiKeys.findByHash(hash);
  return key ?? null;
}

const schema = z.object({
  part: z.object({
    name: z.string().optional(),
    volumeCm3: z.number().positive(),
    bboxMm: z.object({ x: z.number(), y: z.number(), z: z.number() }),
    triangleCount: z.number().optional(),
  }),
  quantity: z.number().int().min(1),
  finish: z.string().optional(),
  expedite: z.enum(["standard", "economy", "rush2", "rush1", "weekend"]).optional(),
  itarOnly: z.boolean().optional(),
});

export async function POST(req: Request) {
  const key = await auth(req);
  if (!key) return NextResponse.json({ error: "unauthorized", detail: "Missing or invalid Bearer API key" }, { status: 401 });
  const team = await db.teams.findById(key.teamId);
  const plan = team?.plan ?? "free";
  const rate = checkRate(key.id, plan);
  const rlHeaders = rateLimitHeaders(rate);
  if (!rate.ok) {
    return NextResponse.json(
      { error: "rate_limited", detail: `Rate limit exceeded for plan '${plan}'`, retry_after_sec: rate.retryAfterSec },
      { status: 429, headers: { ...rlHeaders, ...(rate.retryAfterSec ? { "retry-after": String(rate.retryAfterSec) } : {}) } },
    );
  }
  try {
    const body = schema.parse(await req.json());
    const result = optimizeQuote({
      volumeCm3: body.part.volumeCm3,
      bboxMm: body.part.bboxMm,
      triangleCount: body.part.triangleCount,
      quantity: body.quantity,
      finish: body.finish,
      expedite: body.expedite,
      itarOnly: body.itarOnly,
    });
    const shape = (o: NonNullable<typeof result.bestValue>) => ({
      process: o.processSlug,
      process_name: o.processShort,
      material: o.materialSlug,
      material_name: o.materialShort,
      itar_eligible: o.itarEligible,
      unit_price_cents: o.unitPriceCents,
      total_price_cents: o.totalPriceCents,
      lead_time_days: o.leadTimeDays,
      print_success: o.successScore,
      value_score: o.valueScore,
      tags: o.tags,
    });
    return NextResponse.json(
      {
        count: result.count,
        best_value: result.bestValue ? shape(result.bestValue) : null,
        cheapest: result.cheapest ? shape(result.cheapest) : null,
        fastest: result.fastest ? shape(result.fastest) : null,
        options: result.options.map(shape),
        currency: "USD",
      },
      { headers: rlHeaders },
    );
  } catch (e) {
    return NextResponse.json({ error: "invalid_request", detail: (e as Error).message }, { status: 400, headers: rlHeaders });
  }
}
