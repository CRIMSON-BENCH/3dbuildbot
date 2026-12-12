// Buy a catalog product. Signed-in users only. Creates a Stripe one-off Checkout session with the
// §3.4 product metadata; the webhook grants the entitlement on completion. Free licenses and the
// no-keys demo path grant immediately so the gated-download flow is demonstrable end to end.
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { getCatalogProduct, catalogProductId, licenseById, defaultLicense, APP_ID, CATALOG } from "@/lib/catalog";
import { createCheckoutSession } from "@/lib/stripe";
import { grantEntitlement } from "@/lib/entitlements";
import { getCreatorAccount, createMarketplaceCheckout } from "@/lib/connect";
import { productMetadata } from "@crimson-bench/core/stripe";
import { trackEvent } from "@/lib/analytics";
import { db } from "@/lib/db";
import { recordLegalConsent } from "@/lib/legal-consent-store";
import { buildConsentRecord } from "@crimson-bench/core/legal";

const BASE = process.env.NEXT_PUBLIC_BASE_URL || "https://www.3dbuildbot.com";
const schema = z.object({ license: z.string().optional(), acknowledged: z.boolean().optional() });

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getCatalogProduct(slug);
  if (!p) return NextResponse.json({ ok: false, error: "not_found" }, { status: 404 });

  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "sign_in_required" }, { status: 401 });

  const body = schema.parse(await req.json().catch(() => ({})));
  const lic = (body.license && licenseById(p, body.license)) || defaultLicense(p);
  const productId = catalogProductId(p);
  const successUrl = `${BASE}/store/${slug}?purchased=1`;

  // Per-purchase clickwrap (BUILD-SPEC §3.6): the buyer must accept the Terms + 3DB disclaimer
  // before any license is granted. Record a versioned, auditable purchase-consent row to the
  // shared legal_consents table (and the local audit log, which always holds the record).
  if (body.acknowledged !== true) {
    return NextResponse.json({ ok: false, error: "consent_required" }, { status: 400 });
  }
  {
    const consent = buildConsentRecord({ userId: user.id, appId: APP_ID, context: "purchase", ref: productId });
    await recordLegalConsent({ userId: user.id, version: consent.version, kind: "purchase", ref: consent.ref, appId: APP_ID });
    await db.audit.log({ teamId: user.teamId, actorId: user.id, action: "legal.consent.purchase", entity: "product", entityId: productId, detail: `version=${consent.version} ref=${productId}` });
  }

  // Free license — grant immediately, no checkout.
  if (lic.priceUsdCents === 0) {
    await grantEntitlement({ userId: user.id, teamId: user.teamId, productId, license: lic.id, via: "free-license" });
    return NextResponse.json({ ok: true, url: successUrl, free: true });
  }

  await trackEvent("checkout_started", { kind: "store", license: lic.id }); // funnel: checkout

  const metadata = {
    ...productMetadata({ appId: APP_ID, family: p.family, catalog: CATALOG, seoSlug: p.slug, license: lic.id }),
    productId,
    userId: user.id,
    teamId: user.teamId,
    license: lic.id,
  };

  // Creator-marketplace listing with an onboarded Connect account → split the payment to the creator
  // (platform fee held back) via Stripe Connect.
  if (p.creator) {
    const creatorAccount = await getCreatorAccount(p.creator.teamId);
    if (creatorAccount) {
      const mk = await createMarketplaceCheckout({
        amountCents: lic.priceUsdCents,
        productName: `${p.name} — ${lic.name}`,
        description: p.tagline,
        customerEmail: user.email,
        connectAccountId: creatorAccount,
        metadata: { ...metadata, creator: p.creator.handle, creatorTeamId: p.creator.teamId },
        successUrl,
        cancelUrl: `${BASE}/store/${slug}`,
      });
      if (mk.demo) await grantEntitlement({ userId: user.id, teamId: user.teamId, productId, license: lic.id, via: "demo-marketplace" });
      return NextResponse.json({ ok: true, url: mk.url, demo: mk.demo, creator: p.creator.handle });
    }
  }

  const { url, demo } = await createCheckoutSession({
    lines: [{ name: `${p.name} — ${lic.name}`, description: p.tagline, amountCents: lic.priceUsdCents, quantity: 1 }],
    customerEmail: user.email,
    metadata,
    successUrl,
    cancelUrl: `${BASE}/store/${slug}`,
  });

  // No Stripe keys yet — grant now so the end-to-end download gate is demonstrable.
  if (demo) {
    await grantEntitlement({ userId: user.id, teamId: user.teamId, productId, license: lic.id, via: "demo-checkout" });
  }

  return NextResponse.json({ ok: true, url, demo });
}
