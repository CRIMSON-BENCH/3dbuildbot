// 3DBuildBot MCP server (BUILD-SPEC §3.9) — JSON-RPC 2.0 over HTTP. Exposes the same capabilities
// as the REST API as MCP tools so Claude (and any MCP client) can quote parts, search the catalog,
// and generate 3D models. tools/call requires the same Bearer API key as the REST API.
import { NextResponse } from "next/server";
import { authApiKey } from "@/lib/api-auth";
import { quote as computeQuote } from "@/lib/quote-engine";
import { listCatalogProducts, catalogProductId } from "@/lib/catalog";
import { previewSpec, renderSpecToStl } from "@/lib/text-to-3d";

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
    name: "search_catalog",
    description: "Search 3DBuildBot's design catalog (print-ready, licensed design packs).",
    inputSchema: { type: "object", properties: { limit: { type: "integer", minimum: 1, maximum: 50 } } },
  },
  {
    name: "generate_3d",
    description: "Generate a parametric 3D model from a plain-English description (returns a design spec + metadata; fetch the full STL via POST /api/v1/text-to-3d).",
    inputSchema: { type: "object", properties: { prompt: { type: "string" } }, required: ["prompt"] },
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
    try {
      const text = await runTool(name, args);
      return rpc(id, { content: [{ type: "text", text }] });
    } catch (e) {
      return rpc(id, { content: [{ type: "text", text: `Error: ${(e as Error).message}` }], isError: true });
    }
  }
  return rpcError(id ?? null, -32601, `Method not found: ${method}`);
}

async function runTool(name: string, args: Record<string, unknown>): Promise<string> {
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
  if (name === "search_catalog") {
    const limit = Math.min(50, Math.max(1, Number(args.limit) || 10));
    const products = await listCatalogProducts({ limit });
    return JSON.stringify(products.map((p) => ({ id: catalogProductId(p), slug: p.slug, name: p.name, tagline: p.tagline, url: `https://www.3dbuildbot.com/store/${p.slug}` })));
  }
  if (name === "generate_3d") {
    const prompt = String(args.prompt ?? "");
    if (prompt.length < 3) throw new Error("prompt is required");
    const spec = previewSpec(prompt);
    const { metadata } = await renderSpecToStl(spec);
    return JSON.stringify({ name: spec.name, notes: spec.notes, metadata, note: "Preview spec. Fetch the full STL via POST /api/v1/text-to-3d." });
  }
  throw new Error(`Unknown tool: ${name}`);
}

export async function GET() {
  // Simple discovery for humans hitting the endpoint in a browser.
  return NextResponse.json({ server: SERVER_INFO, protocol: PROTOCOL_VERSION, transport: "http-jsonrpc", tools: TOOLS.map((t) => t.name), note: "POST JSON-RPC 2.0 here. tools/call needs a Bearer API key." });
}
