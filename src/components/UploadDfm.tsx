"use client";
// Deep DFM + auto-repair on an UPLOADED part. Everything geometric runs in the browser —
// the file never uploads. We parse the mesh, run the real analyzer (overhang / open + non-manifold
// edges / degenerate / sampled thin-wall / trapped-volume), paint failing faces as a heatmap in the
// 3D viewer, let Claude narrate the findings (token-gated, free preview), and hand back a repaired STL.
import { useRef, useState } from "react";
import Link from "next/link";
import { ThreeViewer } from "./ThreeViewer";
import { AiDisclaimer } from "./AiDisclaimer";
import { analyzeUploadedMesh, repairMeshToStl, type MeshDfmResult } from "@/lib/mesh-dfm";

const PROCS = [
  { key: "fdm", name: "FDM", minWallMm: 1.0 },
  { key: "sla", name: "SLA", minWallMm: 0.5 },
  { key: "sls", name: "SLS", minWallMm: 0.7 },
  { key: "mjf", name: "MJF", minWallMm: 0.5 },
  { key: "cnc-machining", name: "CNC", minWallMm: 0.8 },
];

async function fileToPositions(file: File): Promise<Float32Array> {
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (ext === "stl") {
    const { STLLoader } = await import("three-stdlib");
    const geom = new STLLoader().parse(await file.arrayBuffer());
    const pos = (geom.index ? geom.toNonIndexed() : geom).attributes.position.array as Float32Array;
    return pos instanceof Float32Array ? pos : new Float32Array(pos);
  }
  if (ext === "obj") {
    const { OBJLoader } = await import("three-stdlib");
    const grp = new OBJLoader().parse(await file.text());
    let found: Float32Array | null = null;
    grp.traverse((n) => {
      const mesh = n as import("three").Mesh;
      if (!found && mesh.isMesh && mesh.geometry) {
        const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
        const a = g.attributes.position.array;
        found = a instanceof Float32Array ? a : new Float32Array(a);
      }
    });
    if (found) return found;
  }
  throw new Error("Upload an STL or OBJ for deep DFM (STEP coming — convert to STL meanwhile).");
}

export function UploadDfm() {
  const [file, setFile] = useState<File | null>(null);
  const [process, setProcess] = useState("fdm");
  const [positions, setPositions] = useState<Float32Array | null>(null);
  const [result, setResult] = useState<MeshDfmResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [narrative, setNarrative] = useState<string | null>(null);
  const [narrSource, setNarrSource] = useState<"preview" | "claude" | null>(null);
  const [narrBusy, setNarrBusy] = useState(false);
  const [upsell, setUpsell] = useState<string | null>(null);
  const [repairMsg, setRepairMsg] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const proc = PROCS.find((p) => p.key === process)!;

  async function analyze(f: File, procKey: string) {
    setBusy(true); setErr(null); setNarrative(null); setNarrSource(null); setUpsell(null); setRepairMsg(null);
    try {
      const pos = await fileToPositions(f);
      setPositions(pos);
      const minWallMm = PROCS.find((p) => p.key === procKey)!.minWallMm;
      const r = await analyzeUploadedMesh(pos, { minWallMm, overhangLimitDeg: 45 });
      setResult(r);
      narrate(f.name, procKey, r, true); // free preview narrative immediately
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not analyze that file.");
      setResult(null); setPositions(null);
    } finally {
      setBusy(false);
    }
  }

  async function narrate(filename: string, procKey: string, r: MeshDfmResult, preview: boolean) {
    setNarrBusy(true); setUpsell(null);
    try {
      const res = await fetch("/api/dfm-narrate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          filename, process: procKey, minWallMm: r.minWallMm, preview,
          m: {
            triangleCount: r.triangleCount, overhangCount: r.overhangCount, openEdges: r.openEdges,
            nonManifoldEdges: r.nonManifoldEdges, degenerateCount: r.degenerateCount,
            thinCount: r.thinCount, thinSampled: r.thinSampled, watertight: r.watertight,
            possibleTrappedVolume: r.possibleTrappedVolume,
          },
        }),
      });
      if (res.status === 402) {
        const d = await res.json().catch(() => ({}));
        setUpsell(d.upsellUrl ?? "/pricing");
        return; // keep the existing free narrative
      }
      const d = await res.json();
      if (d.ok) { setNarrative(d.narrative); setNarrSource(d.preview ? "preview" : "claude"); }
    } catch { /* leave prior narrative */ } finally { setNarrBusy(false); }
  }

  async function downloadRepaired() {
    if (!positions || !file) return;
    setRepairMsg("Repairing…");
    try {
      const { stl, removedDegenerate, trianglesBefore, trianglesAfter } = await repairMeshToStl(positions);
      const blob = new Blob([stl.buffer as ArrayBuffer], { type: "model/stl" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = file.name.replace(/\.(stl|obj)$/i, "") + "-repaired.stl";
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
      setRepairMsg(`Repaired STL downloaded — welded vertices, dropped ${removedDegenerate} degenerate face(s) (${trianglesBefore.toLocaleString()}→${trianglesAfter.toLocaleString()} tris), rebuilt normals.`);
    } catch (e) {
      setRepairMsg(e instanceof Error ? e.message : "Repair failed.");
    }
  }

  const coloredGeometry = positions && result ? { positions, colors: result.colors } : null;
  const clean = result && result.watertight && result.degenerateCount === 0 && result.openEdges === 0;

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-lg">
      <div className="grid lg:grid-cols-2 gap-0">
        {/* Left: controls + findings */}
        <div className="p-6 sm:p-8 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800">
          <div className="text-xs font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400 mb-2">Deep DFM + auto-repair</div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Upload a part — we analyze the real mesh</h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Overhangs, holes (open edges), non-manifold geometry, degenerate faces, thin walls, and trapped volume — flagged on the model. Runs entirely in your browser; nothing uploads.</p>

          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) { setFile(f); analyze(f, process); } }}
            className={`mt-4 block cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-colors ${file ? "border-brand-500 bg-brand-50/40 dark:bg-brand-950/20" : "border-slate-300 dark:border-slate-700 hover:border-brand-500"}`}
          >
            <input ref={inputRef} type="file" className="hidden" accept=".stl,.obj" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setFile(f); analyze(f, process); } }} />
            <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{file ? file.name : "Drop an STL or OBJ, or click to browse"}</div>
            <div className="text-[10px] text-slate-500 mt-1 font-mono">in-browser · zero upload</div>
          </label>

          <div className="mt-4">
            <div className="text-xs font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400 mb-2">Target process</div>
            <div className="grid grid-cols-5 gap-1">
              {PROCS.map((p) => (
                <button key={p.key} onClick={() => { setProcess(p.key); if (file) analyze(file, p.key); }} className={`p-2 rounded-lg text-xs font-medium ${process === p.key ? "bg-brand-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"}`}>{p.name}</button>
              ))}
            </div>
            <div className="mt-2 text-[11px] text-slate-500 font-mono">Min wall for {proc.name}: {proc.minWallMm}mm</div>
          </div>

          {busy && <div className="mt-4 text-xs text-slate-600 dark:text-slate-400">Analyzing mesh…</div>}
          {err && <div className="mt-4 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 px-3 py-2 text-xs text-red-700 dark:text-red-300">{err}</div>}

          {result && (
            <div className="mt-5 space-y-3">
              <div className={`rounded-lg border px-3 py-2 text-sm font-medium ${clean ? "border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200" : "border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200"}`}>
                {clean ? "Mesh integrity: PASS — watertight & sliceable" : `Mesh integrity: ${result.flaggedFaces.toLocaleString()} face(s) flagged`}
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                <Finding label="Triangles" value={result.triangleCount.toLocaleString()} ok />
                <Finding label="Overhang faces" value={result.overhangCount} ok={result.overhangCount === 0} />
                <Finding label="Open edges (holes)" value={result.openEdges} ok={result.openEdges === 0} />
                <Finding label="Non-manifold edges" value={result.nonManifoldEdges} ok={result.nonManifoldEdges === 0} />
                <Finding label="Degenerate faces" value={result.degenerateCount} ok={result.degenerateCount === 0} />
                <Finding label={`Thin (<${result.minWallMm}mm)`} value={result.thinSampled ? result.thinCount : "n/a"} ok={result.thinCount === 0} />
                <Finding label="Watertight" value={result.watertight ? "yes" : "no"} ok={result.watertight} />
                <Finding label="Trapped volume" value={result.possibleTrappedVolume ? "possible" : "no"} ok={!result.possibleTrappedVolume} />
              </div>

              <button onClick={downloadRepaired} className="w-full rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold px-4 py-2.5">↓ Download repaired STL</button>
              <p className="text-[10px] text-slate-500 leading-relaxed">Repair welds coincident vertices, drops degenerate faces, and rebuilds normals (fixes holes/non-manifold from duplicated vertices). Thin walls and overhangs need a design or orientation change — see the AI notes.</p>
              {repairMsg && <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-mono">{repairMsg}</div>}
            </div>
          )}
        </div>

        {/* Right: heatmap + narration */}
        <div className="p-6 sm:p-8 bg-slate-50 dark:bg-slate-950">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Failing-face heatmap</h3>
            {result && (
              <div className="flex gap-2 text-[9px] font-mono uppercase tracking-widest">
                <span className="text-red-500">● hole/non-manifold</span>
                <span className="text-amber-500">● overhang</span>
                <span className="text-fuchsia-500">● thin</span>
              </div>
            )}
          </div>
          <ThreeViewer file={coloredGeometry ? null : file} coloredGeometry={coloredGeometry} height={300} />

          <div className="mt-4 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3">
            <div className="flex items-center justify-between text-xs font-mono text-slate-500 mb-2">
              <span>AI VERDICT {narrSource === "claude" ? "· Claude" : narrSource === "preview" ? "· free preview" : ""}</span>
              {result && narrSource !== "claude" && (
                <button onClick={() => file && result && narrate(file.name, process, result, false)} disabled={narrBusy} className="text-brand-600 dark:text-brand-400 hover:underline disabled:opacity-60">Explain with Claude →</button>
              )}
            </div>
            {narrBusy && !narrative && <div className="text-xs text-slate-500">Analyzing…</div>}
            {narrative ? <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{narrative}</p> : !result && <p className="text-xs text-slate-500">Upload a part to see the verdict.</p>}
            {upsell && (
              <div className="mt-2 text-[11px] text-amber-700 dark:text-amber-300">Out of tokens for the Claude narration. <Link href={upsell} className="underline">Add tokens →</Link> (the free preview verdict above still applies.)</div>
            )}
            {narrative && <AiDisclaimer className="mt-2" />}
          </div>

          {result && clean && (
            <Link href="/quote" className="mt-4 inline-flex w-full items-center justify-center rounded-lg border border-brand-300 dark:border-brand-700 text-brand-700 dark:text-brand-300 text-sm font-medium px-4 py-2.5">Print this part — get an instant quote →</Link>
          )}
        </div>
      </div>
    </div>
  );
}

function Finding({ label, value, ok }: { label: string; value: string | number; ok: boolean }) {
  return (
    <div className="flex items-center justify-between rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1.5">
      <span className="text-slate-500">{label}</span>
      <span className={ok ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}>{value}</span>
    </div>
  );
}
