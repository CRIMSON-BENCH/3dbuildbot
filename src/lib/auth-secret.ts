// AUTH_SECRET is REQUIRED — there is no dev fallback. It signs and verifies every app-minted
// token: entitlement download URLs (§3.5), private-CAD access links, and partner sessions.
// Read lazily so `next build` never needs the value, but any sign/verify at runtime without it
// throws rather than silently falling back to a guessable, insecure key. Set AUTH_SECRET in the
// environment (see .env.example).
let cached: Uint8Array | null = null;

export function authSecret(): Uint8Array {
  if (cached) return cached;
  const value = process.env.AUTH_SECRET;
  if (!value) {
    throw new Error(
      "AUTH_SECRET is not set. It is required to sign and verify tokens; set it in the environment.",
    );
  }
  cached = new TextEncoder().encode(value);
  return cached;
}
