// Signed access to a customer's private CAD file (BUILD-SPEC §3.5 confidentiality).
// Customer uploads live in a PRIVATE blob store at an unguessable key and their URL is never
// exposed to the client. The fulfillment partner (Slant 3D) and the owning customer reach the
// bytes only through the gated /api/cad/[partId] route, which this module authorizes with a
// short-lived HMAC (jose HS256, same AUTH_SECRET as entitlements). Mirrors the store /file gate.
import { SignJWT, jwtVerify } from "jose";

const SECRET = new TextEncoder().encode(process.env.AUTH_SECRET || "dev-only-secret-please-set-AUTH_SECRET-in-env");
// Fulfillment-grade TTL: the URL is minted at dispatch and fetched by the partner shortly after;
// 24h leaves room for partner retries without being a durable public link.
const CAD_TTL_SEC = 60 * 60 * 24;

export interface CadToken { partId: string; teamId: string; exp: number }

export async function signCadToken(opts: { partId: string; teamId: string; ttlSec?: number }): Promise<string> {
  return new SignJWT({ partId: opts.partId, teamId: opts.teamId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${opts.ttlSec ?? CAD_TTL_SEC}s`)
    .sign(SECRET);
}

export async function verifyCadToken(token: string): Promise<CadToken | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET);
    return { partId: String(payload.partId), teamId: String(payload.teamId), exp: Number(payload.exp) };
  } catch {
    return null;
  }
}

/** Absolute, short-lived signed URL to the gated CAD stream — safe to hand to a fulfillment partner. */
export async function fulfillmentCadUrl(part: { id: string; teamId: string }): Promise<string> {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.3dbuildbot.com").replace(/\/$/, "");
  const token = await signCadToken({ partId: part.id, teamId: part.teamId });
  return `${base}/api/cad/${encodeURIComponent(part.id)}?token=${encodeURIComponent(token)}`;
}
