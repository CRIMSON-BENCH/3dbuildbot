// DFM narration for an uploaded part. The mesh analysis + heatmap + repair all run client-side
// (the file never leaves the browser); this route receives only the DERIVED METRICS and has Claude
// narrate them. Token-gated via the wallet (BUILD-SPEC §3.3): signed-in + funded users get Claude;
// everyone else gets the deterministic free preview (no spend).
import { NextResponse } from "next/server";
import { z } from "zod";
import { guard } from "@/lib/abuse-guard";
import { getAuthedUserId, runMeteredOrPreview, NeedTokensError, tokensUpsellResponse } from "@/lib/ai";

const metrics = z.object({
  triangleCount: z.number(),
  overhangCount: z.number(),
  openEdges: z.number(),
  nonManifoldEdges: z.number(),
  degenerateCount: z.number(),
  thinCount: z.number(),
  thinSampled: z.number(),
  watertight: z.boolean(),
  possibleTrappedVolume: z.boolean(),
});

const schema = z.object({
  filename: z.string().max(200).optional(),
  process: z.string().max(40),
  minWallMm: z.number(),
  m: metrics,
  preview: z.boolean().optional(),
});

type Body = z.infer<typeof schema>;

function deterministicNarrative(b: Body): string {
  const { m } = b;
  const lines: string[] = [];
  const printable = m.watertight && m.degenerateCount === 0 && m.openEdges === 0;
  lines.push(
    printable
      ? `The mesh is watertight (${m.triangleCount.toLocaleString()} triangles) and sliceable as-is.`
      : `The mesh has integrity problems that will stop a slicer: ${m.openEdges} open edge(s), ${m.nonManifoldEdges} non-manifold edge(s), ${m.degenerateCount} degenerate face(s). Use the repaired STL below — it welds coincident vertices, drops degenerate faces, and rebuilds normals.`,
  );
  if (m.overhangCount > 0) lines.push(`${m.overhangCount} face(s) overhang past the support angle — reorient the part or plan on support, which adds post-processing and can mark the surface.`);
  if (m.thinCount > 0) lines.push(`${m.thinCount} sampled region(s) are thinner than the ${b.minWallMm}mm ${b.process.toUpperCase()} wall minimum — thicken those walls or they may not form.`);
  else if (m.thinSampled > 0) lines.push(`No walls sampled below the ${b.minWallMm}mm minimum for ${b.process.toUpperCase()}.`);
  if (m.possibleTrappedVolume) lines.push(`There look to be enclosed internal cavities — add a drain/escape hole so trapped powder or resin can clear.`);
  if (printable && m.overhangCount === 0 && m.thinCount === 0 && !m.possibleTrappedVolume) lines.push(`No overhang, thin-wall, or trapped-volume issues found. This part is ready to quote and print.`);
  return lines.join(" ");
}

export async function POST(req: Request) {
  const blocked = guard(req, "ai-cheap");
  if (blocked) return blocked;
  try {
    const body = schema.parse(await req.json());
    const userId = await getAuthedUserId();
    const result = await runMeteredOrPreview<string>(
      {
        feature: "dfm-narrate",
        tier: "standard",
        system:
          "You are a senior design-for-manufacturing engineer. You are given DETERMINISTIC mesh-analysis metrics for a part a customer uploaded for 3D printing or CNC. Explain, in plain and specific language, what will and won't print and the exact fix for each problem (repair the mesh, reorient to cut overhangs, thicken a wall to the stated minimum, add a drain hole for trapped volume). Be concise and confident. Never invent numbers beyond those provided; if a count is zero, do not raise that issue.",
        prompt: `Process: ${body.process}. Minimum wall: ${body.minWallMm}mm. Part: ${body.filename ?? "uploaded part"}. Metrics: ${JSON.stringify(body.m)}. Write 3–5 short sentences for the customer.`,
        maxTokens: 500,
        userId,
        preview: body.preview,
      },
      () => deterministicNarrative(body),
    );
    return NextResponse.json({ ok: true, narrative: result.data, preview: result.preview });
  } catch (e) {
    if (e instanceof NeedTokensError) return tokensUpsellResponse(e);
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 400 });
  }
}
