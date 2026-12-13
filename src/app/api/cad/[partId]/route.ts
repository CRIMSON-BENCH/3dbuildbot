// Gated stream of a customer's PRIVATE CAD file (BUILD-SPEC §3.5). The raw private-blob URL is
// never handed out. Access is granted only to (a) a short-lived HMAC-signed fulfillment token
// (minted at dispatch, see lib/cad-access) or (b) the owning team's signed-in user. The bytes are
// streamed THROUGH this route — the file is never reachable at a public or guessable URL.
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { verifyCadToken } from "@/lib/cad-access";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ partId: string }> }) {
  const { partId } = await params;
  const part = await db.parts.findById(partId);
  if (!part) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });

  // Authorize: signed fulfillment token for THIS part+team, or the owning team's session.
  let authorized = false;
  const token = new URL(req.url).searchParams.get("token");
  if (token) {
    const t = await verifyCadToken(token);
    if (t && t.partId === partId && t.teamId === part.teamId) authorized = true;
  }
  if (!authorized) {
    const user = await getCurrentUser();
    if (user && user.teamId === part.teamId) authorized = true;
  }
  if (!authorized) return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });

  if (!part.fileUrl) return NextResponse.json({ ok: false, error: "no_file" }, { status: 404 });

  // Read the private blob server-side (the RW token authorizes private reads), then stream it.
  const headers: Record<string, string> = {};
  if (process.env.BLOB_READ_WRITE_TOKEN) headers.authorization = `Bearer ${process.env.BLOB_READ_WRITE_TOKEN}`;
  const upstream = await fetch(part.fileUrl, { headers, cache: "no-store" });
  if (!upstream.ok || !upstream.body) {
    return NextResponse.json({ ok: false, error: "fetch_failed" }, { status: 502 });
  }

  const filename = (part.filename || `${part.id}.stl`).replace(/[^a-zA-Z0-9._-]/g, "_");
  return new Response(upstream.body, {
    headers: {
      "content-type": "application/octet-stream",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "private, no-store",
    },
  });
}
