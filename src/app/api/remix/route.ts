// AI model remixing — edit a parametric part with a plain-English instruction ("make it 15%
// bigger, add two M4 tabs"). Claude edits the CSG ModelSpec via cb-core meteredGenerate
// (token-gated); the free deterministic preview (lib/remix) scales and adds tabs/holes with no
// spend. The edited spec renders to a real STL.
import { NextResponse } from "next/server";
import { z } from "zod";
import { guard } from "@/lib/abuse-guard";
import { getAuthedUserId, runMeteredOrPreview, NeedTokensError, tokensUpsellResponse } from "@/lib/ai";
import { ModelSpecSchema, type ModelSpec, renderSpecToStl } from "@/lib/text-to-3d";
import { applyRemix } from "@/lib/remix";

export const runtime = "nodejs";

const schema = z.object({
  spec: ModelSpecSchema,
  instruction: z.string().min(2).max(500),
  preview: z.boolean().optional(),
});

export async function POST(req: Request) {
  const blocked = guard(req, "ai-cheap");
  if (blocked) return blocked;
  try {
    const b = schema.parse(await req.json());
    const userId = await getAuthedUserId();

    const result = await runMeteredOrPreview<ModelSpec>(
      {
        feature: "remix",
        tier: "standard",
        json: true,
        maxTokens: 1500,
        userId,
        preview: b.preview,
        system:
          "You edit a parametric CSG ModelSpec (shapes box/cylinder/sphere/cone, op add/subtract, millimetres) per the user's instruction. Return ONLY the full new spec JSON in the SAME schema, preserving features the instruction doesn't change. Keep it printable: min wall >= 1.5mm, flat base.",
        prompt: `Current spec:\n${JSON.stringify(b.spec)}\n\nInstruction: ${b.instruction}\n\nReturn the full edited spec as JSON.`,
      },
      () => applyRemix(b.spec, b.instruction),
    );

    const parsed = ModelSpecSchema.safeParse(result.data);
    const spec = parsed.success ? parsed.data : applyRemix(b.spec, b.instruction);
    const usedPreview = result.preview || !parsed.success;

    const { stl, metadata } = await renderSpecToStl(spec);
    return NextResponse.json({ ok: true, preview: usedPreview, spec, metadata, stlBase64: Buffer.from(stl).toString("base64") });
  } catch (e) {
    if (e instanceof NeedTokensError) return tokensUpsellResponse(e);
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 400 });
  }
}
