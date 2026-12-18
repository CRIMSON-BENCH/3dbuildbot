// Canonical cross-app consent writer (portfolio-locked legal architecture).
// Every app records signup / first-use consent into the ONE shared
// public.legal_consents table so acceptance is auditable across the whole
// portfolio together — in addition to the per-app audit log. Insert goes through
// Supabase PostgREST with the service-role key (bypasses RLS). It NEVER throws:
// consent capture must not break signup, and if Supabase isn't configured yet the
// local audit-log record still stands.
//
// Table shape (public.legal_consents): user_id, app_id, version, kind
// (default 'signup'), optional ip / user_agent, accepted_at / created_at default now().

const SB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SB_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const APP_ID = process.env.NEXT_PUBLIC_APP_ID ?? "3db";
const TABLE = process.env.SUPABASE_CONSENT_TABLE || "legal_consents";

export interface ConsentInsert {
  /** Our user id (same id used in the audit log). */
  userId: string;
  /** Legal terms version accepted (LEGAL_VERSION from @crimson-bench/core/legal). */
  version: string;
  /** What triggered the record. Defaults to "signup". "purchase" = a per-purchase clickwrap.
   *  "account-deletion" = a content-free marker that the user requested erasure (5.1.1(v)). */
  kind?: "signup" | "first-signin" | "purchase" | "account-deletion";
  /** Override the app id (defaults to NEXT_PUBLIC_APP_ID, else "3db"). */
  appId?: string;
  ip?: string | null;
  userAgent?: string | null;
  /** For purchase consent: the order / product reference the acknowledgement was tied to. */
  ref?: string | null;
}

/** Persist one consent record to the shared cross-app table. No-ops (and logs) on any failure. */
export async function recordLegalConsent(input: ConsentInsert): Promise<boolean> {
  if (!SB_URL || !SB_KEY) return false; // not configured — audit log still holds the record
  try {
    const res = await fetch(`${SB_URL.replace(/\/$/, "")}/rest/v1/${TABLE}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        apikey: SB_KEY,
        authorization: `Bearer ${SB_KEY}`,
        prefer: "return=minimal",
      },
      body: JSON.stringify({
        user_id: input.userId,
        app_id: input.appId ?? APP_ID,
        version: input.version,
        kind: input.kind ?? "signup",
        ...(input.ip ? { ip: input.ip } : {}),
        ...(input.userAgent ? { user_agent: input.userAgent } : {}),
        ...(input.ref ? { ref: input.ref } : {}),
      }),
    });
    if (!res.ok) {
      console.error(`legal_consents insert failed: ${res.status} ${await res.text().catch(() => "")}`);
      return false;
    }
    return true;
  } catch (e) {
    console.error(`legal_consents insert error: ${(e as Error).message}`);
    return false;
  }
}
