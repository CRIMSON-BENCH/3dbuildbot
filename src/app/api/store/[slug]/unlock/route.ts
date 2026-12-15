// Unlock a DIGITAL design-file license by spending wallet tokens, then grant the
// entitlement so the gated download opens. This is the iOS digital-goods path
// (Apple IAP tops up the wallet via MobileTokenStore; this endpoint spends it),
// but it is rail-agnostic — web/Android still buy a license directly with Stripe
// via /checkout. Both grant the same entitlement.
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { getCatalogProduct, catalogProductId, licenseById, defaultLicense } from "@/lib/catalog";
import { grantEntitlement, hasEntitlement } from "@/lib/entitlements";
import { getWallet, InsufficientTokensError, WalletNotConfiguredError, type DebitReservation } from "@crimson-bench/core/wallet";
import { licenseTokenCost } from "@/lib/tokens";
import { trackEvent } from "@/lib/analytics";

const schema = z.object({ license: z.string().optional() });

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getCatalogProduct(slug);
  if (!p) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });

  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "sign_in_required" }, { status: 401 });

  const body = schema.parse(await req.json().catch(() => ({})));
  const lic = (body.license && licenseById(p, body.license)) || defaultLicense(p);
  const productId = catalogProductId(p);

  // Already owned — nothing to spend.
  if (await hasEntitlement(user.teamId, productId)) {
    return NextResponse.json({ ok: true, alreadyOwned: true });
  }

  const cost = licenseTokenCost(lic.priceUsdCents);

  // Free license — grant immediately, no spend.
  if (cost === 0) {
    await grantEntitlement({ userId: user.id, teamId: user.teamId, productId, license: lic.id, via: "free-license" });
    return NextResponse.json({ ok: true, free: true });
  }

  const wallet = getWallet();

  // Reserve the tokens up front (throws if the balance can't cover it).
  let reservation: DebitReservation;
  try {
    reservation = await wallet.debit({ userId: user.id, estTokens: cost, feature: "store-license" });
  } catch (e) {
    if (e instanceof InsufficientTokensError) {
      return NextResponse.json(
        { ok: false, error: "need_tokens", balance: e.balance, needed: e.needed ?? cost },
        { status: 402 },
      );
    }
    if (e instanceof WalletNotConfiguredError) {
      return NextResponse.json({ ok: false, error: "wallet_unavailable" }, { status: 503 });
    }
    throw e;
  }

  // Grant, then settle the reservation. If the grant fails, release the hold so
  // the user is never charged for an unlock they didn't get.
  try {
    await grantEntitlement({ userId: user.id, teamId: user.teamId, productId, license: lic.id, via: "tokens" });
    await wallet.settle({ ref: reservation.ref, actualTokens: cost });
  } catch (e) {
    await wallet.refund({ ref: reservation.ref }).catch(() => {});
    throw e;
  }

  await trackEvent("store_license_unlocked", { via: "tokens", license: lic.id });
  return NextResponse.json({ ok: true, spent: cost, balanceAfter: reservation.balanceAfter });
}
