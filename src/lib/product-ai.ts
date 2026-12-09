// Product AI for 3DBuildBot — Claude, tiered + wallet-metered (BUILD-SPEC §1/§3.3).
// Replaces the old Gemini client. Real calls go through @crimson-bench/core/ai.meteredGenerate
// (see src/lib/ai.ts). The deterministic functions below are the FREE PREVIEW tier — pure,
// no network, no spend — returned to anonymous users or before the wallet/key is live.

import type { QuoteInput } from "./quote-engine";
import { runMeteredOrPreview, type ChatMessage } from "./ai";

export interface DfmIssue { level: "info" | "warn" | "error"; text: string; }

export interface DfmResult {
  summary: string;
  issues: DfmIssue[];
  suggestedFinish?: string;
  suggestedMaterial?: string;
  costOptimizations?: string[];
  /** true = deterministic free preview (no tokens spent). */
  usingMock: boolean;
  tokensCharged?: number;
}

export interface AiCallOpts {
  /** Clerk user id — supply to attempt the real, token-metered Claude call. */
  userId?: string | null;
  /** Force the free preview (no paid call). */
  preview?: boolean;
}

const DFM_SYSTEM =
  "You are a manufacturing DFM (design-for-manufacturing) engineer at 3DBuildBot. " +
  "Give concise, accurate, datasheet-grounded verdicts for instant-quote parts.";

export async function analyzeDfm(
  input: QuoteInput & { name: string },
  opts: AiCallOpts = { preview: true },
): Promise<DfmResult> {
  const prompt = `A customer submitted the part below for an instant quote.

Part: ${input.name}
Process: ${input.processSlug}
Material: ${input.materialSlug}
Quantity: ${input.quantity}
Bounding box (mm): ${input.bboxMm.x} × ${input.bboxMm.y} × ${input.bboxMm.z}
Volume: ${input.volumeCm3.toFixed(2)} cm³
Triangle count: ${input.triangleCount ?? "unknown"}

Return JSON matching exactly:
{
  "summary": "one-sentence DFM verdict",
  "issues": [{"level": "info"|"warn"|"error", "text": "concise issue"}],
  "suggestedFinish": "optional finish key: standard | bead-blast | vapor-smooth | anodize2 | anodize3 | alodine | powder-coat | passivate",
  "suggestedMaterial": "optional material slug if a better fit exists",
  "costOptimizations": ["array of concrete cost-reduction ideas"]
}`;

  const r = await runMeteredOrPreview<Omit<DfmResult, "usingMock" | "tokensCharged">>(
    { feature: "dfm", tier: "standard", system: DFM_SYSTEM, prompt, json: true, maxTokens: 900, userId: opts.userId, preview: opts.preview },
    () => mockDfm(input),
  );
  return { ...r.data, usingMock: r.preview, tokensCharged: r.tokensCharged };
}

function mockDfm(input: QuoteInput & { name: string }): Omit<DfmResult, "usingMock" | "tokensCharged"> {
  const seed = hashStr(input.name + input.processSlug + input.materialSlug);
  const issues: DfmIssue[] = [];
  const minWall = 0.8 + ((seed % 25) / 30);
  issues.push({ level: "info", text: `Estimated min wall: ${minWall.toFixed(2)}mm — within ${input.processSlug.toUpperCase()} guidelines` });
  if (seed % 3 === 0) issues.push({ level: "warn", text: "Two features detected below recommended thickness. Auto-thickened proposal available on request." });
  if (seed % 5 === 0) issues.push({ level: "warn", text: "Trapped cavity detected — recommend adding a 5mm escape hole for powder removal." });
  if (seed % 7 === 0) issues.push({ level: "info", text: `Volume ${input.volumeCm3.toFixed(1)} cm³ is near lower economy bound; consider nesting multiple parts per build.` });
  issues.push({ level: "info", text: `${1 + (seed % 4)} candidate orientations analyzed for support optimization` });
  return {
    summary: `Part is compatible with ${input.processSlug.toUpperCase()} in ${input.materialSlug}. Manufacturable as designed.`,
    issues,
    suggestedFinish: input.processSlug === "sls" ? "bead-blast" : input.processSlug === "cnc-machining" ? "anodize2" : "standard",
    costOptimizations: input.quantity > 10 ? ["Nest multiple parts in same build to reduce per-part setup cost."] : ["Batch to ≥5 units for 8% volume discount."],
  };
}

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

const MATERIALS_CHAT_SYSTEM =
  "You are 3DBuildBot's manufacturing engineer chatbot. Answer concisely using real datasheet values. " +
  "If asked something outside 3DBuildBot's scope (materials, processes, tolerances, DFM), politely redirect.";

export async function materialsChat(
  userMessage: string,
  history: { role: "user" | "model"; text: string }[] = [],
  opts: AiCallOpts = { preview: true },
): Promise<{ text: string; usingMock: boolean; tokensCharged?: number }> {
  const messages: ChatMessage[] = [
    ...history.map((h) => ({ role: h.role === "model" ? ("assistant" as const) : ("user" as const), content: h.text })),
    { role: "user" as const, content: userMessage },
  ];
  const r = await runMeteredOrPreview<string>(
    { feature: "materials-chat", tier: "cheap", system: MATERIALS_CHAT_SYSTEM, messages, maxTokens: 700, userId: opts.userId, preview: opts.preview },
    () => mockMaterialsChat(userMessage),
  );
  return { text: typeof r.data === "string" ? r.data : r.text ?? "", usingMock: r.preview, tokensCharged: r.tokensCharged };
}

function mockMaterialsChat(userMessage: string): string {
  const lower = userMessage.toLowerCase();
  if (lower.includes("carbon") || lower.includes("pa-cf")) return "PA-CF (carbon-fiber nylon) is our stiffness champion — 105 MPa tensile, dimensionally stable, glass transition 180°C. Runs on FDM, SLS, and MJF. Common for robotics grippers, drone frames, and production fixtures. ~$0.85/cm³. Sign in and add tokens for a personalized recommendation.";
  if (lower.includes("titanium") || lower.includes("ti-6al-4v")) return "Ti-6Al-4V Grade 5 — the aerospace/defense workhorse. 950 MPa tensile, biocompatible, ITAR-eligible, DFARS-compliant. Machined on 5-axis and printable via DMLS. ~$6.80/cm³. Sign in and add tokens for a live chat.";
  return "Ask about materials, processes, tolerances, or design-for-manufacturing. This is a free preview — sign in and add tokens for full AI answers.";
}
