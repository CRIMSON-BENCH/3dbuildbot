import { llmsTxt } from "@crimson-bench/core/seo";

// /llms.txt — AI-readability standard (BUILD-SPEC §3.8). Served so AI search engines can
// orient and cite 3DBuildBot.
export const dynamic = "force-static";

export function GET() {
  const body = llmsTxt({
    name: "3DBuildBot",
    summary:
      "Instant CAD quotes and US-made custom manufacturing — FDM, SLS, SLA, MJF, and 5-axis CNC — with AI design-for-manufacturing analysis, a materials advisor, part reverse-engineering, and a US supplier network.",
    sections: [
      {
        title: "Start here",
        links: [
          { label: "Home", href: "https://www.3dbuildbot.com" },
          { label: "Pricing", href: "https://www.3dbuildbot.com/pricing" },
          { label: "Materials", href: "https://www.3dbuildbot.com/materials" },
          { label: "Processes", href: "https://www.3dbuildbot.com/processes" },
        ],
      },
      {
        title: "AI tools",
        links: [
          { label: "DFM analysis", href: "https://www.3dbuildbot.com/tools/dfm" },
          { label: "Reverse-engineer a part", href: "https://www.3dbuildbot.com/tools/reverse-engineer" },
          { label: "Materials advisor", href: "https://www.3dbuildbot.com/tools/materials" },
        ],
      },
      {
        title: "Legal",
        links: [
          { label: "Terms", href: "https://www.3dbuildbot.com/terms" },
          { label: "Privacy", href: "https://www.3dbuildbot.com/privacy" },
          { label: "Acceptable Use", href: "https://www.3dbuildbot.com/acceptable-use" },
        ],
      },
    ],
  });
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
