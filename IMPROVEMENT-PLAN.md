# 3DBuildBot — Best-in-class improvement plan

Reference app for Crimson Bench V2. Live at 3dbuildbot.com. This pass builds **off current `main`** (3166503, post PR #56 nav-prerender fix) in worktree `stoic-grothendieck-b5bf48`, verifies build-green, deploys a Vercel **preview**, smoke-tests, and only then merges to `main` (production).

The app is already deep: Clerk + Stripe + Blob + Analytics + Postgres + Capacitor, a deterministic quote/DFM/print-success engine, a Stripe-Connect creator marketplace + print-on-demand, text-to-3D, a 3D viewer, an MCP server + REST API, and the Print-Guaranteed warranty. So this is a sharpening pass, not a rebuild — concentrate force on the one wedge rivals can't copy and fix the few places it isn't carried through.

## The weakest areas (what this pass reworks)

1. **The printability guarantee is invisible until checkout.** `printSuccess()` and the Print-Guaranteed warranty are the core wedge, but a shopper only sees a score *after* uploading a part or deep in a quote. Every marketplace card, product page, search result, and agent response shows price and specs — never the one number that says "this will actually print." The promise is staked privately.

2. **The marketplace doesn't sell on the wedge.** Store cards and `/api/catalog-search` expose family/price/license but no printability, and you can't filter or sort by it. The AI-searchable catalog answers "what" but not "which of these is a safe print."

3. **Agent commerce can't rank on the wedge.** The MCP `search_catalog` tool returns id/slug/name/tagline/url. An AI agent choosing a design for a human has no printability signal, so agent-native commerce competes on price alone.

4. **Native mobile feel is one tap deep.** Haptics are wired on exactly one nav CTA. The key conversion moments — Print this now, buy, AI search, a DFM pass/fail — land flat in the iOS/Android shell.

## The flagship: **Printability, staked publicly**

Make the Print-Guaranteed promise a public, up-front fact on every surface, backed by the existing deterministic engine (zero AI spend → honors the §3.3 house rule: free surfaces call no paid AI).

- **`src/lib/printability.ts`** — one pure source of truth. `catalogPrintability(model)` runs the existing `printSuccess()` on a design's geometry at the print-on-demand default (FDM/PLA) and returns `{ score, band, guaranteed, label }`, tied to the existing `GUARANTEE_MIN_SCORE` (85) so "guaranteed" means exactly what `/print-guaranteed` promises. No new scoring; one consistent number everywhere.
- **`<PrintabilityBadge/>`** — a public badge: `96% Print-Success · ✓ Print-Guaranteed`, band-colored, linking to `/print-guaranteed`.
- **Carried through every surface, before the buyer commits:**
  - Store cards (`StoreBrowser`) and the SSR store index.
  - Product page (`ProductPage`) — badge in the hero + a "Printability" block explaining the score and the guarantee.
  - `/api/catalog-search` — returns `printability` per result, adds a **Guaranteed-only** facet and a **print-success** sort.
  - MCP `search_catalog` + REST `/api/v1/catalog` — return `printSuccess` + `guaranteed` so agents rank on the wedge.
- **`/print-guaranteed`** — show how much of the live catalog qualifies and link into the store filtered to guaranteed designs.

No competitor (Xometry, Shapeways, MakerWorld, Printables, Thingiverse) publishes a printability score with a reprint-free guarantee on every listing. This turns the warranty from a policy page into the catalog's primary sort.

## Platform tailoring (native feel)

- **Haptics on the moments that matter**, via `useHaptics()` from `@crimson-bench/core/mobile-ui` (no-op on web): `light` on AI search + Print-this-now, `success` on a DFM/print-check pass and a completed quote, `warning` on a no-go. One shared hook, the pattern `Nav` already uses.
- **macOS (Tauri) + Android** targets already scaffolded; confirmed building, not re-cut.
- **WebXR/VR viewer** — stretch, only if the core lands clean.

## Guardrails honored

Real testimonials/metrics/track record kept intact. Every paid AI feature stays token-gated; the new printability surfaces are deterministic and call no paid AI. Confident plain voice, no hedge/disclaimer meta-commentary. Clerk auth, Stripe, and the demo account untouched. No fabricated records or reviews — printability is computed from each design's real geometry.

## Verify → deploy

`tsc --noEmit` clean → `next build` green → deploy branch to a Vercel **preview** → smoke-test (home loads, `/sign-in` works with the demo login, `/store` + `/print-guaranteed` render, no server 500s). Only if all pass: merge to `main` (triggers production) and confirm 3dbuildbot.com live. Any failure → stop and report to the mother.
