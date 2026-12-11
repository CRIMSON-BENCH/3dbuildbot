// Shared Bearer-API-key auth + rate limit for the public REST API and MCP server (BUILD-SPEC §3.9).
// Same keys + plan-based rate limits as /api/v1/quotes.
import { NextResponse } from "next/server";
import crypto from "crypto";
import { db, type ApiKey } from "@/lib/db";
import { checkRate, checkDailyBudget, rateLimitHeaders } from "@/lib/rate-limit";

export interface ApiContext {
  key: ApiKey;
  teamId: string;
  plan: string;
  rlHeaders: Record<string, string>;
}

export function bearerFrom(req: Request): string {
  return req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim() || "";
}

/** Authenticate + rate-limit an API request. Returns the context, or a NextResponse to return as-is. */
export async function authApiKey(req: Request, bearerOverride?: string): Promise<ApiContext | NextResponse> {
  const bearer = bearerOverride ?? bearerFrom(req);
  if (!bearer) return NextResponse.json({ error: "unauthorized", detail: "Missing Bearer API key" }, { status: 401 });
  const hash = crypto.createHash("sha256").update(bearer).digest("hex");
  const key = await db.apiKeys.findByHash(hash);
  if (!key) return NextResponse.json({ error: "unauthorized", detail: "Invalid API key" }, { status: 401 });

  const team = await db.teams.findById(key.teamId);
  const plan = team?.plan ?? "free";
  const rate = checkRate(key.id, plan);
  const rlHeaders = rateLimitHeaders(rate);
  if (!rate.ok) {
    return NextResponse.json(
      { error: "rate_limited", detail: `Rate limit exceeded for plan '${plan}'`, retry_after_sec: rate.retryAfterSec },
      { status: 429, headers: { ...rlHeaders, ...(rate.retryAfterSec ? { "retry-after": String(rate.retryAfterSec) } : {}) } },
    );
  }
  return { key, teamId: key.teamId, plan, rlHeaders };
}

/** Coarse daily AI budget guard (belt-and-suspenders on top of the token wallet). */
export function budgetGuard(estCents: number): NextResponse | null {
  const budget = checkDailyBudget(estCents);
  if (!budget.ok) return NextResponse.json({ error: "service_unavailable", detail: budget.reason }, { status: 503 });
  return null;
}
