// Reverse-engineer a part from photo(s) via Claude Opus vision (BUILD-SPEC §6.2 — owner feature).
// Accepts multipart: images[] + optional scale/description. Returns a dimensioned proposal.
//
// Token-gated (§3.3): real vision AI runs ONLY for a signed-in user with wallet balance, wrapped
// debit → run → settle. Anonymous users, no balance (pre-live), or ?preview get the free preview.
//
// NOTE: cb-core's text-only `ai.meteredGenerate` can't carry image blocks, so this route meters a
// direct Opus multimodal call against the SAME wallet client (@crimson-bench/core/wallet). When
// cb-core gains a multimodal meteredGenerate, converge this onto it. (Flagged to the mother session.)
import { NextResponse } from "next/server";
import { guard } from "@/lib/abuse-guard";
import { getCurrentUser } from "@/lib/auth";
import { getAuthedUserId, MODELS, isClaudeConfigured } from "@/lib/ai";
import { getWallet, InsufficientTokensError, WalletNotConfiguredError, WalletError } from "@crimson-bench/core/wallet";

const MAX_IMAGES_ANON = 1;
const MAX_IMAGES_AUTH = 3;
const MAX_IMAGES_PAID = 6;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB per image

type Media = "image/jpeg" | "image/png" | "image/gif" | "image/webp";
function mediaType(t: string): Media {
  return (["image/jpeg", "image/png", "image/gif", "image/webp"] as const).includes(t as Media) ? (t as Media) : "image/jpeg";
}
function stripFence(s: string): string {
  const m = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return (m ? m[1] : s).trim();
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  // Vision is expensive — hard-gate anonymous requests to the strict category.
  const blocked = guard(req, "ai-vision");
  if (blocked) return blocked;

  try {
    const form = await req.formData();
    const files = form.getAll("images") as File[];
    const scaleHint = String(form.get("scaleHint") || "US quarter (24.26mm)");
    const partDescription = String(form.get("description") || "");
    const wantPreview = ["1", "true"].includes(String(form.get("preview") || ""));
    if (files.length === 0) return NextResponse.json({ ok: false, error: "no_images" }, { status: 400 });

    const maxImages = !user ? MAX_IMAGES_ANON : (user.plan === "free" ? MAX_IMAGES_AUTH : MAX_IMAGES_PAID);
    if (files.length > maxImages) {
      return NextResponse.json({
        ok: false,
        error: !user
          ? `Anonymous users get ${MAX_IMAGES_ANON} image. Sign up (free) for ${MAX_IMAGES_AUTH}, or upgrade for ${MAX_IMAGES_PAID}.`
          : `Your plan supports up to ${maxImages} images per analysis. Upgrade for more.`,
      }, { status: 402 });
    }
    for (const f of files) {
      if (f.size > MAX_IMAGE_BYTES) return NextResponse.json({ ok: false, error: `Image ${f.name} exceeds 5MB limit` }, { status: 413 });
    }

    const userId = await getAuthedUserId();
    const canRealAI = !!userId && isClaudeConfigured() && !wantPreview;
    if (!canRealAI) {
      return NextResponse.json({ ok: true, ...mockReverseEng(files, scaleHint, partDescription), usingMock: true, preview: true });
    }

    // --- Token-gated Opus vision: debit → run → settle ---
    const wallet = getWallet();
    const estTokens = 1600 * files.length + 1400;
    let reservation;
    try {
      reservation = await wallet.debit({ userId: userId!, estTokens, feature: "reverse-engineer" });
    } catch (e) {
      if (e instanceof InsufficientTokensError) {
        return NextResponse.json({ ok: false, error: "insufficient_tokens", balance: e.balance, needed: e.needed, upsellUrl: e.upsellUrl ?? "/pricing" }, { status: 402 });
      }
      if (e instanceof WalletNotConfiguredError || e instanceof WalletError) {
        // Wallet not live yet — degrade to the free preview so the feature still demos.
        return NextResponse.json({ ok: true, ...mockReverseEng(files, scaleHint, partDescription), usingMock: true, preview: true });
      }
      throw e;
    }

    try {
      const { default: Anthropic } = await import("@anthropic-ai/sdk");
      const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! });
      const imageBlocks = await Promise.all(files.slice(0, 6).map(async (f) => ({
        type: "image" as const,
        source: { type: "base64" as const, media_type: mediaType(f.type), data: Buffer.from(await f.arrayBuffer()).toString("base64") },
      })));
      const prompt = `You are a reverse-engineering CAD engineer. The user uploaded ${files.length} photo(s) of a broken or obsolete part they need replaced. Scale reference: ${scaleHint}.
User description: ${partDescription || "None provided."}

Return STRICT JSON only:
{
  "summary": "one-paragraph description of what the part is",
  "estimatedDimensionsMm": { "x": number, "y": number, "z": number },
  "estimatedVolumeCm3": number,
  "materialGuess": "material slug from: pa12-nylon, aluminum-6061, stainless-steel-303, polycarbonate, abs, delrin-pom",
  "processRecommendation": "fdm | sls | sla | cnc-machining | mjf",
  "featureList": ["notable features"],
  "confidence": 0.0-1.0,
  "notes": "engineering notes for the customer",
  "manufacturable": true
}`;

      const resp = await client.messages.create({
        model: MODELS.premium,
        max_tokens: 1200,
        messages: [{ role: "user", content: [...imageBlocks, { type: "text" as const, text: prompt }] }],
      });
      const text = resp.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("");
      const analysis = JSON.parse(stripFence(text));
      const actualTokens = resp.usage ? resp.usage.input_tokens + resp.usage.output_tokens : estTokens;
      const settled = await wallet.settle({ ref: reservation.ref, actualTokens });
      return NextResponse.json({ ok: true, analysis, usingMock: false, preview: false, tokensCharged: settled.charged });
    } catch (e) {
      await wallet.refund({ ref: reservation.ref }).catch(() => {});
      return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 400 });
    }
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 400 });
  }
}

function mockReverseEng(files: File[], scaleHint: string, description: string) {
  const seed = files.reduce((a, f) => a + f.size, 0);
  return {
    analysis: {
      summary: `Analyzed ${files.length} photo(s). ${description ? "User described: " + description + ". " : ""}Detected a rectangular bracket-style component with mounting features and a central bore. Scale reference: ${scaleHint}.`,
      estimatedDimensionsMm: { x: 40 + (seed % 30), y: 25 + ((seed >> 3) % 20), z: 6 + ((seed >> 6) % 8) },
      estimatedVolumeCm3: 8 + ((seed % 30) / 3),
      materialGuess: "aluminum-6061",
      processRecommendation: "cnc-machining",
      featureList: ["Central Ø8mm bore", "Two Ø4mm mounting holes on 30mm centers", "3mm radiused corners", "Chamfered edges", "1.6μm surface finish"],
      confidence: 0.68,
      notes: "Free preview (no AI spend). Sign in and add tokens to run real Claude Opus vision. Upload orthogonal views (top, front, side) + a coin for scale, and call out any features that must match exactly.",
      manufacturable: true,
    },
  };
}
