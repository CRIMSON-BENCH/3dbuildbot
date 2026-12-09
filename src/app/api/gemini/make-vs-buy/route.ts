// Assembly BOM analysis — for each line, recommend make (3DBuildBot) vs buy (McMaster / Digi-Key / etc.).
// The heuristic classification is deterministic + FREE; the Claude analysis is the token-gated upgrade.
import { NextResponse } from "next/server";
import { z } from "zod";
import { guard } from "@/lib/abuse-guard";
import { runMeteredOrPreview, getAuthedUserId, NeedTokensError, tokensUpsellResponse } from "@/lib/ai";

const schema = z.object({
  lines: z.array(z.object({ name: z.string(), qty: z.number().int().min(1), material: z.string().optional(), notes: z.string().optional() })),
  preview: z.boolean().optional(),
});

interface BomResult { lines: { name: string; recommendation: "make" | "buy"; supplierIfBuy: string; reason: string }[] }

export async function POST(req: Request) {
  const blocked = guard(req, "ai-cheap");
  if (blocked) return blocked;
  try {
    const b = schema.parse(await req.json());
    const userId = await getAuthedUserId();
    const prompt = `You are a procurement engineer. Given this BOM, recommend make vs buy for each line and a supplier if buy. Return JSON: { "lines": [{ "name": string, "recommendation": "make" | "buy", "supplierIfBuy": string, "reason": string }] }.

BOM:
${b.lines.map((l, i) => `${i + 1}. ${l.name} — qty ${l.qty}${l.material ? " · " + l.material : ""}${l.notes ? " · " + l.notes : ""}`).join("\n")}`;

    const r = await runMeteredOrPreview<BomResult>(
      { feature: "make-vs-buy", tier: "standard", prompt, json: true, maxTokens: 900, userId, preview: b.preview },
      () => mockAnalysis(b.lines),
    );

    return NextResponse.json({ ok: true, ...r.data, usingMock: r.preview, preview: r.preview, tokensCharged: r.tokensCharged });
  } catch (e) {
    if (e instanceof NeedTokensError) return tokensUpsellResponse(e);
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 400 });
  }
}

function mockAnalysis(lines: { name: string; qty: number; material?: string }[]): BomResult {
  return {
    lines: lines.map((l) => {
      const isStandardHardware = /screw|bolt|nut|washer|bearing|o-ring|spring/i.test(l.name);
      const isCustom = /bracket|housing|panel|mount|plate|adapter|enclosure/i.test(l.name);
      if (isStandardHardware) return { name: l.name, recommendation: "buy" as const, supplierIfBuy: "McMaster-Carr", reason: "Standard hardware — commodity item, no design value in making it." };
      if (isCustom) return { name: l.name, recommendation: "make" as const, supplierIfBuy: "", reason: "Custom part — 3DBuildBot can make in FDM, SLS, or CNC per material spec." };
      return { name: l.name, recommendation: "buy" as const, supplierIfBuy: "Digi-Key / Grainger", reason: "Likely a commodity electronic or mechanical part — check catalog before designing." };
    }),
  };
}
