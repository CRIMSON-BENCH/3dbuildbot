// Public REST API — text-to-3D generation. Bearer API key + plan rate limit; the paid Claude path
// is metered through the token wallet (keyed to the team), with a deterministic free preview.
import { NextResponse } from "next/server";
import { z } from "zod";
import { authApiKey, budgetGuard } from "@/lib/api-auth";
import { runMeteredOrPreview, NeedTokensError } from "@/lib/ai";
import { ModelSpecSchema, type ModelSpec, TEXT_TO_3D_SYSTEM, textTo3dPrompt, previewSpec, renderSpecToStl } from "@/lib/text-to-3d";

const schema = z.object({ prompt: z.string().min(3).max(1000), preview: z.boolean().optional() });

export async function POST(req: Request) {
  const ctx = await authApiKey(req);
  if (ctx instanceof NextResponse) return ctx;
  const over = budgetGuard(1);
  if (over) return over;

  try {
    const { prompt, preview } = schema.parse(await req.json());
    const r = await runMeteredOrPreview<ModelSpec>(
      { feature: "api-text-to-3d", tier: "standard", system: TEXT_TO_3D_SYSTEM, prompt: textTo3dPrompt(prompt), json: true, maxTokens: 1500, userId: `api:${ctx.teamId}`, preview },
      () => previewSpec(prompt),
    );
    const parsed = ModelSpecSchema.safeParse(r.data);
    const spec = parsed.success ? parsed.data : previewSpec(prompt);
    const { stl, metadata } = await renderSpecToStl(spec);
    return NextResponse.json(
      {
        name: spec.name,
        notes: spec.notes,
        preview: r.preview || !parsed.success,
        spec,
        metadata,
        stl_base64: Buffer.from(stl).toString("base64"),
        tokens_charged: r.tokensCharged,
      },
      { headers: ctx.rlHeaders },
    );
  } catch (e) {
    if (e instanceof NeedTokensError) {
      return NextResponse.json({ error: "insufficient_tokens", balance: e.balance, needed: e.needed }, { status: 402, headers: ctx.rlHeaders });
    }
    return NextResponse.json({ error: "invalid_request", detail: (e as Error).message }, { status: 400, headers: ctx.rlHeaders });
  }
}
