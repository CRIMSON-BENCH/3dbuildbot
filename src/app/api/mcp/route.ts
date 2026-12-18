// 3DBuildBot MCP server (BUILD-SPEC §3.9) — JSON-RPC 2.0 over HTTP. Exposes the whole manufacturing
// loop as MCP tools so Claude (and any MCP client) can quote a part, DFM-check it, search the
// catalog, generate a 3D model, and place an order end-to-end — the first factory an AI agent can
// quote → DFM → order over MCP. tools/call requires the same Bearer API key as the REST API; a
// flagged part needs explicit dfmAck, and payment is always completed by the human via the returned
// checkout URL (this server never charges a card).
import { NextResponse } from "next/server";
import { authApiKey, type ApiContext } from "@/lib/api-auth";
import { quote as computeQuote } from "@/lib/quote-engine";
import { optimizeQuote } from "@/lib/quote-optimizer";
import { listCatalogProducts, catalogProductId } from "@/lib/catalog";
import { catalogPrintability } from "@/lib/printability";
import { previewSpec, renderSpecToStl } from "@/lib/text-to-3d";
import { analyzeDfm } from "@/lib/product-ai";
import { createCheckoutSession } from "@/lib/stripe";
import { db } from "@/lib/db";
import { quoteId, orderId } from "@/lib/ids";

const SERVER_INFO = { name: "3dbuildbot", version: "1.0.0" };
const PROTOCOL_VERSION = "2024-11-05";

const TOOLS = [
  {
    name: "get_quote",
    description: "Get an instant manufacturing quote for a part (FDM, SLS, SLA, MJF, or 5-axis CNC).",
    inputSchema: {
      type: "object",
      properties: {
        volumeCm3: { type: "number", description: "Part volume in cm³" },
        bboxMm: { type: "object", properties: { x: { type: "number" }, y: { type: "number" }, z: { type: "number" } }, required: ["x", "y", "z"] },
        process: { type: "string", enum: ["fdm", "sls", "sla", "mjf", "cnc-machining"] },
        material: { type: "string", description: "Material slug, e.g. pla, abs, aluminum-6061" },
        quantity: { type: "integer", minimum: 1 },
      },
      required: ["volumeCm3", "bboxMm", "process", "material", "quantity"],
    },
  },
  {
    name: "optimize_quote",
    description: "Price a part across EVERY process (FDM, SLS, SLA, MJF, 5-axis CNC) and every compatible material at once, then return the ranked options plus the cheapest, fastest and best-value picks (each with print-success odds). Use this to choose how to make a part before get_quote / create_order.",
    inputSchema: {
      type: "object",
      properties: {
        volumeCm3: { type: "number", description: "Part volume in cm³" },
        bboxMm: { type: "object", properties: { x: { type: "number" }, y: { type: "number" }, z: { type: "number" } }, required: ["x", "y", "z"] },
        quantity: { type: "integer", minimum: 1 },
        itarOnly: { type: "boolean", description: "Restrict to ITAR-eligible materials." },
      },
      required: ["volumeCm3", "bboxMm", "quantity"],
    },
  },
  {
    name: "search_catalog",
    description: "Search 3DBuildBot's design catalog (print-ready, licensed design packs). Each result includes an up-front printSuccess score (0–100) and a `guaranteed` flag (true = Print-Guaranteed: prints to spec or we reprint free). Rank by printSuccess when a human wants a safe print.",
    inputSchema: { type: "object", properties: { limit: { type: "integer", minimum: 1, maximum: 50 } } },
  },
  {
    name: "generate_3d",
    description: "Generate a parametric 3D model from a plain-English description (returns a design spec + metadata; fetch the full STL via POST /api/v1/text-to-3d).",
    inputSchema: { type: "object", properties: { prompt: { type: "string" } }, required: ["prompt"] },
  },
  {
    name: "check_dfm",
    description: "Design-for-manufacturing check for a part's geometry on a process/material. Returns a printability verdict (summary + issues: info/warn/error) with no spend. Run this before create_order.",
    inputSchema: {
      type: "object",
      properties: {
        volumeCm3: { type: "number" },
        bboxMm: { type: "object", properties: { x: { type: "number" }, y: { type: "number" }, z: { type: "number" } }, required: ["x", "y", "z"] },
        process: { type: "string", enum: ["fdm", "sls", "sla", "mjf", "cnc-machining"] },
        material: { type: "string" },
        quantity: { type: "integer", minimum: 1 },
      },
      required: ["volumeCm3", "bboxMm", "process", "material"],
    },
  },
  {
    name: "create_order",
    description: "Place a manufacturing order: computes + saves a quote, enforces the DFM gate, and returns an order id + a Stripe checkout URL for the human to complete payment. If the part has DFM warnings/errors, the call returns dfm_approval_required — re-call with dfmAck:true to approve. Payment is always completed by the human via the returned checkoutUrl; this never charges a card.",
    inputSchema: {
      type: "object",
      properties: {
        volumeCm3: { type: "number" },
        bboxMm: { type: "object", properties: { x: { type: "number" }, y: { type: "number" }, z: { type: "number" } }, required: ["x", "y", "z"] },
        process: { type: "string", enum: ["fdm", "sls", "sla", "mjf", "cnc-machining"] },
        material: { type: "string" },
        quantity: { type: "integer", minimum: 1 },
        partName: { type: "string" },
        dfmAck: { type: "boolean", description: "Set true to approve a part the DFM check flagged." },
      },
      required: ["volumeCm3", "bboxMm", "process", "material", "quantity"],
    },
  },
];

function rpc(id: unknown, result: unknown) {
  return NextResponse.json({ jsonrpc: "2.0", id: id ?? null, result });
}
function rpcError(id: unknown, code: number, message: string) {
  return NextResponse.json({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });
}

export async function POST(req: Request) {
  let body: { id?: unknown; method?: string; params?: Record<string, unknown> };
  try {
    body = await req.json();
  } catch {
    return rpcError(null, -32700, "Parse error");
  }
  const { id, method, params } = body ?? {};

  if (method === "initialize") {
    return rpc(id, { protocolVersion: PROTOCOL_VERSION, capabilities: { tools: {} }, serverInfo: SERVER_INFO });
  }
  if (method === "notifications/initialized" || method === "notifications/cancelled") {
    return new NextResponse(null, { status: 202 });
  }
  if (method === "tools/list") {
    return rpc(id, { tools: TOOLS });
  }
  if (method === "tools/call") {
    const ctx = await authApiKey(req);
    if (ctx instanceof NextResponse) return rpcError(id, -32001, "Unauthorized: provide a Bearer API key");
    const name = (params?.name as string) ?? "";
    const args = (params?.arguments as Record<string, unknown>) ?? {};
    const origin = new URL(req.url).origin;
    try {
      const text = await runTool(name, args, ctx, origin);
      return rpc(id, { content: [{ type: "text", text }] });
    } catch (e) {
      return rpc(id, { content: [{ type: "text", text: `Error: ${(e as Error).message}` }], isError: true });
    }
  }
  return rpcError(id ?? null, -32601, `Method not found: ${method}`);
}

function parsePart(args: Record<string, unknown>) {
  const bbox = (args.bboxMm as { x: number; y: number; z: number }) ?? { x: 0, y: 0, z: 0 };
  return {
    volumeCm3: Number(args.volumeCm3) || 0,
    bboxMm: bbox,
    processSlug: String(args.process ?? "fdm"),
    materialSlug: String(args.material ?? "pla"),
    quantity: Math.max(1, Number(args.quantity) || 1),
  };
}

async function runTool(name: string, args: Record<string, unknown>, ctx: ApiContext, origin: string): Promise<string> {
  if (name === "get_quote") {
    const bbox = (args.bboxMm as { x: number; y: number; z: number }) ?? { x: 0, y: 0, z: 0 };
    const q = computeQuote({
      volumeCm3: Number(args.volumeCm3) || 0,
      bboxMm: bbox,
      processSlug: String(args.process ?? "fdm"),
      materialSlug: String(args.material ?? "pla"),
      quantity: Math.max(1, Number(args.quantity) || 1),
    });
    return JSON.stringify(q);
  }
  if (name === "optimize_quote") {
    const bbox = (args.bboxMm as { x: number; y: number; z: number }) ?? { x: 0, y: 0, z: 0 };
    const r = optimizeQuote({
      volumeCm3: Number(args.volumeCm3) || 0,
      bboxMm: bbox,
      quantity: Math.max(1, Number(args.quantity) || 1),
      itarOnly: Boolean(args.itarOnly),
    });
    const shape = (o: NonNullable<typeof r.bestValue>) => ({
      process: o.processSlug, material: o.materialSlug, itarEligible: o.itarEligible,
      unitPriceCents: o.unitPriceCents, totalPriceCents: o.totalPriceCents,
      leadTimeDays: o.leadTimeDays, printSuccess: o.successScore, valueScore: o.valueScore,
    });
    return JSON.stringify({
      count: r.count,
      bestValue: r.bestValue ? shape(r.bestValue) : null,
      cheapest: r.cheapest ? shape(r.cheapest) : null,
      fastest: r.fastest ? shape(r.fastest) : null,
      options: r.options.slice(0, 15).map(shape),
    });
  }
  if (name === "search_catalog") {
    const limit = Math.min(50, Math.max(1, Number(args.limit) || 10));
    const products = await listCatalogProducts({ limit });
    return JSON.stringify(products.map((p) => {
      const pr = catalogPrintability(p.model);
      return { id: catalogProductId(p), slug: p.slug, name: p.name, tagline: p.tagline, printSuccess: pr?.score ?? null, guaranteed: pr?.guaranteed ?? false, url: `https://www.3dbuildbot.com/store/${p.slug}` };
    }));
  }
  if (name === "generate_3d") {
    const prompt = String(args.prompt ?? "");
    if (prompt.length < 3) throw new Error("prompt is required");
    const spec = previewSpec(prompt);
    const { metadata } = await renderSpecToStl(spec);
    return JSON.stringify({ name: spec.name, notes: spec.notes, metadata, note: "Preview spec. Fetch the full STL via POST /api/v1/text-to-3d." });
  }
  if (name === "check_dfm") {
    const part = parsePart(args);
    const dfm = await analyzeDfm({ ...part, name: String(args.partName ?? "part") }, { preview: true });
    return JSON.stringify({ summary: dfm.summary, issues: dfm.issues });
  }
  if (name === "create_order") {
    const part = parsePart(args);
    const partName = String(args.partName ?? "Agent order part");
    const priced = computeQuote(part);
    if (!priced.compatible) return JSON.stringify({ ok: false, error: priced.reason ?? "incompatible" });

    // DFM gate (same policy as the web checkout, Lane 5): flagged parts need explicit approval.
    const dfm = await analyzeDfm({ ...part, name: partName }, { preview: true });
    const blocking = dfm.issues.filter((i) => i.level === "warn" || i.level === "error");
    if (blocking.length > 0 && !args.dfmAck) {
      return JSON.stringify({ ok: false, error: "dfm_approval_required", dfm: { summary: dfm.summary, issues: blocking }, note: "Re-call create_order with dfmAck:true to approve the repaired/flagged part and proceed." });
    }

    const owner = await db.users.findById(ctx.key.ownerId);
    const now = Date.now();
    const qId = quoteId();
    await db.quotes.create({
      id: qId, ownerId: ctx.key.ownerId, teamId: ctx.teamId, partId: "",
      process: part.processSlug, material: part.materialSlug, quantity: part.quantity,
      unitPriceCents: priced.unitPriceCents, totalPriceCents: priced.totalPriceCents, currency: "USD",
      leadTimeDays: priced.leadTimeDays, expiresAt: now + 30 * 24 * 60 * 60 * 1000, status: "pending",
      createdAt: now, dfmSummary: dfm.summary, dfmIssues: dfm.issues, costDrivers: priced.costDrivers,
    });
    const oId = orderId();
    const checkout = await createCheckoutSession({
      lines: [{ name: `${part.processSlug.toUpperCase()} · ${part.materialSlug} · qty ${part.quantity}`, description: `Quote ${qId} · ${partName} · ships in ${priced.leadTimeDays}`, amountCents: priced.unitPriceCents, quantity: part.quantity }],
      customerEmail: owner?.email ?? "orders@3dbuildbot.com",
      metadata: { orderId: oId, quoteId: qId, teamId: ctx.teamId, ownerId: ctx.key.ownerId, via: "mcp" },
      successUrl: `${origin}/order/${oId}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${origin}/dashboard/quotes`,
    });
    await db.orders.create({
      id: oId, quoteId: qId, ownerId: ctx.key.ownerId, teamId: ctx.teamId, status: "quoted",
      totalPaidCents: 0, currency: "USD", stripeSessionId: checkout.id,
      timeline: [{ at: now, status: "quoted", note: `Order created via MCP agent${blocking.length ? ` (DFM approved: ${blocking.length} issue${blocking.length > 1 ? "s" : ""})` : ""}` }],
      createdAt: now, updatedAt: now,
    });
    await db.audit.log({ teamId: ctx.teamId, actorId: ctx.key.ownerId, action: "order.create.mcp", entity: "order", entityId: oId });
    return JSON.stringify({ ok: true, orderId: oId, quoteId: qId, unitPriceCents: priced.unitPriceCents, totalPriceCents: priced.totalPriceCents, leadTimeDays: priced.leadTimeDays, checkoutUrl: checkout.url, demo: checkout.demo, note: "Payment is completed by the human via checkoutUrl; this call never charges a card." });
  }
  throw new Error(`Unknown tool: ${name}`);
}

export async function GET() {
  // Simple discovery for humans hitting the endpoint in a browser.
  return NextResponse.json({ server: SERVER_INFO, protocol: PROTOCOL_VERSION, transport: "http-jsonrpc", tools: TOOLS.map((t) => t.name), note: "POST JSON-RPC 2.0 here. tools/call needs a Bearer API key." });
}
