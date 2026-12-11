// Creator marketplace via Stripe Connect (BUILD-SPEC §6.2). Creators onboard an Express account,
// list designs, and get paid automatically with a platform fee held back. Works in test mode when
// STRIPE_SECRET_KEY is set; without keys it runs a demo flow so the end-to-end UX is complete.
//
// The creator's Connect account id is stored in the audit log (team-scoped), mirroring entitlements,
// to avoid a schema change; a dedicated column is a later promotion.
import { db } from "./db";

const KEY = process.env.STRIPE_SECRET_KEY;

/** Platform keeps this share of each marketplace sale; the creator keeps the rest. */
export const PLATFORM_FEE_PCT = 0.15;

interface StripeConnect {
  accounts: {
    create: (o: unknown) => Promise<{ id: string }>;
    retrieve: (id: string) => Promise<{ charges_enabled: boolean; payouts_enabled: boolean; details_submitted: boolean }>;
  };
  accountLinks: { create: (o: unknown) => Promise<{ url: string }> };
  checkout: { sessions: { create: (o: unknown) => Promise<{ id: string; url: string | null }> } };
}

let stripe: unknown = null;
async function getStripe(): Promise<StripeConnect | null> {
  if (!KEY) return null;
  if (!stripe) {
    const mod = (await import("stripe")).default;
    stripe = new mod(KEY, { apiVersion: "2025-01-27.acacia" as unknown as undefined });
  }
  return stripe as StripeConnect;
}

const isDemoAccount = (id: string) => id.startsWith("acct_demo_");

// ---- creator ↔ Connect account mapping (audit-backed) ----
export async function setCreatorAccount(opts: { teamId: string; userId: string; accountId: string }): Promise<void> {
  await db.audit.log({ teamId: opts.teamId, actorId: opts.userId, action: "connect.account", entity: "team", entityId: opts.accountId, detail: `connect=${opts.accountId}` });
}

export async function getCreatorAccount(teamId: string): Promise<string | null> {
  if (!teamId) return null;
  const events = await db.audit.list(teamId, 2000);
  const e = events.find((x) => x.action === "connect.account");
  return e?.entityId ?? null;
}

/** Get-or-create the creator's Stripe Connect Express account. */
export async function ensureConnectAccount(opts: { teamId: string; userId: string; email: string }): Promise<{ accountId: string; demo: boolean }> {
  const existing = await getCreatorAccount(opts.teamId);
  if (existing) return { accountId: existing, demo: isDemoAccount(existing) };

  const s = await getStripe();
  if (!s) {
    const id = `acct_demo_${Math.random().toString(36).slice(2, 10)}`;
    await setCreatorAccount({ teamId: opts.teamId, userId: opts.userId, accountId: id });
    return { accountId: id, demo: true };
  }
  const acct = await s.accounts.create({
    type: "express",
    email: opts.email,
    business_type: "individual",
    capabilities: { transfers: { requested: true }, card_payments: { requested: true } },
    metadata: { teamId: opts.teamId },
  });
  await setCreatorAccount({ teamId: opts.teamId, userId: opts.userId, accountId: acct.id });
  return { accountId: acct.id, demo: false };
}

export async function onboardingLink(accountId: string, returnUrl: string, refreshUrl: string): Promise<{ url: string; demo: boolean }> {
  const s = await getStripe();
  if (!s || isDemoAccount(accountId)) return { url: `${returnUrl}${returnUrl.includes("?") ? "&" : "?"}onboarded=demo`, demo: true };
  const link = await s.accountLinks.create({ account: accountId, return_url: returnUrl, refresh_url: refreshUrl, type: "account_onboarding" });
  return { url: link.url, demo: false };
}

export async function connectStatus(accountId: string): Promise<{ chargesEnabled: boolean; payoutsEnabled: boolean; detailsSubmitted: boolean; demo: boolean }> {
  const s = await getStripe();
  if (!s || isDemoAccount(accountId)) return { chargesEnabled: true, payoutsEnabled: true, detailsSubmitted: true, demo: true };
  const a = await s.accounts.retrieve(accountId);
  return { chargesEnabled: a.charges_enabled, payoutsEnabled: a.payouts_enabled, detailsSubmitted: a.details_submitted, demo: false };
}

/** One-off marketplace checkout that splits the payment to the creator, platform fee held back. */
export async function createMarketplaceCheckout(opts: {
  amountCents: number;
  productName: string;
  description?: string;
  customerEmail: string;
  connectAccountId: string;
  metadata: Record<string, string>;
  successUrl: string;
  cancelUrl: string;
}): Promise<{ url: string; demo: boolean; feeCents: number }> {
  const feeCents = Math.round(opts.amountCents * PLATFORM_FEE_PCT);
  const s = await getStripe();
  if (!s || isDemoAccount(opts.connectAccountId)) {
    return { url: `${opts.successUrl}${opts.successUrl.includes("?") ? "&" : "?"}demo=1`, demo: true, feeCents };
  }
  const session = await s.checkout.sessions.create({
    mode: "payment",
    payment_method_types: ["card"],
    customer_email: opts.customerEmail,
    line_items: [{ price_data: { currency: "usd", product_data: { name: opts.productName, description: opts.description }, unit_amount: opts.amountCents }, quantity: 1 }],
    payment_intent_data: { application_fee_amount: feeCents, transfer_data: { destination: opts.connectAccountId } },
    metadata: opts.metadata,
    success_url: opts.successUrl,
    cancel_url: opts.cancelUrl,
  });
  return { url: session.url ?? opts.cancelUrl, demo: false, feeCents };
}
