// Auth = Clerk only (BUILD-SPEC §3.2). One shared Clerk org backs all 7 apps → SSO.
// The old bcrypt/JWT credential flow has been removed (pre-launch, no real users). These
// helpers keep their call-site surface (getCurrentUser / requireUser) but are now Clerk-backed:
// the Clerk user is shadowed into the local db (User + Team) so the app's domain code
// (plan, teamId, role, orders) keeps working unchanged.
//
// Note: the partner portal (src/lib/partner-auth.ts, /partner/*) is a SEPARATE B2B shop
// credential and is intentionally left in place — it is not the user auth Clerk replaces.

import { db, type User } from "./db";
import { userId, teamId } from "./ids";
import { currentUser as clerkCurrentUser } from "@clerk/nextjs/server";
import { LEGAL_VERSION } from "@crimson-bench/core/legal";
import { recordLegalConsent } from "./legal-consent-store";

/**
 * The current signed-in user as a local User record, or null.
 * Resolves the Clerk session, then maps to the local db user by email, creating the local
 * shadow (user + team) on first sign-in if the Clerk webhook hasn't fired yet.
 */
export async function getCurrentUser(): Promise<User | null> {
  try {
    const cu = await clerkCurrentUser();
    if (!cu) return null;
    const email = cu.emailAddresses.find((e) => e.id === cu.primaryEmailAddressId)?.emailAddress
      ?? cu.emailAddresses[0]?.emailAddress;
    if (!email) return null;

    const existing = await db.users.findByEmail(email.toLowerCase());
    if (existing) return existing;

    // First-time sign-in before the Clerk webhook fires — create the local shadow now.
    const displayName = [cu.firstName, cu.lastName].filter(Boolean).join(" ")
      || cu.username || email.split("@")[0];
    const tId = teamId();
    const uId = userId();
    const newUser: User = {
      id: uId,
      email: email.toLowerCase(),
      passwordHash: "clerk-managed",
      name: displayName,
      createdAt: Date.now(),
      teamId: tId,
      plan: "free",
      role: "owner",
      emailDomain: email.split("@")[1]?.toLowerCase(),
      eduVerified: email.toLowerCase().endsWith(".edu"),
    };
    await db.teams.create({ id: tId, name: `${displayName.split(" ")[0]}'s team`, ownerId: uId, memberIds: [uId], plan: "free", createdAt: Date.now(), creditBalance: 0 });
    await db.users.create(newUser);
    // Versioned, timestamped legal-consent record at first sign-in (BUILD-SPEC §3.6), in case the
    // Clerk webhook hasn't fired yet. Local audit log + the canonical shared cross-app table.
    await db.audit.log({ teamId: tId, actorId: uId, action: "legal.consent", entity: "user", entityId: uId, detail: `version=${LEGAL_VERSION} source=clerk.first-signin appId=${process.env.NEXT_PUBLIC_APP_ID ?? "3db"}` });
    await recordLegalConsent({ userId: uId, version: LEGAL_VERSION, kind: "first-signin" });
    return newUser;
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<User> {
  const u = await getCurrentUser();
  if (!u) throw new Error("UNAUTHORIZED");
  return u;
}
