import type { MetadataRoute } from "next";

// Private surfaces that no crawler should index (gated app + internal tooling).
const PRIVATE = ["/dashboard/", "/admin/", "/partner/", "/api/", "/nda/", "/q/", "/promo/", "/traceability/", "/invites/", "/procurement/session/"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      // Major search engines: everything public.
      { userAgent: "Googlebot", allow: "/" },
      { userAgent: "Bingbot", allow: "/" },
      { userAgent: "DuckDuckBot", allow: "/" },
      { userAgent: "Slurp", allow: "/" }, // Yahoo
      // Everyone else: public content, not the gated app/admin surfaces.
      { userAgent: "*", allow: "/", disallow: PRIVATE },
      // AI answer engines / assistants: allowed on public content (same private exclusions).
      // We WANT 3DBuildBot cited by AI assistants — only private surfaces stay out of bounds.
      { userAgent: "GPTBot", allow: "/", disallow: PRIVATE },
      { userAgent: "ClaudeBot", allow: "/", disallow: PRIVATE },
      { userAgent: "anthropic-ai", allow: "/", disallow: PRIVATE },
      { userAgent: "CCBot", allow: "/", disallow: PRIVATE },
      { userAgent: "PerplexityBot", allow: "/", disallow: PRIVATE },
      { userAgent: "Google-Extended", allow: "/", disallow: PRIVATE },
      // Amazonbot stays blocked (not in the approved AI allow-list).
      { userAgent: "Amazonbot", disallow: "/" },
    ],
    sitemap: "https://www.3dbuildbot.com/sitemap.xml",
    host: "https://www.3dbuildbot.com",
  };
}
