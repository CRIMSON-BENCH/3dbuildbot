"use client";
// Finished early-access capture for a free-STL model whose file isn't posted yet.
// Collects an email and notifies us to send the STL the moment it's released.
import { useState } from "react";

export function StlEarlyAccessForm({ slug, name }: { slug: string; name: string }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "ok" | "err">("idle");
  const [msg, setMsg] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("busy");
    try {
      const r = await fetch("/api/stl-request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, slug, name }),
      });
      if (!r.ok) throw new Error((await r.json()).error || "submit failed");
      setState("ok");
    } catch (e) {
      setState("err");
      setMsg(e instanceof Error ? e.message : "submit failed");
    }
  }

  if (state === "ok") {
    return (
      <div className="mt-4 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-200">
        ✓ You're on the list — we'll email the STL the moment it's released.
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-4">
      <label htmlFor={`stl-ea-${slug}`} className="block text-xs text-slate-600 dark:text-slate-400 mb-1.5">
        Get this STL by email the moment it's released
      </label>
      <div className="flex gap-2">
        <input
          id={`stl-ea-${slug}`}
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@email.com"
          className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={state === "busy"}
          className="px-3 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-sm font-medium whitespace-nowrap"
        >
          {state === "busy" ? "…" : "Email me the STL"}
        </button>
      </div>
      {state === "err" && <div className="mt-1 text-xs text-red-600">{msg}</div>}
    </form>
  );
}
