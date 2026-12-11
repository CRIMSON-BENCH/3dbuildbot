import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

// Admin impersonation relied on minting a legacy session cookie, which no longer exists now
// that auth is Clerk-only. The Clerk-native replacement is actor tokens / sign-in-as, which
// is scheduled for the admin lane. Until then this endpoint is disabled rather than silently
// broken, so an admin gets a clear signal.
const MIGRATING = {
  ok: false,
  error: "impersonation_migrating_to_clerk",
  detail: "Impersonation is being migrated to Clerk actor tokens and is temporarily unavailable.",
};

export async function POST(_req: Request, { params }: { params: Promise<{ userId: string }> }) {
  const admin = await requireUser();
  if (!admin.isAdmin) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  const { userId } = await params;
  const target = await db.users.findById(userId);
  if (!target) return NextResponse.json({ ok: false }, { status: 404 });
  await db.audit.log({ teamId: target.teamId, actorId: admin.id, action: "admin.impersonate.attempt", entity: "user", entityId: target.id });
  return NextResponse.json(MIGRATING, { status: 503 });
}

export async function DELETE() {
  return NextResponse.json(MIGRATING, { status: 503 });
}
