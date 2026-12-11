// Entitlement + pricing for the current user on a catalog product. Drives the store buy panel.
import { NextResponse } from "next/server";
import { getCatalogProduct, catalogProductId } from "@/lib/catalog";
import { getCurrentUser } from "@/lib/auth";
import { hasEntitlement } from "@/lib/entitlements";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getCatalogProduct(slug);
  if (!p) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  const user = await getCurrentUser();
  const entitled = user ? await hasEntitlement(user.teamId, catalogProductId(p)) : false;
  return NextResponse.json({ ok: true, signedIn: !!user, entitled, licenses: p.licenses });
}
