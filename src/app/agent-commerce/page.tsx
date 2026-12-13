import type { Metadata } from "next";
import Link from "next/link";
import { Container, Section } from "@/components/Card";

export const metadata: Metadata = {
  title: "Agent-native commerce — quote, DFM & order over MCP | 3DBuildBot",
  description:
    "3DBuildBot is the first factory an AI agent can transact with end to end: quote a part, DFM-check it, and place an order over the Model Context Protocol. Bearer-key auth, DFM-gated, and payment always completed by a human via the returned checkout link.",
  alternates: { canonical: "https://www.3dbuildbot.com/agent-commerce" },
};

export default function AgentCommercePage() {
  return (
    <Section>
      <Container className="max-w-3xl">
        <div className="text-xs font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400 mb-2">Agent-native commerce</div>
        <h1 className="text-4xl font-semibold tracking-tight">The first factory an AI agent can quote, DFM-check, and order — end to end.</h1>
        <p className="mt-4 text-lg text-slate-600 dark:text-slate-400 leading-relaxed">
          3DBuildBot speaks the Model Context Protocol. An agent can price a part, check it for manufacturability, and place the order over MCP — no human in the loop until payment. Same capabilities are on the REST API and a Claude plugin manifest.
        </p>

        <div className="mt-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs font-mono uppercase tracking-widest text-slate-500 mb-3">The loop (MCP tools)</div>
          <ol className="space-y-2 text-sm">
            <li><code className="font-mono text-brand-600 dark:text-brand-400">search_catalog</code> — find a print-ready design, or skip straight to a custom part.</li>
            <li><code className="font-mono text-brand-600 dark:text-brand-400">get_quote</code> — instant price for FDM / SLA / SLS / MJF / CNC from real geometry.</li>
            <li><code className="font-mono text-brand-600 dark:text-brand-400">check_dfm</code> — a printability verdict (overhangs, walls, manifold, trapped volume), no spend.</li>
            <li><code className="font-mono text-brand-600 dark:text-brand-400">create_order</code> — places the order and returns a Stripe checkout URL.</li>
          </ol>
        </div>

        <div className="mt-6 grid sm:grid-cols-3 gap-3">
          <Fact title="Authenticated" body="Bearer API key, scoped to the key's team — the same key as the REST API." />
          <Fact title="DFM-gated" body="A flagged part needs explicit approval (dfmAck) before an order is placed." />
          <Fact title="Human pays" body="create_order never charges a card — it returns a checkout link the human completes." />
        </div>

        <div className="mt-8 space-y-2 text-sm text-slate-600 dark:text-slate-400">
          <div><span className="font-mono text-slate-500">MCP endpoint:</span> <code className="font-mono">POST /api/mcp</code> (JSON-RPC 2.0)</div>
          <div><span className="font-mono text-slate-500">REST:</span> <code className="font-mono">/api/v1/*</code> · <span className="font-mono text-slate-500">OpenAPI:</span> <code className="font-mono">/api/v1/openapi.json</code></div>
          <div><span className="font-mono text-slate-500">Plugin manifest:</span> <code className="font-mono">/.well-known/ai-plugin.json</code></div>
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/dashboard/api-keys" className="inline-flex items-center justify-center rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold px-5 py-3">Get an API key →</Link>
          <Link href="/api-docs" className="inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium px-5 py-3">Read the API docs</Link>
        </div>
      </Container>
    </Section>
  );
}

function Fact({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
      <div className="font-semibold text-slate-900 dark:text-slate-100">{title}</div>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{body}</p>
    </div>
  );
}
