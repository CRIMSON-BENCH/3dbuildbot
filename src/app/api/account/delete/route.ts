// In-app account deletion (App Store Guideline 5.1.1(v), required for any app with account
// creation). One authenticated POST permanently:
//   1. deletes the Clerk identity (the login itself) — the compliance-critical step,
//   2. erases this app's own data for the account's team (parts, quotes, orders, entitlements, …),
//   3. writes a content-free deletion marker for audit.
// The client then signs out and lands on /account/deleted. Works in the iOS WebView: it is a
// same-origin POST (the Clerk session cookie is sent) with no native dependency.
import { NextResponse } from "next/server";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { recordLegalConsent } from "@/lib/legal-consent-store";
import { LEGAL_VERSION } from "@crimson-bench/core/legal";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  // Resolve the signed-in identity (Clerk) and the local account record BEFORE deleting anything.
  let clerkUserId: string | null = null;
  try {
    const a = await auth();
    clerkUserId = a.userId;
  } catch {
    clerkUserId = null;
  }

  const user = await getCurrentUser();
  if (!clerkUserId || !user) {
    return NextResponse.json({ ok: false, error: "not_signed_in" }, { status: 401 });
  }

  // 1) Delete the Clerk identity — the login itself is gone. This is the step Apple 5.1.1(v)
  //    requires; do it first so a later data-purge hiccup can never leave a usable login behind.
  try {
    const client = await clerkClient();
    await client.users.deleteUser(clerkUserId);
  } catch (e) {
    console.error("[account/delete] clerk user delete failed", e);
    return NextResponse.json({ ok: false, error: "delete_failed" }, { status: 502 });
  }

  // 2) Erase this app's own data for the account's team. The Clerk user.deleted webhook runs the
  //    same purge as a backstop, so a transient failure here still converges to a clean erasure.
  let removed: Record<string, number> = {};
  try {
    removed = await db.account.deleteAccount({ userId: user.id, teamId: user.teamId });
  } catch (e) {
    console.error("[account/delete] data purge failed", e);
  }

  // 3) Content-free compliance marker (best-effort; never blocks the deletion).
  try {
    await recordLegalConsent({ userId: user.id, version: LEGAL_VERSION, kind: "account-deletion" });
  } catch {
    /* no-op */
  }

  return NextResponse.json({ ok: true, removed });
}
