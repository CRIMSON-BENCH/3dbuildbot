// AI-assisted creator listings — draft a complete §3.7 store listing from a short design
// description, to seed the marketplace fast. Claude writes it via cb-core meteredGenerate
// (token-gated); a free deterministic template runs with no spend. Never invents certifications
// or guarantees (house rule); the creator reviews + edits before publishing.
import { NextResponse } from "next/server";
import { z } from "zod";
import { guard } from "@/lib/abuse-guard";
import { getAuthedUserId, runMeteredOrPreview, NeedTokensError, tokensUpsellResponse } from "@/lib/ai";

const schema = z.object({
  name: z.string().min(2).max(120),
  description: z.string().max(1000).optional(),
  category: z.string().max(40).optional(),
  preview: z.boolean().optional(),
});
type Body = z.infer<typeof schema>;

interface Draft {
  name: string;
  tagline: string;
  family: "pack" | "kit" | "design";
  whoFor: string[];
  whatsInside: string[];
  outcomes: string[];
  faq: { question: string; answer: string }[];
  keywords: string;
  suggestedPriceUsd: { personal: number; commercial: number };
}

function deterministicDraft(b: Body): Draft {
  const name = b.name.trim();
  const low = name.toLowerCase();
  const family: Draft["family"] = /pack|set|bundle/.test(low) ? "pack" : /kit|system/.test(low) ? "kit" : "design";
  return {
    name,
    tagline: `${name} — a print-ready design${b.description ? `: ${b.description.split(".")[0]}` : ""}.`.slice(0, 160),
    family,
    whoFor: ["Makers who want a proven, print-first design", "Small teams that need it repeatable", "Anyone tired of re-modelling the basics"],
    whatsInside: ["STL ready to slice", "A recommended-settings note", "A sizing / fit guide"],
    outcomes: ["Prints without supports on a common FDM printer", "Dimensionally consistent across reprints", "Edit-friendly for your exact fit"],
    faq: [
      { question: "What printer settings?", answer: "0.2mm layers, 3 walls, 20% infill in PLA or PETG is a safe start." },
      { question: "Can I sell what I print?", answer: "Yes with the commercial license — you may sell finished printed parts; reselling the source files is never permitted." },
    ],
    keywords: `${low} 3d print stl ${family} design`,
    suggestedPriceUsd: { personal: 7, commercial: 24 },
  };
}

export async function POST(req: Request) {
  const blocked = guard(req, "ai-cheap");
  if (blocked) return blocked;
  try {
    const b = schema.parse(await req.json());
    const userId = await getAuthedUserId();
    const r = await runMeteredOrPreview<Draft>(
      {
        feature: "listing-draft",
        tier: "standard",
        json: true,
        maxTokens: 1200,
        userId,
        preview: b.preview,
        system:
          "You are a 3DBuildBot marketplace copywriter. Draft a complete, honest store listing for a 3D-printable design. Return STRICT JSON: { name, tagline, family ('pack'|'kit'|'design'), whoFor (3 strings), whatsInside (3-5), outcomes (3), faq (2-3 {question,answer}), keywords (space-separated), suggestedPriceUsd {personal, commercial} }. Confident, specific, no marketing fluff. Never invent certifications, standards compliance, or performance guarantees.",
        prompt: `Design name: ${b.name}\n${b.description ? `Details: ${b.description}\n` : ""}${b.category ? `Category hint: ${b.category}\n` : ""}Draft the full listing as JSON.`,
      },
      () => deterministicDraft(b),
    );
    const draft = r.data && typeof r.data === "object" && (r.data as Draft).name ? (r.data as Draft) : deterministicDraft(b);
    return NextResponse.json({ ok: true, draft, preview: r.preview });
  } catch (e) {
    if (e instanceof NeedTokensError) return tokensUpsellResponse(e);
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 400 });
  }
}
