// Print-Guaranteed: generate a model for a specific printer, validate + auto-repair it, and release
// a downloadable STL only when it passes. Paid Claude generation is metered through the wallet; the
// deterministic validation/repair is free. The download is gated on a passing verdict.
import { NextResponse } from "next/server";
import { z } from "zod";
import { guard } from "@/lib/abuse-guard";
import { getAuthedUserId, runMeteredOrPreview, NeedTokensError, tokensUpsellResponse } from "@/lib/ai";
import { ModelSpecSchema, type ModelSpec, TEXT_TO_3D_SYSTEM, textTo3dPrompt, previewSpec } from "@/lib/text-to-3d";
import { getPrinter } from "@/data/printers";
import { printCheck } from "@/lib/print-check";

const schema = z.object({
  prompt: z.string().min(3).max(1000),
  printer: z.string(),
  material: z.string().optional(),
  preview: z.boolean().optional(),
});

export async function POST(req: Request) {
  const blocked = guard(req, "ai-cheap");
  if (blocked) return blocked;
  try {
    const { prompt, printer: printerSlug, material, preview } = schema.parse(await req.json());
    const printer = getPrinter(printerSlug);
    if (!printer) return NextResponse.json({ ok: false, error: "unknown_printer" }, { status: 400 });

    const userId = await getAuthedUserId();
    const minHole = (printer.minFeatureMm + 2 * printer.toleranceMm).toFixed(1);
    const constraints = `\n\nTarget printer: ${printer.name} (${printer.tech.toUpperCase()}). Design within these limits: minimum wall ${printer.minWallMm}mm, tolerance ±${printer.toleranceMm}mm, build volume ${printer.buildVolumeMm.x}×${printer.buildVolumeMm.y}×${printer.buildVolumeMm.z}mm${material ? `, material ${material}` : ""}. Keep all walls ≥ ${printer.minWallMm}mm, all holes ≥ ${minHole}mm, and the whole part inside the build volume.`;

    const r = await runMeteredOrPreview<ModelSpec>(
      { feature: "print-check", tier: "standard", system: TEXT_TO_3D_SYSTEM, prompt: textTo3dPrompt(prompt) + constraints, json: true, maxTokens: 1500, userId, preview },
      () => previewSpec(prompt),
    );
    const parsed = ModelSpecSchema.safeParse(r.data);
    const spec = parsed.success ? parsed.data : previewSpec(prompt);
    const usedPreview = r.preview || !parsed.success;

    const { check, metadata, stl } = await printCheck(spec, printer);

    return NextResponse.json({
      ok: true,
      preview: usedPreview,
      printer: { slug: printer.slug, name: printer.name, tech: printer.tech },
      name: spec.name,
      notes: spec.notes,
      check,
      metadata,
      // Gated: the file is released only on a passing verdict (go / repaired).
      stl_base64: check.verdict === "no-go" ? null : Buffer.from(stl).toString("base64"),
      tokensCharged: r.tokensCharged,
    });
  } catch (e) {
    if (e instanceof NeedTokensError) return tokensUpsellResponse(e);
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 400 });
  }
}
