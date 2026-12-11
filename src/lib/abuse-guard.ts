// Shared helper for public Claude endpoints. One function per category, returns a Response if blocked.
import { NextResponse } from "next/server";
import { checkIpRate, checkDailyBudget, ipFromRequest } from "./rate-limit";

type Category = "ai-cheap" | "ai-vision" | "compute" | "auth" | "spam";

const COST_ESTIMATE_CENTS: Record<Category, number> = {
  "ai-cheap": 1,          // ~$0.001 per cheap/standard Claude call (coarse anon-abuse estimate)
  "ai-vision": 20,        // ~$0.20 per Opus vision call
  "compute": 0,           // no external cost
  "auth": 0,              // no external cost, throttled for security + AI-quota indirect protection
  "spam": 0,              // no external cost, throttled for site hygiene
};

export function guard(req: Request, category: Category): Response | null {
  const ip = ipFromRequest(req);
  const rl = checkIpRate(ip, category);
  if (!rl.ok) {
    return NextResponse.json({ ok: false, error: rl.reason ?? "rate_limited", retryAfterSec: rl.retryAfterSec }, { status: 429, headers: rl.retryAfterSec ? { "retry-after": String(rl.retryAfterSec) } : undefined });
  }
  const budget = checkDailyBudget(COST_ESTIMATE_CENTS[category]);
  if (!budget.ok) {
    return NextResponse.json({ ok: false, error: budget.reason }, { status: 429 });
  }
  return null;
}
