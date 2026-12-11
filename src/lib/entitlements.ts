// Entitlements + signed downloads (BUILD-SPEC §3.5). A paid downloadable asset is NEVER served to
// an anonymous user: the download route checks a Stripe-granted entitlement, then issues a
// SHORT-LIVED SIGNED URL to the file. Entitlements are recorded in the audit log (team-scoped) as a
// reference implementation; the Product session can promote this to a dedicated entitlements table.
import { SignJWT, jwtVerify } from "jose";
import { db } from "./db";

const SECRET = new TextEncoder().encode(process.env.AUTH_SECRET || "dev-only-secret-please-set-AUTH_SECRET-in-env");
const DOWNLOAD_TTL_SEC = 300; // signed download URLs live 5 minutes (§3.5)
export const DOWNLOAD_TTL_SECONDS = DOWNLOAD_TTL_SEC;

/** Record that a team owns a product (idempotent). Called from the Stripe webhook on purchase. */
export async function grantEntitlement(opts: {
  userId: string;
  teamId: string;
  productId: string;
  license: string;
  via: string;
}): Promise<void> {
  if (await hasEntitlement(opts.teamId, opts.productId)) return;
  await db.audit.log({
    teamId: opts.teamId,
    actorId: opts.userId,
    action: "entitlement.grant",
    entity: "product",
    entityId: opts.productId,
    detail: `license=${opts.license} via=${opts.via}`,
  });
}

/** Does this team own the product? */
export async function hasEntitlement(teamId: string, productId: string): Promise<boolean> {
  if (!teamId) return false;
  const events = await db.audit.list(teamId, 2000);
  return events.some((e) => e.action === "entitlement.grant" && e.entityId === productId);
}

export interface DownloadToken {
  productId: string;
  sub: string; // user id
  blobKey: string;
  exp: number;
}

/** Mint a short-lived signed token for one download. */
export async function signDownloadToken(opts: { productId: string; userId: string; blobKey: string }): Promise<string> {
  return new SignJWT({ productId: opts.productId, blobKey: opts.blobKey })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(opts.userId)
    .setIssuedAt()
    .setExpirationTime(`${DOWNLOAD_TTL_SEC}s`)
    .sign(SECRET);
}

export async function verifyDownloadToken(token: string): Promise<DownloadToken | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET);
    return { productId: String(payload.productId), sub: String(payload.sub), blobKey: String(payload.blobKey), exp: Number(payload.exp) };
  } catch {
    return null;
  }
}
