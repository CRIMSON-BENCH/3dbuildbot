"use client";
// Text-to-3D tool UI. Prompt -> POST /api/text-to-3d -> real STL rendered in the live viewer,
// with metadata, a download, and an instant-quote CTA that reuses the quote engine.
import { useState, useMemo } from "react";
import { ThreeViewer } from "@/components/ThreeViewer";
import { ModelExportButtons } from "@/components/ModelExportButtons";

interface Metadata { bboxMm: { x: number; y: number; z: number }; volumeCm3: number; triangleCount: number }
interface GenResult { name: string; notes: string; metadata: Metadata; stlBase64: string; preview: boolean; tokensCharged?: number }

const EXAMPLES = [
  "A phone stand for a desk, 60mm wide, angled at 65 degrees",
  "A wall bracket with two M4 mounting holes and a cable slot",
  "A 40mm cube enclosure with a 30mm circular lid recess",
  "A hex-pattern coaster, 90mm across, 4mm thick",
];

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function TextTo3DTool() {
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [upsell, setUpsell] = useState<{ balance: number; needed: number; url: string } | null>(null);
  const [result, setResult] = useState<GenResult | null>(null);
  const [quote, setQuote] = useState<{ total: string; lead: string } | null>(null);
  const [quoting, setQuoting] = useState(false);

  const file = useMemo(() => {
    if (!result) return null;
    try {
      const bytes = base64ToBytes(result.stlBase64);
      return new File([bytes as BlobPart], `${slug(result.name)}.stl`, { type: "model/stl" });
    } catch {
      return null;
    }
  }, [result]);

  async function generate() {
    if (prompt.trim().length < 3) { setErr("Describe the part you want (a sentence or two)."); return; }
    setBusy(true); setErr(null); setUpsell(null); setResult(null); setQuote(null);
    try {
      const res = await fetch("/api/text-to-3d", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const data = await res.json();
      if (res.status === 402) {
        setUpsell({ balance: data.balance ?? 0, needed: data.needed ?? 0, url: data.upsellUrl ?? "/pricing" });
        return;
      }
      if (!data.ok) throw new Error(data.error || "Generation failed");
      setResult(data as GenResult);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function quoteIt() {
    if (!result) return;
    setQuoting(true); setQuote(null);
    try {
      const res = await fetch("/api/quote", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          partName: result.name,
          volumeCm3: result.metadata.volumeCm3,
          bboxMm: result.metadata.bboxMm,
          triangleCount: result.metadata.triangleCount,
          processSlug: "fdm",
          materialSlug: "pla",
          quantity: 1,
        }),
      });
      const data = await res.json();
      if (data.ok && data.quote?.compatible !== false) {
        setQuote({ total: `$${(data.quote.totalPriceCents / 100).toFixed(2)}`, lead: data.quote.leadTimeDays });
      } else {
        setErr(data.quote?.reason || data.error || "Could not price this part.");
      }
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setQuoting(false);
    }
  }

  function download() {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url; a.download = file.name; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      {/* Input */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Describe the part</label>
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={4}
          maxLength={1000}
          placeholder="e.g. A phone stand for a desk, 60mm wide, angled at 65 degrees"
          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
        />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {EXAMPLES.map((ex) => (
            <button key={ex} onClick={() => setPrompt(ex)} className="text-[11px] rounded-full border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-slate-600 dark:text-slate-400 hover:border-brand-500 hover:text-brand-600 dark:hover:text-brand-400">
              {ex.length > 42 ? ex.slice(0, 40) + "…" : ex}
            </button>
          ))}
        </div>
        <button
          onClick={generate}
          disabled={busy}
          className="mt-4 w-full rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-sm font-medium py-2.5"
        >
          {busy ? "Designing…" : "Generate 3D model"}
        </button>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          Free preview for everyone. Sign in and add tokens for the full Claude-designed part.
        </p>
        {err && <div className="mt-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 px-3 py-2 text-xs text-red-700 dark:text-red-300">{err}</div>}
        {upsell && (
          <div className="mt-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
            You&apos;re out of tokens (balance {upsell.balance}, this needs {upsell.needed}).{" "}
            <a href={upsell.url} className="font-semibold underline">Add tokens →</a>
          </div>
        )}
      </div>

      {/* Output */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        {!result ? (
          <div className="h-full min-h-[280px] flex items-center justify-center text-sm text-slate-400 dark:text-slate-600 text-center px-6">
            Your generated part appears here — orbit it live, download the STL, and get an instant quote.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">{result.name}</div>
              <span className={`text-[10px] font-mono uppercase tracking-widest px-1.5 py-0.5 rounded border ${result.preview ? "bg-slate-50 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700" : "bg-brand-50 dark:bg-brand-950/40 text-brand-700 dark:text-brand-300 border-brand-200 dark:border-brand-800"}`}>
                {result.preview ? "free preview" : `Claude${result.tokensCharged ? ` · ${result.tokensCharged} tok` : ""}`}
              </span>
            </div>
            <ThreeViewer file={file} height={300} />
            <div className="grid grid-cols-3 gap-2 text-center">
              <Stat label="Bounding box" value={`${result.metadata.bboxMm.x}×${result.metadata.bboxMm.y}×${result.metadata.bboxMm.z}`} unit="mm" />
              <Stat label="Volume" value={String(result.metadata.volumeCm3)} unit="cm³" />
              <Stat label="Triangles" value={result.metadata.triangleCount.toLocaleString()} unit="" />
            </div>
            {result.notes && <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{result.notes}</p>}
            <div className="flex flex-wrap gap-2">
              <button onClick={download} className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm font-medium hover:border-brand-500">Download STL</button>
              <button onClick={quoteIt} disabled={quoting} data-commerce="true" className="rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white px-3 py-2 text-sm font-medium">
                {quoting ? "Pricing…" : "Get an instant quote"}
              </button>
            </div>
            {quote && (
              <div data-commerce="true" className="rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 px-3 py-2 text-sm text-emerald-800 dark:text-emerald-300">
                <strong>{quote.total}</strong> in FDM / PLA, qty 1 · lead {quote.lead}. <a href="/quote" className="underline">Customize & order →</a>
              </div>
            )}
            <div>
              <div className="text-[10px] font-mono uppercase tracking-widest text-slate-500 mb-1.5">AR &amp; formats</div>
              <ModelExportButtons file={file} baseName={slug(result.name)} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="rounded-lg bg-slate-50 dark:bg-slate-800/50 p-2">
      <div className="text-[10px] font-mono uppercase tracking-widest text-slate-500">{label}</div>
      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">{value}<span className="text-xs font-normal text-slate-500 ml-0.5">{unit}</span></div>
    </div>
  );
}

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "part";
}
