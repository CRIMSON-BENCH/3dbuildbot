// AI-plugin discovery manifest (BUILD-SPEC §3.9) — Claude-first, cross-ecosystem. Points to the
// OpenAPI spec and the MCP endpoint so AI clients can connect.
import { NextResponse } from "next/server";

export const dynamic = "force-static";
const SERVER = "https://www.3dbuildbot.com";

export function GET() {
  return NextResponse.json({
    schema_version: "v1",
    name_for_human: "3DBuildBot",
    name_for_model: "threedbuildbot",
    description_for_human: "Instant manufacturing quotes, a print-ready design catalog, and AI text-to-3D.",
    description_for_model:
      "Quote parts for FDM/SLS/SLA/MJF/CNC manufacturing, search the print-ready design catalog, and generate parametric 3D models (STL) from plain-English descriptions. Authenticate with a Bearer API key.",
    auth: { type: "user_http", authorization_type: "bearer" },
    api: { type: "openapi", url: `${SERVER}/api/v1/openapi.json` },
    mcp: { url: `${SERVER}/api/mcp`, transport: "http-jsonrpc" },
    logo_url: `${SERVER}/icon.png`,
    contact_email: "hello@3dbuildbot.com",
    legal_info_url: `${SERVER}/terms`,
  });
}
