import { NextResponse } from "next/server";
import { verifyWebhook } from "@/lib/stripe";
import { db } from "@/lib/db";
import { grantEntitlement } from "@/lib/entitlements";
import { slant3d, slant3dFilamentFor, isSlant3dEligibleProcess } from "@/lib/fulfillment/slant3d";
import { fulfillmentCadUrl } from "@/lib/cad-access";
import { sendReceipt, sendWelcome, sendAssetReady, sendPaymentFailed } from "@/lib/email";
import { trackEvent } from "@/lib/analytics";

const SITE = "https://www.3dbuildbot.com";

// Format a Stripe minor-unit amount for display in receipts / dunning mail.
function money(cents: unknown, currency: unknown): string {
  const n = typeof cents === "number" ? cents : 0;
  const cur = (typeof currency === "string" ? currency : "usd").toUpperCase();
  const amount = (n / 100).toFixed(2);
  return cur === "USD" ? `$${amount}` : `${amount} ${cur}`;
}

// Auto-dispatch a paid FDM order to Slant 3D if we have the file URL + address
// + API key. Any missing piece → logs a timeline note asking for manual
// dispatch and returns. Never throws — the webhook must always 200 for Stripe.
async function tryAutoDispatch(orderId: string) {
  try {
    const order = await db.orders.findById(orderId);
    if (!order) return;
    const quote = await db.quotes.findById(order.quoteId);
    if (!quote) return;

    if (!isSlant3dEligibleProcess(quote.process)) {
      await db.orders.appendTimeline(
        orderId,
        "queued",
        `${quote.process.toUpperCase()} order — needs manual fulfillment routing`,
        "system"
      );
      return;
    }

    const filament = slant3dFilamentFor(quote.material);
    if (!filament) {
      await db.orders.appendTimeline(
        orderId,
        "queued",
        `Material ${quote.material} not supported by Slant 3D — needs manual routing`,
        "system"
      );
      return;
    }

    const part = await db.parts.findById(quote.partId);
    if (!part?.fileUrl) {
      await db.orders.appendTimeline(
        orderId,
        "queued",
        "No CAD file URL on part — customer must re-upload or admin dispatches manually",
        "system"
      );
      return;
    }

    if (!order.shipAddress) {
      await db.orders.appendTimeline(orderId, "queued", "Missing shipping address — manual follow-up", "system");
      return;
    }

    if (!slant3d.isEnabled()) {
      await db.orders.appendTimeline(orderId, "queued", "SLANT3D_API_KEY not set — manual dispatch", "system");
      return;
    }

    const result = await slant3d.placeOrder({
      fileUrl: await fulfillmentCadUrl(part),
      filament,
      quantity: quote.quantity,
      address: {
        name: order.shipAddress.name,
        addressLine1: order.shipAddress.line1,
        addressLine2: order.shipAddress.line2,
        city: order.shipAddress.city,
        state: order.shipAddress.state,
        zip: order.shipAddress.zip,
        country: order.shipAddress.country || "US",
      },
      orderNumber: order.id,
    });
    await db.orders.update(orderId, { slantOrderId: result.orderId, slantStatus: result.status });
    await db.orders.appendTimeline(
      orderId,
      "in-production",
      `Auto-dispatched to Slant 3D (${result.orderId})`,
      "system"
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "unknown error";
    await db.orders.appendTimeline(orderId, "queued", `Auto-dispatch failed: ${msg}`, "system");
  }
}

export async function POST(req: Request) {
  const signature = req.headers.get("stripe-signature") || "";
  const raw = await req.text();
  const event = await verifyWebhook(raw, signature);
  if (!event) return NextResponse.json({ ok: false }, { status: 400 });

  const ev = event as { id?: string; type: string; data: { object: Record<string, unknown> } };
  const obj = ev.data.object;
  const eventId = ev.id ?? "";

  if (ev.type === "checkout.session.completed") {
    const meta = (obj.metadata as Record<string, string>) ?? {};
    const orderId = meta.orderId;
    const quoteId = meta.quoteId;

    // Buyer contact + amount come straight off the session (reliable; no extra Stripe call).
    const details = obj.customer_details as { email?: string; name?: string } | undefined;
    const buyerEmail = details?.email || (typeof obj.customer_email === "string" ? obj.customer_email : undefined);
    const buyerName = details?.name || undefined;
    const currency = typeof obj.currency === "string" ? obj.currency : "usd";
    const totalStr = money(obj.amount_total, obj.currency);
    const amountUsd = (typeof obj.amount_total === "number" ? obj.amount_total : 0) / 100;

    if (orderId) {
      const paid = typeof obj.amount_total === "number" ? obj.amount_total : 0;
      const paymentIntentId = typeof obj.payment_intent === "string" ? obj.payment_intent : undefined;
      await db.orders.update(orderId, { totalPaidCents: paid, stripePaymentIntentId: paymentIntentId });
      await db.orders.appendTimeline(orderId, "paid", "Payment received", "stripe");
      if (quoteId) await db.quotes.update(quoteId, { status: "ordered" });
      await tryAutoDispatch(orderId);
      await trackEvent("purchase", { kind: "order", amountUsd }); // funnel: paid


      // Transaction receipt for the manufacturing order (never blocks the 200).
      if (buyerEmail) {
        try {
          const order = await db.orders.findById(orderId);
          const quote = order ? await db.quotes.findById(order.quoteId) : null;
          const items = quote
            ? [{ name: `${quote.process.toUpperCase()} × ${quote.material} (qty ${quote.quantity})`, quantity: quote.quantity, amount: totalStr }]
            : [{ name: `Order ${orderId}`, amount: totalStr }];
          await sendReceipt({
            to: buyerEmail, name: buyerName, orderId, items, total: totalStr, currency,
            invoiceUrl: `${SITE}/dashboard/orders/${orderId}`, idempotencyKey: eventId,
          });
        } catch (err) {
          console.warn("[webhook:receipt:order]", err instanceof Error ? err.message : err);
        }
      }
    }

    // Digital store purchase (BUILD-SPEC §3.5) → grant the entitlement that gates downloads.
    if (meta.productId && meta.userId && meta.teamId) {
      await grantEntitlement({ userId: meta.userId, teamId: meta.teamId, productId: meta.productId, license: meta.license ?? "unknown", via: "stripe" });
      await trackEvent("purchase", { kind: "store", amountUsd }); // funnel: paid

      // Purchase receipt + "your download is ready" (distinct idempotency keys so both send).
      if (buyerEmail) {
        const label = meta.productName || `Model ${meta.productId}`;
        try {
          await sendReceipt({
            to: buyerEmail, name: buyerName, orderId: meta.productId,
            items: [{ name: label, amount: totalStr }], total: totalStr, currency,
            invoiceUrl: `${SITE}/dashboard/library`, idempotencyKey: `${eventId}:receipt`,
          });
          await sendAssetReady({
            to: buyerEmail, name: buyerName, artifactLabel: label,
            resultUrl: `${SITE}/dashboard/library`,
            summary: "Your purchased model is unlocked and ready to download.",
            idempotencyKey: `${eventId}:asset`,
          });
        } catch (err) {
          console.warn("[webhook:receipt:product]", err instanceof Error ? err.message : err);
        }
      }
    }

    // Funnel: a completed subscription checkout is a paid conversion.
    if (obj.mode === "subscription" || meta.plan) {
      await trackEvent("purchase", { kind: "subscription", amountUsd });
    }

    // New paid subscription → welcome. Fired on the subscription checkout session (it carries
    // customer_email + metadata.plan); customer.subscription.created carries neither reliably.
    if (buyerEmail && (obj.mode === "subscription" || meta.plan)) {
      try {
        await sendWelcome({
          to: buyerEmail, name: buyerName,
          firstActionLabel: "Open your dashboard",
          firstActionUrl: `${SITE}/dashboard`,
          dashboardUrl: `${SITE}/dashboard/billing`,
          idempotencyKey: `${eventId}:welcome`,
        });
      } catch (err) {
        console.warn("[webhook:welcome:subscription]", err instanceof Error ? err.message : err);
      }
    }
  }

  // Failed recurring payment → dunning / "update your card".
  if (ev.type === "invoice.payment_failed") {
    const email = typeof obj.customer_email === "string" ? obj.customer_email : undefined;
    const name = typeof obj.customer_name === "string" ? obj.customer_name : undefined;
    if (email) {
      try {
        await sendPaymentFailed({
          to: email, name, amount: money(obj.amount_due, obj.currency),
          updateUrl: `${SITE}/dashboard/billing`, idempotencyKey: eventId,
        });
      } catch (err) {
        console.warn("[webhook:payment-failed]", err instanceof Error ? err.message : err);
      }
    }
  }

  return NextResponse.json({ ok: true });
}
