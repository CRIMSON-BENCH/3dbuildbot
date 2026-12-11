// Creator's Stripe Connect status — drives the creator dashboard.
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getCreatorAccount, connectStatus, PLATFORM_FEE_PCT } from "@/lib/connect";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "sign_in_required" }, { status: 401 });
  const accountId = await getCreatorAccount(user.teamId);
  if (!accountId) return NextResponse.json({ ok: true, connected: false, feePct: PLATFORM_FEE_PCT });
  const status = await connectStatus(accountId);
  return NextResponse.json({ ok: true, connected: true, accountId, ...status, feePct: PLATFORM_FEE_PCT });
}
