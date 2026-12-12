"use client";
// AI model remixing: generate a base parametric part from a prompt, then iterate it with
// plain-English instructions ("make it 15% bigger, add two M4 tabs"). Each remix re-renders a real
// STL. Claude does the edit (token-gated); a free deterministic preview scales + adds tabs/holes.
import { useMemo, useState } from "react";
import Link from "next/link";
import { ThreeViewer } from "./ThreeViewer";
import { AiDisclaimer } from "./AiDisclaimer";

interface Spec { name: string; notes?: string; features: unknown[] }
interface ModelState { spec: Spec; stlBase64: string; metadata: { bboxMm: { x: number; y: number; z: number }; volumeCm3: number; triangleCount: number }; preview: boolean }

function b64ToFile(b64: string, name: string): File {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new File([bytes], name, { type: "model/stl" });
}

export function RemixTool() {
  const [basePrompt, setBasePrompt] = useState("");
  const [instruction, setInstruction] = useState("");
  const [model, setModel] = useState<ModelState | null>(null);
  const [busy, setBusy] = useState<"base" | "remix" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [upsell, setUpsell] = useState<string | null>(null);

  const stlFile = useMemo(() => (model ? b64ToFile(model.stlBase64, "model.stl") : null), [model]);

  async function generateBase() {
    if (basePrompt.trim().length < 3) return;
    setBusy("base"); setErr(null); setUpsell(null);
    try {
      const r = await fetch("/api/text-to-3d", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ prompt: basePrompt }) });
      if (r.status === 402) { const d = await r.json().catch(() => ({})); setUpsell(d.upsellUrl ?? "/pricing"); return; }
      const d = await r.json();
      if (d.ok) setModel({ spec: d.spec, stlBase64: d.stlBase64, metadata: d.metadata, preview: !!d.preview });
      else setErr(d.error || "Generation failed");
    } catch { setErr("Generation failed"); } finally { setBusy(null); }
  }

  async function remix() {
    if (!model || instruction.trim().length < 2) return;
    setBusy("remix"); setErr(null); setUpsell(null);
    try {
      const r = await fetch("/api/remix", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ spec: model.spec, instruction }) });
      if (r.status === 402) { const d = await r.json().catch(() => ({})); setUpsell(d.upsellUrl ?? "/pricing"); return; }
      const d = await r.json();
      if (d.ok) { setModel({ spec: d.spec, stlBase64: d.stlBase64, metadata: d.metadata, preview: !!d.preview }); setInstruction(""); }
      else setErr(d.error || "Remix failed");
    } catch { setErr("Remix failed"); } finally { setBusy(null); }
  }

  function download() {
    if (!stlFile) return;
    const url = URL.createObjectURL(stlFile);
    const a = document.createElement("a"); a.href = url; a.download = stlFile.name;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  }

  const field = "w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm";

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <div className="space-y-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400 mb-2">1 · Base part</div>
          <textarea value={basePrompt} onChange={(e) => setBasePrompt(e.target.value)} rows={2} placeholder="Describe a starting part — e.g. “a 60×40×8mm mounting plate with a 20mm center bore”" className={field} />
          <button onClick={generateBase} disabled={busy !== null} className="mt-2 w-full rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-sm font-semibold py-2.5">{busy === "base" ? "Generating…" : "Generate base →"}</button>
        </div>

        <div className={`rounded-xl border p-5 ${model ? "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900" : "border-dashed border-slate-300 dark:border-slate-700 opacity-60"}`}>
          <div className="text-xs font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400 mb-2">2 · Remix</div>
          <input value={instruction} onChange={(e) => setInstruction(e.target.value)} disabled={!model} placeholder="e.g. make it 15% bigger, add two M4 tabs" className={field} onKeyDown={(e) => { if (e.key === "Enter") remix(); }} />
          <button onClick={remix} disabled={!model || busy !== null} className="mt-2 w-full rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 disabled:opacity-60 text-sm font-semibold py-2.5">{busy === "remix" ? "Remixing…" : "Apply remix →"}</button>
          <p className="mt-2 text-[11px] text-slate-500">Chain remixes — each applies to the current model. Try “scale by 20%”, “add 4 M3 holes”, “make it half as thick”.</p>
        </div>

        {err && <div className="rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 px-3 py-2 text-xs text-red-700 dark:text-red-300">{err}</div>}
        {upsell && <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">Out of tokens for the Claude edit. <Link href={upsell} className="underline">Add tokens →</Link> — the free deterministic remix still runs.</div>}
      </div>

      <div>
        {model && stlFile ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between mb-2">
              <div className="text-sm font-semibold">{model.spec.name}</div>
              <span className="text-[10px] font-mono uppercase tracking-widest text-slate-500">{model.preview ? "free preview" : "Claude"}</span>
            </div>
            <ThreeViewer file={stlFile} height={280} />
            <div className="mt-3 grid grid-cols-3 gap-2 text-xs font-mono">
              <div className="rounded bg-slate-50 dark:bg-slate-800/50 p-2"><div className="text-slate-500">Bbox</div>{model.metadata.bboxMm.x}×{model.metadata.bboxMm.y}×{model.metadata.bboxMm.z}mm</div>
              <div className="rounded bg-slate-50 dark:bg-slate-800/50 p-2"><div className="text-slate-500">Volume</div>{model.metadata.volumeCm3.toFixed(1)} cm³</div>
              <div className="rounded bg-slate-50 dark:bg-slate-800/50 p-2"><div className="text-slate-500">Tris</div>{model.metadata.triangleCount.toLocaleString()}</div>
            </div>
            {model.spec.notes && <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">{model.spec.notes}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={download} className="px-3 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold">↓ Download STL</button>
              <Link href="/quote" className="px-3 py-2 rounded-lg border border-brand-300 dark:border-brand-700 text-brand-700 dark:text-brand-300 text-xs font-medium">Order this print →</Link>
            </div>
            <AiDisclaimer className="mt-2" />
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 h-full min-h-[300px] flex items-center justify-center text-sm text-slate-500 p-6 text-center">Generate a base part, then remix it with plain-English edits.</div>
        )}
      </div>
    </div>
  );
}
