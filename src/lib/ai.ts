// src/lib/ai.ts — 3DBuildBot's single doorway to paid Claude.
//
// Product AI is Claude, tiered (BUILD-SPEC §1), and EVERY paid call is metered through the
// shared token wallet via @crimson-bench/core/ai.meteredGenerate (debit → run → settle).
// House rule (§3.3): free tools never call paid AI, and there is no free path to paid Claude.
//
// This module enforces that with one helper, runMeteredOrPreview:
//   • A feature runs real paid Claude ONLY when the caller is a signed-in Clerk user AND
//     ANTHROPIC_API_KEY is configured. The wallet then enforces the token balance.
//   • Otherwise (anonymous, no tokens pre-live, or `preview:true`) it returns the feature's
//     deterministic FREE PREVIEW — no model call, no spend.
//   • Insufficient balance surfaces as a 402 upsell; a not-yet-live wallet/key degrades
//     gracefully to the free preview so the app is demo-ready before the owner adds the key.

import { NextResponse } from "next/server";
import {
  meteredGenerate,
  MODELS,
  AiNotConfiguredError,
  isClaudeConfigured,
  type ModelTier,
  type ChatMessage,
} from "@crimson-bench/core/ai";
import {
  InsufficientTokensError,
  WalletNotConfiguredError,
  WalletError,
  getWallet,
} from "@crimson-bench/core/wallet";
import { getAuthedUserId as clerkGetAuthedUserId } from "@crimson-bench/core/auth";

export { MODELS, isClaudeConfigured, AiNotConfiguredError, InsufficientTokensError };
export type { ModelTier, ChatMessage };
export { getWallet };

/** Thrown by runMeteredOrPreview when the user can't afford the call. Routes map it to 402. */
export class NeedTokensError extends Error {
  balance: number;
  needed: number;
  upsellUrl?: string;
  constructor(e: InsufficientTokensError) {
    super(e.message);
    this.name = "NeedTokensError";
    this.balance = e.balance;
    this.needed = e.needed;
    this.upsellUrl = e.upsellUrl;
  }
}

export interface MeteredRunOpts {
  /** Feature key for wallet telemetry, e.g. "dfm" | "materials-chat" | "text-to-3d". */
  feature: string;
  /** Claude tier: "cheap" (haiku) | "standard" (sonnet) | "premium" (opus). Default standard. */
  tier?: ModelTier;
  system?: string;
  prompt?: string;
  messages?: ChatMessage[];
  json?: boolean;
  maxTokens?: number;
  temperature?: number;
  /** Clerk user id if the route already resolved it; otherwise resolved here. */
  userId?: string | null;
  /** Force the free preview — no paid call, no spend. */
  preview?: boolean;
}

export interface MeteredRunResult<T> {
  /** Parsed AI data (json mode) or the preview payload. */
  data: T;
  /** Raw model text when not in json mode. */
  text?: string;
  /** true = deterministic free preview (0 tokens); false = real Claude (tokens charged). */
  preview: boolean;
  model?: string;
  tokensCharged?: number;
}

/**
 * Run a metered Claude generation, or the deterministic free preview.
 * `previewFn` produces the free, no-AI output; it is used for anonymous users, when the
 * wallet/key isn't live yet, or when `preview` is requested.
 */
export async function runMeteredOrPreview<T>(
  opts: MeteredRunOpts,
  previewFn: () => T | Promise<T>,
): Promise<MeteredRunResult<T>> {
  const userId = opts.userId ?? (await getAuthedUserId());

  if (opts.preview || !userId || !isClaudeConfigured()) {
    return { data: await previewFn(), preview: true };
  }

  try {
    const r = await meteredGenerate<T>({
      userId,
      feature: opts.feature,
      tier: opts.tier ?? "standard",
      system: opts.system,
      prompt: opts.prompt,
      messages: opts.messages,
      json: opts.json,
      maxTokens: opts.maxTokens,
      temperature: opts.temperature,
    });
    if (opts.json && r.data == null) {
      // Model returned unparseable JSON — fall back so the user still gets a result.
      return { data: await previewFn(), preview: true };
    }
    return {
      data: (opts.json ? (r.data as T) : (r.text as unknown as T)),
      text: r.text,
      preview: false,
      model: r.model,
      tokensCharged: r.tokensCharged,
    };
  } catch (e) {
    if (e instanceof InsufficientTokensError) throw new NeedTokensError(e);
    // Wallet/key not configured yet, or a wallet transport error: degrade to the free preview.
    if (
      e instanceof AiNotConfiguredError ||
      e instanceof WalletNotConfiguredError ||
      e instanceof WalletError
    ) {
      return { data: await previewFn(), preview: true };
    }
    throw e;
  }
}

/** Standard 402 upsell response for a NeedTokensError. */
export function tokensUpsellResponse(e: NeedTokensError): NextResponse {
  return NextResponse.json(
    {
      ok: false,
      error: "insufficient_tokens",
      message: "You're out of tokens for this AI feature.",
      balance: e.balance,
      needed: e.needed,
      upsellUrl: e.upsellUrl ?? "/pricing",
    },
    { status: 402 },
  );
}

/**
 * The current Clerk user id, or null. Returns null (never throws) when Clerk isn't configured or
 * its middleware didn't run, so anonymous / free-preview paths keep working before keys are set.
 */
export async function getAuthedUserId(): Promise<string | null> {
  try {
    return await clerkGetAuthedUserId();
  } catch {
    return null;
  }
}
