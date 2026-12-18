"use client";
// One-click "Print this now" — pipes a catalog product's model straight into the deterministic
// quote engine (instant FDM price), then links through to the product page to complete the
// print-on-demand order. No upload needed: the model geometry stats come from the catalog.
import { useState } from "react";
import Link from "next/link";
import { useHaptics } from "@crimson-bench/core/mobile-ui";
import { MATERIALS } from "@/data/materials";

const FDM_MAT = (MATERIALS.find((m) => (m.processes as readonly string[]).includes("FDM"))?.slug) ?? MATERIALS[0]?.slug ?? "pla";

export interface PrintModel { volumeCm3: number; bboxMm: { x: number; y: number; z: number } }

export function PrintThisNow({ slug, model }: { slug: string; model?: PrintModel | null }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "err">("idle");
  const [price, setPrice] = useState<number | null>(null);
  const [lead, setLead] = useState("");
  const haptics = useHaptics(); // native feedback on the quote result (no-op on web)

  const cls = "inline-flex items-center justify-center rounded-lg bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-xs font-semibold px-3 py-1.5";

  async function quote(e: React.MouseEvent) {
    e.preventDefault();
    if (!model) return;
    setState("busy");
    haptics.light();
    try {
      const r = await fetch("/api/quote", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ partName: slug, volumeCm3: model.volumeCm3, bboxMm: model.bboxMm, processSlug: "fdm", materialSlug: FDM_MAT, quantity: 1 }),
      });
      const d = await r.json();
      if (d.ok && d.quote?.compatible) { setPrice(d.quote.totalPriceCents / 100); setLead(d.quote.leadTimeDays); setState("done"); haptics.success(); }
      else { setState("err"); haptics.warning(); }
    } catch { setState("err"); haptics.warning(); }
  }

  if (!model) {
    return <Link href={`/store/${slug}`} className={cls}>Print &amp; ship →</Link>;
  }
  if (state === "done" && price != null) {
    return <Link href={`/store/${slug}`} className={cls}>Print 1 from ${price.toFixed(2)} · {lead} →</Link>;
  }
  if (state === "err") {
    return <Link href={`/store/${slug}`} className={cls}>See print options →</Link>;
  }
  return (
    <button onClick={quote} disabled={state === "busy"} className={cls}>{state === "busy" ? "Pricing…" : "Print this now"}</button>
  );
}
