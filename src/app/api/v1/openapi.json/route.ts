// OpenAPI 3.1 description of the 3DBuildBot public REST API (BUILD-SPEC §3.9).
import { NextResponse } from "next/server";

export const dynamic = "force-static";

const SERVER = "https://www.3dbuildbot.com";

export function GET() {
  return NextResponse.json({
    openapi: "3.1.0",
    info: {
      title: "3DBuildBot API",
      version: "1.0.0",
      description: "Instant manufacturing quotes, a print-ready design catalog, and AI text-to-3D. Authenticate with a Bearer API key (create one in the dashboard).",
    },
    servers: [{ url: `${SERVER}/api/v1` }],
    security: [{ bearerAuth: [] }],
    components: {
      securitySchemes: { bearerAuth: { type: "http", scheme: "bearer" } },
    },
    paths: {
      "/quotes": {
        post: {
          summary: "Instant quote for a part",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["part", "process", "material", "quantity"],
                  properties: {
                    part: { type: "object", properties: { name: { type: "string" }, volumeCm3: { type: "number" }, bboxMm: { type: "object" }, triangleCount: { type: "number" } } },
                    process: { type: "string", enum: ["fdm", "sls", "sla", "mjf", "cnc-machining"] },
                    material: { type: "string" },
                    quantity: { type: "integer", minimum: 1 },
                  },
                },
              },
            },
          },
          responses: { "200": { description: "Quote" }, "401": { description: "Unauthorized" }, "429": { description: "Rate limited" } },
        },
      },
      "/quote/optimize": {
        post: {
          summary: "Price a part across every process × material and rank cheapest / fastest / best value",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["part", "quantity"],
                  properties: {
                    part: { type: "object", properties: { name: { type: "string" }, volumeCm3: { type: "number" }, bboxMm: { type: "object" }, triangleCount: { type: "number" } } },
                    quantity: { type: "integer", minimum: 1 },
                    finish: { type: "string" },
                    expedite: { type: "string", enum: ["standard", "economy", "rush2", "rush1", "weekend"] },
                    itarOnly: { type: "boolean" },
                  },
                },
              },
            },
          },
          responses: { "200": { description: "Ranked options + cheapest/fastest/best-value picks" }, "401": { description: "Unauthorized" }, "429": { description: "Rate limited" } },
        },
      },
      "/catalog": {
        get: {
          summary: "List catalog products",
          parameters: [
            { name: "limit", in: "query", schema: { type: "integer", maximum: 100 } },
            { name: "offset", in: "query", schema: { type: "integer" } },
          ],
          responses: { "200": { description: "Products" }, "401": { description: "Unauthorized" } },
        },
      },
      "/text-to-3d": {
        post: {
          summary: "Generate a parametric 3D model (STL) from text",
          requestBody: {
            required: true,
            content: { "application/json": { schema: { type: "object", required: ["prompt"], properties: { prompt: { type: "string" }, preview: { type: "boolean" } } } } },
          },
          responses: { "200": { description: "Model spec + metadata + base64 STL" }, "402": { description: "Insufficient tokens" }, "401": { description: "Unauthorized" } },
        },
      },
    },
    "x-mcp": { url: `${SERVER}/api/mcp`, transport: "http-jsonrpc" },
  });
}
