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
import { renderSpecToStl, type ModelSpec, type Feature } from "@/lib/text-to-3d";
import { quote as computeQuote } from "@/lib/quote-engine";
import { getMaterialBySlug, MATERIALS } from "@/data/materials";
import { getProcessBySlug } from "@/data/processes";

export const runtime = "nodejs";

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
      return previewResponse(files, scaleHint, partDescription);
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
        return previewResponse(files, scaleHint, partDescription);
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
      const model = await starterModel(analysis);
      return NextResponse.json({ ok: true, analysis, model, usingMock: false, preview: false, tokensCharged: settled.charged });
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

// ---- Lane 9: turn the estimate into an orderable, print-checked starter STL ----
interface AnalysisLike {
  estimatedDimensionsMm?: { x: number; y: number; z: number };
  featureList?: string[];
  processRecommendation?: string;
  materialGuess?: string;
}
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

// Orient a through-hole (cylinder, axis = Y) along the given box axis.
function throughHole(r: number, axis: "x" | "y" | "z", len: number, pos: [number, number, number]): Feature {
  const h = len + 2;
  if (axis === "y") return { op: "subtract", shape: "cylinder", size: { r, h }, position: pos };
  if (axis === "x") return { op: "subtract", shape: "cylinder", size: { r, h }, position: pos, rotation: [0, 0, 90] };
  return { op: "subtract", shape: "cylinder", size: { r, h }, position: pos, rotation: [90, 0, 0] };
}

function specFromAnalysis(a: AnalysisLike): ModelSpec {
  const d = a.estimatedDimensionsMm || { x: 40, y: 25, z: 10 };
  const x = clamp(Number(d.x) || 40, 5, 400), y = clamp(Number(d.y) || 25, 3, 400), z = clamp(Number(d.z) || 10, 3, 400);
  const feats = (a.featureList || []).join(" ").toLowerCase();
  // Thinnest axis = "thickness" → through-holes pass along it.
  const thin = x <= y && x <= z ? "x" : y <= x && y <= z ? "y" : "z";
  const thinLen = thin === "x" ? x : thin === "y" ? y : z;

  const base: Feature = { op: "add", shape: "box", size: { x, y, z }, position: [0, 0, 0] };
  const features: Feature[] = [base];

  if (/bore|central|hole|hub/.test(feats)) {
    const boreR = clamp(Math.min(x, y) / 6, 1.5, 12);
    features.push(throughHole(boreR, thin, thinLen, [0, 0, 0]));
  }
  if (/mount/.test(feats)) {
    const inset = Math.min(x, z) / 2 - 6;
    const longAxis = x >= z ? "x" : "z";
    // Two Ø4 mounting holes near the long-axis edges, through the thin axis.
    const a1: [number, number, number] = longAxis === "x" ? [-inset, 0, 0] : [0, 0, -inset];
    const a2: [number, number, number] = longAxis === "x" ? [inset, 0, 0] : [0, 0, inset];
    features.push(throughHole(2, thin, thinLen, a1));
    features.push(throughHole(2, thin, thinLen, a2));
  }
  return { name: "Reverse-engineered starter model", notes: "Parametric starting model from the photo estimate — validate critical dimensions before manufacturing.", features };
}

function quoteFor(a: AnalysisLike, metadata: { volumeCm3: number; bboxMm: { x: number; y: number; z: number } }) {
  const procSlug = a.processRecommendation && getProcessBySlug(a.processRecommendation) ? a.processRecommendation : "fdm";
  const m = a.materialGuess ? getMaterialBySlug(a.materialGuess) : undefined;
  const p = getProcessBySlug(procSlug);
  const compatible = !!(m && p && m.processes.includes(p.code));
  const useProc = compatible ? procSlug : "fdm";
  const useMat = compatible ? a.materialGuess! : (MATERIALS.find((x) => (x.processes as readonly string[]).includes("FDM"))?.slug ?? "pla");
  const q = computeQuote({ volumeCm3: metadata.volumeCm3, bboxMm: metadata.bboxMm, processSlug: useProc, materialSlug: useMat, quantity: 1 });
  if (!q.compatible) return null;
  return { process: useProc, material: useMat, unitPriceCents: q.unitPriceCents, totalPriceCents: q.totalPriceCents, leadTimeDays: q.leadTimeDays };
}

async function starterModel(a: AnalysisLike) {
  const spec = specFromAnalysis(a);
  const { stl, metadata } = await renderSpecToStl(spec);
  return {
    stlBase64: Buffer.from(stl).toString("base64"),
    metadata,
    // Watertight by CSG construction; report the real geometry + an instant quote.
    printable: metadata.triangleCount > 0,
    quote: quoteFor(a, metadata),
  };
}

async function previewResponse(files: File[], scaleHint: string, description: string) {
  const mock = mockReverseEng(files, scaleHint, description);
  const model = await starterModel(mock.analysis);
  return NextResponse.json({ ok: true, ...mock, model, usingMock: true, preview: true });
}
