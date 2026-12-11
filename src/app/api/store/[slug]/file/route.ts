// Resolves a short-lived signed download token to the actual asset (BUILD-SPEC §3.5). The token is
// minted only after an entitlement check; here we verify it (signature + 5-min expiry) and redirect
// to the file on Vercel Blob. The 520K assets live on Blob + Supabase (populated by the Product
// session); set BLOB_PUBLIC_BASE_URL — or wire private Blob — to stream them.
import { NextResponse } from "next/server";
import { getCatalogProduct, catalogProductId } from "@/lib/catalog";
import { verifyDownloadToken } from "@/lib/entitlements";

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const token = new URL(req.url).searchParams.get("token") || "";
  const t = await verifyDownloadToken(token);
  if (!t) return NextResponse.json({ ok: false, error: "link_expired" }, { status: 403 });

  const p = await getCatalogProduct(slug);
  if (!p || catalogProductId(p) !== t.productId) {
    return NextResponse.json({ ok: false, error: "bad_token" }, { status: 400 });
  }

  const base = process.env.BLOB_PUBLIC_BASE_URL;
  if (base) {
    return NextResponse.redirect(`${base.replace(/\/$/, "")}/${t.blobKey}`);
  }

  // Blob not wired in this environment — the gate (entitlement + signed, expiring token) is proven.
  return NextResponse.json({
    ok: true,
    gate: "passed",
    blobKey: t.blobKey,
    note: "Set BLOB_PUBLIC_BASE_URL (or wire private Blob) to stream the file.",
  });
}
