// Gated download (BUILD-SPEC §3.5). Never serves a paid asset to an anonymous or unentitled user:
// requires sign-in + a Stripe-granted entitlement, then returns a SHORT-LIVED SIGNED URL to the file.
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getCatalogProduct, catalogProductId } from "@/lib/catalog";
import { hasEntitlement, signDownloadToken, DOWNLOAD_TTL_SECONDS } from "@/lib/entitlements";

export async function POST(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getCatalogProduct(slug);
  if (!p) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });

  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "sign_in_required" }, { status: 401 });

  const productId = catalogProductId(p);
  if (!(await hasEntitlement(user.teamId, productId))) {
    return NextResponse.json({ ok: false, error: "not_entitled", upsellUrl: `/store/${slug}` }, { status: 402 });
  }

  const token = await signDownloadToken({ productId, userId: user.id, blobKey: p.blobKey });
  return NextResponse.json({
    ok: true,
    url: `/api/store/${slug}/file?token=${encodeURIComponent(token)}`,
    expiresInSec: DOWNLOAD_TTL_SECONDS,
  });
}
