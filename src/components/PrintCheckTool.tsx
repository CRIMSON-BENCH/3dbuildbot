"use client";
// "Will it print on MY printer?" — generate a model, validate it against the chosen printer, and
// show go / repaired / no-go with the fixed, downloadable file.
import { useState, useMemo } from "react";
import { ThreeViewer } from "@/components/ThreeViewer";
import { AiDisclaimer } from "@/components/AiDisclaimer";

interface Printer { slug: string; name: string }
interface Check {
  verdict: "go" | "repaired" | "no-go";
  manifold: boolean; watertight: boolean; nonManifoldEdges: number; degenerateTriangles: number;
  minFeatureMm: number; wallOk: boolean; smallestHoleMm: number | null; toleranceOk: boolean;
  bboxMm: { x: number; y: number; z: number }; fitsBuildVolume: boolean;
  issues: string[]; repairs: string[];
}
interface Result {
  preview: boolean; printer: { slug: string; name: string }; name: string; notes: string;
  check: Check; metadata: { bboxMm: { x: number; y: number; z: number }; volumeCm3: number; triangleCount: number };
  stl_base64: string | null; tokensCharged?: number;
}

const EXAMPLES = [
  "A replacement knob for a stove, 35mm diameter with a D-shaped shaft hole",
  "A wall bracket with two M4 mounting holes and a cable slot",
  "A phone stand angled at 65 degrees",
];

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function PrintCheckTool({ printers, defaultPrinter }: { printers: Printer[]; defaultPrinter?: string }) {
  const [prompt, setPrompt] = useState("");
  const [printer, setPrinter] = useState(defaultPrinter || printers[0]?.slug || "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [upsell, setUpsell] = useState<{ balance: number; needed: number; url: string } | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  const file = useMemo(() => {
    if (!result?.stl_base64) return null;
    try { return new File([base64ToBytes(result.stl_base64) as BlobPart], "print-ready.stl", { type: "model/stl" }); } catch { return null; }
  }, [result]);

  async function run() {
    if (prompt.trim().length < 3) { setErr("Describe the part you want to print."); return; }
    setBusy(true); setErr(null); setUpsell(null); setResult(null);
    try {
      const res = await fetch("/api/print-check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ prompt, printer }) });
      const data = await res.json();
      if (res.status === 402) { setUpsell({ balance: data.balance ?? 0, needed: data.needed ?? 0, url: data.upsellUrl ?? "/pricing" }); return; }
      if (!data.ok) throw new Error(data.error || "Check failed");
      setResult(data as Result);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  function download() {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const a = document.createElement("a"); a.href = url; a.download = file.name; a.click();
    URL.revokeObjectURL(url);
  }

  const verdict = result?.check.verdict;
  const VBOX: Record<string, string> = {
    go: "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800",
    repaired: "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800",
    "no-go": "bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800",
  };
  const VTEXT: Record<string, string> = {
    go: "text-emerald-800 dark:text-emerald-300",
    repaired: "text-amber-800 dark:text-amber-300",
    "no-go": "text-red-800 dark:text-red-300",
  };

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Your printer</label>
        <select value={printer} onChange={(e) => setPrinter(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm">
          {printers.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
        </select>

        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mt-4 mb-1.5">Describe the part</label>
        <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3} maxLength={1000}
          placeholder="A replacement knob, 35mm, with a D-shaped shaft hole"
          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm" />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {EXAMPLES.map((ex) => (
            <button key={ex} onClick={() => setPrompt(ex)} className="text-[11px] rounded-full border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-slate-600 dark:text-slate-400 hover:border-brand-500">
              {ex.length > 40 ? ex.slice(0, 38) + "…" : ex}
            </button>
          ))}
        </div>

        <button onClick={run} disabled={busy} className="mt-4 w-full rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-sm font-semibold py-2.5">
          {busy ? "Checking…" : "Check & generate"}
        </button>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Free preview for everyone. Sign in and add tokens for the full Claude-designed, print-guaranteed model.</p>
        {err && <div className="mt-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 px-3 py-2 text-xs text-red-700 dark:text-red-300">{err}</div>}
        {upsell && <div className="mt-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">Out of tokens (balance {upsell.balance}, needs {upsell.needed}). <a href={upsell.url} className="font-semibold underline">Add tokens →</a></div>}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        {!result ? (
          <div className="h-full min-h-[280px] flex items-center justify-center text-center text-sm text-slate-400 dark:text-slate-600 px-6">
            Pick your printer, describe the part, and get a go/no-go — with a file that&apos;s been checked for manifold geometry, wall thickness, and your printer&apos;s tolerances.
          </div>
        ) : (
          <div className="space-y-4">
            <div className={`rounded-lg border px-3 py-2.5 ${VBOX[verdict!]}`}>
              <div className={`text-sm font-semibold ${VTEXT[verdict!]}`}>
                {verdict === "go" ? "✓ Good to print" : verdict === "repaired" ? "✓ Auto-repaired — good to print" : "✕ Can't guarantee this print"} on {result.printer.name}
              </div>
              {result.notes && <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">{result.name}</div>}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <CheckRow label="Watertight mesh" ok={result.check.watertight} detail={result.check.watertight ? "no open edges" : "has open edges"} />
              <CheckRow label="Wall thickness" ok={result.check.wallOk} detail={`min ${result.check.minFeatureMm}mm`} />
              <CheckRow label="Hole tolerance" ok={result.check.toleranceOk} detail={result.check.smallestHoleMm != null ? `min hole ${result.check.smallestHoleMm}mm` : "no holes"} />
              <CheckRow label="Fits build volume" ok={result.check.fitsBuildVolume} detail={`${result.check.bboxMm.x}×${result.check.bboxMm.y}×${result.check.bboxMm.z}mm`} />
            </div>

            {result.check.repairs.length > 0 && (
              <ul className="text-xs text-amber-700 dark:text-amber-400 space-y-1">
                {result.check.repairs.map((r) => <li key={r}>↻ {r}</li>)}
              </ul>
            )}
            {result.check.issues.length > 0 && (
              <ul className="text-xs text-red-700 dark:text-red-400 space-y-1">
                {result.check.issues.map((r) => <li key={r}>• {r}</li>)}
              </ul>
            )}

            {file && <ThreeViewer file={file} height={240} />}

            {file ? (
              <button onClick={download} className="w-full rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold py-2.5">Download print-ready STL</button>
            ) : (
              <div className="text-xs text-slate-500 dark:text-slate-400">No file released — the part failed validation for this printer. Try a different printer or adjust the request.</div>
            )}
            <AiDisclaimer className="mt-3" />
          </div>
        )}
      </div>
    </div>
  );
}

function CheckRow({ label, ok, detail }: { label: string; ok: boolean; detail: string }) {
  return (
    <div className="rounded-lg bg-slate-50 dark:bg-slate-800/50 p-2.5">
      <div className="flex items-center gap-1.5">
        <span className={ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}>{ok ? "✓" : "✕"}</span>
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{label}</span>
      </div>
      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 ml-5">{detail}</div>
    </div>
  );
}
