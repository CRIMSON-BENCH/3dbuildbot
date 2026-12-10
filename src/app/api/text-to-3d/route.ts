// Text-to-3D — Claude designs a parametric part, rendered server-side to a real binary STL.
// Token-gated via the wallet (BUILD-SPEC §3.3): signed-in + funded users get the Claude design;
// everyone else gets the deterministic free preview (no spend). Runs on the Node runtime (three +
// three-bvh-csg need full Node).
import { NextResponse } from "next/server";
import { z } from "zod";
import { guard } from "@/lib/abuse-guard";
import { getAuthedUserId, runMeteredOrPreview, NeedTokensError, tokensUpsellResponse } from "@/lib/ai";
import {
  ModelSpecSchema,
  type ModelSpec,
  TEXT_TO_3D_SYSTEM,
  textTo3dPrompt,
  previewSpec,
  renderSpecToStl,
} from "@/lib/text-to-3d";

const schema = z.object({
  prompt: z.string().min(3).max(1000),
  preview: z.boolean().optional(),
});

export async function POST(req: Request) {
  const blocked = guard(req, "ai-cheap");
  if (blocked) return blocked;
  try {
    const { prompt, preview } = schema.parse(await req.json());
    const userId = await getAuthedUserId();

    const result = await runMeteredOrPreview<ModelSpec>(
      {
        feature: "text-to-3d",
        tier: "standard",
        system: TEXT_TO_3D_SYSTEM,
        prompt: textTo3dPrompt(prompt),
        json: true,
        maxTokens: 1500,
        userId,
        preview,
      },
      () => previewSpec(prompt),
    );

    // AI output is untrusted — validate against the schema; fall back to the preview if it doesn't fit.
    const parsed = ModelSpecSchema.safeParse(result.data);
    const spec = parsed.success ? parsed.data : previewSpec(prompt);
    const usedPreview = result.preview || !parsed.success;

    const { stl, metadata } = await renderSpecToStl(spec);
    const stlBase64 = Buffer.from(stl).toString("base64");

    return NextResponse.json({
      ok: true,
      preview: usedPreview,
      name: spec.name,
      notes: spec.notes,
      spec,
      metadata,
      stlBase64,
      tokensCharged: result.tokensCharged,
    });
  } catch (e) {
    if (e instanceof NeedTokensError) return tokensUpsellResponse(e);
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 400 });
  }
}
