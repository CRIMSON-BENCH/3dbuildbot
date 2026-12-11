"use client";
// Export + AR controls for a generated/loaded model. GLB and USDZ download always; on iOS Safari
// an AR Quick Look link ("View in AR") appears. No external vendor — exporters are in three-stdlib.
import { useEffect, useState } from "react";
import { exportGlb, exportUsdz, supportsQuickLook } from "@/lib/model-export";

export function ModelExportButtons({ file, baseName = "model" }: { file: File | null; baseName?: string }) {
  const [busy, setBusy] = useState<null | "glb" | "usdz">(null);
  const [err, setErr] = useState<string | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [arUrl, setArUrl] = useState<string | null>(null);

  useEffect(() => { setIsIos(supportsQuickLook()); }, []);

  // On iOS, prepare a USDZ object URL so the AR Quick Look link is ready to tap.
  useEffect(() => {
    if (!file || !isIos) { setArUrl(null); return; }
    let url: string | null = null;
    let cancelled = false;
    exportUsdz(file).then((b) => { if (cancelled) return; url = URL.createObjectURL(b); setArUrl(url); }).catch(() => {});
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [file, isIos]);

  async function download(kind: "glb" | "usdz") {
    if (!file) return;
    setBusy(kind); setErr(null);
    try {
      const blob = kind === "glb" ? await exportGlb(file) : await exportUsdz(file);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `${baseName}.${kind}`; a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  if (!file) return null;
  const btn = "rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm font-medium hover:border-brand-500 disabled:opacity-60";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button onClick={() => download("glb")} disabled={!!busy} className={btn}>{busy === "glb" ? "Exporting…" : "Download GLB"}</button>
      <button onClick={() => download("usdz")} disabled={!!busy} className={btn}>{busy === "usdz" ? "Exporting…" : "Download USDZ"}</button>
      {isIos && arUrl && (
        <a rel="ar" href={arUrl} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white px-3 py-2 text-sm font-medium">
          <img alt="" width={1} height={1} style={{ display: "none" }} />
          View in AR
        </a>
      )}
      {err && <span className="text-xs text-red-600 dark:text-red-400">{err}</span>}
    </div>
  );
}
