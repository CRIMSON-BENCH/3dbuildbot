// 3DBuildBot transactional + lifecycle email.
//
// All mail ships through the shared @crimson-bench/core/email engine: one portfolio Resend
// key, the From/reply-to resolved per app from env (3DBuildBot <no-reply@crimsonbench.com>
// today, flips to its own domain the moment that domain is verified — no code change), and
// the operative legal footer baked into APP_BRANDS["3db"] so every templated send carries it
// automatically. Raw-HTML sends get the same footer appended here.
//
// This module keeps 3DBuildBot's existing call-site API (sendEmail, addToNewsletter,
// isEmailConfigured) so the raw notification routes did not have to change, and adds typed
// helpers that render cb-core's catalog templates for the lifecycle send-sites (receipts,
// welcome, asset-ready, payment-failed, abandoned-quote drip).
import {
  sendEmail as coreSendEmail,
  sendTransactional,
  sendLifecycle,
  subscribeContact,
  getSender,
  isEmailConfigured as coreIsEmailConfigured,
  type EmailSendResult,
  type ReceiptLineItem,
} from "@crimson-bench/core/email";

const APP_ID = process.env.NEXT_PUBLIC_APP_ID ?? "3db";

/** Resolved 3DBuildBot sender (shared Resend key, per-app From + reply-to from env). */
function sender() {
  return getSender(APP_ID);
}

/** The operative legal footer line (templated sends include it automatically). */
export const legalDisclaimer = () => sender().disclaimer;

/** True when the single portfolio Resend key is configured. */
export const isEmailConfigured = () => coreIsEmailConfigured();

function withLegalFooter(html: string): string {
  if (html.includes("data-cb-legal")) return html;
  const footer = `<p data-cb-legal="1" style="font-size:11px;color:#64748b;margin-top:24px;border-top:1px solid #e2e8f0;padding-top:12px">${sender().disclaimer}</p>`;
  return html + footer;
}

// --- Backward-compatible transport ------------------------------------------------
// Existing raw-HTML notification routes (contact, waitlist, stl-request, creator listing,
// for-shops apply, weekly blog) keep calling sendEmail(); it now ships through the shared
// engine with the 3db sender + reply-to and the legal footer appended.
export async function sendEmail(input: {
  to: string;
  subject: string;
  html: string;
  from?: string;
}): Promise<EmailSendResult> {
  const s = sender();
  return coreSendEmail({
    to: input.to,
    from: input.from || `${s.appName} <${s.fromAddress}>`,
    replyTo: s.replyTo,
    subject: input.subject,
    html: withLegalFooter(input.html),
  });
}

/** Newsletter subscribe → the app's shared Resend Audience. No-op (simulated) when unconfigured. */
export async function addToNewsletter(email: string): Promise<EmailSendResult> {
  return subscribeContact(email, { appId: APP_ID });
}

// --- Lifecycle helpers (cb-core catalog templates; legal footer is automatic) -------

/** Order / purchase receipt (transactional). Pass the webhook event id as idempotencyKey. */
export async function sendReceipt(opts: {
  to: string;
  name?: string;
  orderId: string;
  items: ReceiptLineItem[];
  total: string;
  currency?: string;
  cardBrand?: string;
  last4?: string;
  invoiceUrl?: string;
  idempotencyKey?: string;
}): Promise<EmailSendResult> {
  return sendTransactional({
    to: opts.to,
    appId: APP_ID,
    template: "receipt",
    idempotencyKey: opts.idempotencyKey,
    data: {
      name: opts.name,
      orderId: opts.orderId,
      items: opts.items,
      total: opts.total,
      currency: opts.currency,
      cardBrand: opts.cardBrand,
      last4: opts.last4,
      invoiceUrl: opts.invoiceUrl,
    },
  });
}

/** Welcome email (transactional) — new account, or a newly started paid subscription. */
export async function sendWelcome(opts: {
  to: string;
  name?: string;
  firstActionLabel: string;
  firstActionUrl: string;
  dashboardUrl?: string;
  idempotencyKey?: string;
}): Promise<EmailSendResult> {
  return sendTransactional({
    to: opts.to,
    appId: APP_ID,
    template: "welcome",
    idempotencyKey: opts.idempotencyKey,
    data: {
      name: opts.name,
      firstActionLabel: opts.firstActionLabel,
      firstActionUrl: opts.firstActionUrl,
      dashboardUrl: opts.dashboardUrl,
    },
  });
}

/** "Your part / quote / download is ready" (transactional). */
export async function sendAssetReady(opts: {
  to: string;
  name?: string;
  artifactLabel: string;
  resultUrl: string;
  summary?: string;
  idempotencyKey?: string;
}): Promise<EmailSendResult> {
  return sendTransactional({
    to: opts.to,
    appId: APP_ID,
    template: "asset-ready",
    idempotencyKey: opts.idempotencyKey,
    data: {
      name: opts.name,
      artifactLabel: opts.artifactLabel,
      resultUrl: opts.resultUrl,
      summary: opts.summary,
    },
  });
}

/** Failed subscription / invoice payment (transactional). */
export async function sendPaymentFailed(opts: {
  to: string;
  name?: string;
  amount: string;
  reason?: string;
  updateUrl: string;
  pauseDateLabel?: string;
  idempotencyKey?: string;
}): Promise<EmailSendResult> {
  return sendTransactional({
    to: opts.to,
    appId: APP_ID,
    template: "payment-failed",
    idempotencyKey: opts.idempotencyKey,
    data: {
      name: opts.name,
      amount: opts.amount,
      reason: opts.reason,
      updateUrl: opts.updateUrl,
      pauseDateLabel: opts.pauseDateLabel,
    },
  });
}

/** Abandoned-quote nudge (marketing/lifecycle — one-click unsubscribe injected automatically). */
export async function sendAbandonedQuoteDrip(opts: {
  to: string;
  name?: string;
  itemName: string;
  price: string;
  resumeUrl: string;
  incentive?: string;
}): Promise<EmailSendResult> {
  return sendLifecycle({
    to: opts.to,
    appId: APP_ID,
    template: "abandoned-checkout",
    data: {
      name: opts.name,
      itemName: opts.itemName,
      price: opts.price,
      resumeUrl: opts.resumeUrl,
      incentive: opts.incentive,
    },
  });
}
