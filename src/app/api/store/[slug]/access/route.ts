// Entitlement + pricing for the current user on a catalog product. Drives the store buy panel.
// Adds the token cost per license + the user's wallet balance so the iOS panel can offer the
// "unlock with tokens" (Apple IAP) flow; web/Android ignore these and use Stripe.
import { NextResponse } from "next/server";
import { getCatalogProduct, catalogProductId } from "@/lib/catalog";
import { getCurrentUser } from "@/lib/auth";
import { hasEntitlement } from "@/lib/entitlements";
import { getWallet } from "@crimson-bench/core/wallet";
import { licenseTokenCost } from "@/lib/tokens";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getCatalogProduct(slug);
  if (!p) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });
  const user = await getCurrentUser();
  const entitled = user ? await hasEntitlement(user.teamId, catalogProductId(p)) : false;

  // Wallet balance (signed-in only; degrades to null if the wallet isn't live yet).
  let tokenBalance: number | null = null;
  if (user) {
    try {
      tokenBalance = await getWallet().balance(user.id);
    } catch {
      tokenBalance = null;
    }
  }

  const licenses = p.licenses.map((l) => ({ ...l, tokenCost: licenseTokenCost(l.priceUsdCents) }));
  return NextResponse.json({ ok: true, signedIn: !!user, entitled, licenses, tokenBalance });
}
