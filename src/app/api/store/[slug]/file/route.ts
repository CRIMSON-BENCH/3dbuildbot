// Resolves a short-lived signed download token to the actual asset (BUILD-SPEC §3.5). The token is
// minted only after an entitlement check; here we verify it (signature + 5-min expiry) and then
// STREAM the file back THROUGH this gated route. The raw Vercel Blob URL is never handed to the
// client — this is the §3.5 "PolySim-scrape fix": a paid asset is never reachable at a public,
// guessable URL, only through this entitlement-gated, expiring-token route.
//
// The 520K assets live on Vercel Blob (store populated by the Product session). Set
// BLOB_PUBLIC_BASE_URL to the store origin (e.g. https://<id>.public.blob.vercel-storage.com) and,
// for a private store, BLOB_READ_WRITE_TOKEN; both stay server-side. If neither is set the route
// still proves the gate (entitlement + signed, expiring token) without leaking anything.
import { NextResponse } from "next/server";
import { getCatalogProduct, catalogProductId } from "@/lib/catalog";
import { verifyDownloadToken } from "@/lib/entitlements";

export const runtime = "nodejs";

function filenameFor(blobKey: string): string {
  const base = blobKey.split("/").pop() || "download";
  return base.replace(/[^\w.\-]/g, "_");
}

/** Full URL of the asset from its blobKey, or null when no store origin is configured. */
function assetUrl(blobKey: string): string | null {
  if (/^https?:\/\//i.test(blobKey)) return blobKey; // blobKey is already a full Blob URL
  const base = process.env.BLOB_PUBLIC_BASE_URL;
  if (!base) return null;
  return `${base.replace(/\/$/, "")}/${blobKey.replace(/^\//, "")}`;
}

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const token = new URL(req.url).searchParams.get("token") || "";
  const t = await verifyDownloadToken(token);
  if (!t) return NextResponse.json({ ok: false, error: "link_expired" }, { status: 403 });

  const p = await getCatalogProduct(slug);
  if (!p || catalogProductId(p) !== t.productId) {
    return NextResponse.json({ ok: false, error: "bad_token" }, { status: 400 });
  }

  const url = assetUrl(t.blobKey);
  if (!url) {
    // Blob store not wired in this environment — the gate (entitlement + signed, expiring token)
    // is proven; no asset exists to leak.
    return NextResponse.json({
      ok: true,
      gate: "passed",
      blobKey: t.blobKey,
      note: "Set BLOB_PUBLIC_BASE_URL (store origin) to stream the file through this gated route.",
    });
  }

  // Stream the bytes server-side so the raw Blob URL is never exposed to the client.
  const headers: Record<string, string> = {};
  const rwToken = process.env.BLOB_READ_WRITE_TOKEN;
  if (rwToken) headers.authorization = `Bearer ${rwToken}`; // private Blob store

  let upstream: Response;
  try {
    upstream = await fetch(url, { headers, cache: "no-store" });
  } catch {
    return NextResponse.json({ ok: false, error: "asset_unreachable" }, { status: 502 });
  }
  if (!upstream.ok || !upstream.body) {
    return NextResponse.json({ ok: false, error: "asset_unavailable", status: upstream.status }, { status: 502 });
  }

  return new NextResponse(upstream.body, {
    status: 200,
    headers: {
      "content-type": upstream.headers.get("content-type") || "application/octet-stream",
      "content-disposition": `attachment; filename="${filenameFor(t.blobKey)}"`,
      "cache-control": "private, no-store",
      ...(upstream.headers.get("content-length") ? { "content-length": upstream.headers.get("content-length")! } : {}),
    },
  });
}
