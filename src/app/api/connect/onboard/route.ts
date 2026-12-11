// Start (or resume) creator onboarding — returns a Stripe Connect Express onboarding link.
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { ensureConnectAccount, onboardingLink } from "@/lib/connect";

const BASE = process.env.NEXT_PUBLIC_BASE_URL || "https://www.3dbuildbot.com";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "sign_in_required" }, { status: 401 });
  const { accountId, demo } = await ensureConnectAccount({ teamId: user.teamId, userId: user.id, email: user.email });
  const { url } = await onboardingLink(accountId, `${BASE}/dashboard/creator?onboarded=1`, `${BASE}/dashboard/creator`);
  return NextResponse.json({ ok: true, url, demo });
}
