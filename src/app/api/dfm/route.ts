import { NextResponse } from "next/server";
import { z } from "zod";
import { analyzeDfm } from "@/lib/product-ai";
import { getAuthedUserId, NeedTokensError, tokensUpsellResponse } from "@/lib/ai";
import { guard } from "@/lib/abuse-guard";

const schema = z.object({
  name: z.string(),
  volumeCm3: z.number(),
  bboxMm: z.object({ x: z.number(), y: z.number(), z: z.number() }),
  triangleCount: z.number().optional(),
  processSlug: z.string(),
  materialSlug: z.string(),
  quantity: z.number().int().min(1),
  preview: z.boolean().optional(), // client may request the free preview explicitly
});

export async function POST(req: Request) {
  const blocked = guard(req, "ai-cheap");
  if (blocked) return blocked;
  try {
    const body = schema.parse(await req.json());
    // Signed-in users spend tokens for the real Claude DFM; everyone else gets the free preview.
    const userId = await getAuthedUserId();
    const result = await analyzeDfm(body, { userId, preview: body.preview });
    return NextResponse.json({ ok: true, dfm: result, preview: result.usingMock });
  } catch (e) {
    if (e instanceof NeedTokensError) return tokensUpsellResponse(e);
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 400 });
  }
}
