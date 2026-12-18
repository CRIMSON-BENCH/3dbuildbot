// Instant Quote Optimizer + Cost-Down Advisor (deterministic, no AI, no spend).
//
// WHY: the instant-quote widget prices ONE (process × material) combination at a time, so a buyer
// has to hand-try 5 processes × 22 materials to find the cheapest/fastest way to make their part.
// No competitor (Xometry, Protolabs, Fictiv, Shapeways) does this — they make you re-quote per
// process. This sweeps the whole manufacturable space in-browser and surfaces the winners, plus
// concrete, priced levers to cut the bill. It weaponizes 3DBuildBot's core wedge (instant quoting +
// DFM + one-PO breadth). Pure functions over the same deterministic quote engine, so it runs
// client-side (files never leave the browser), server-side (public API) and over MCP alike.
import { PROCESSES } from "@/data/processes";
import { MATERIALS } from "@/data/materials";
import { quote } from "@/lib/quote-engine";
import { printSuccess } from "@/lib/print-success";

export type Expedite = "standard" | "economy" | "rush2" | "rush1" | "weekend";

export interface OptimizerInput {
  volumeCm3: number;
  bboxMm: { x: number; y: number; z: number };
  triangleCount?: number;
  quantity: number;
  finish?: string;
  expedite?: Expedite;
  /** Restrict to ITAR-eligible materials (defense / controlled work). */
  itarOnly?: boolean;
}

export interface OptimizerOption {
  processSlug: string;
  processName: string;
  processShort: string;
  materialSlug: string;
  materialName: string;
  materialShort: string;
  itarEligible: boolean;
  unitPriceCents: number;
  totalPriceCents: number;
  leadTimeDays: string;
  leadLowDays: number;
  leadHighDays: number;
  successScore: number;
  successBand: "high" | "medium" | "low";
  /** Composite 0–100 (higher is better): blends price, lead time and print-success. */
  valueScore: number;
  tags: string[];
}

export interface OptimizerResult {
  options: OptimizerOption[]; // all compatible, best value first
  cheapest: OptimizerOption | null;
  fastest: OptimizerOption | null;
  bestValue: OptimizerOption | null;
  count: number;
}

function parseLead(s: string): { low: number; high: number } {
  const range = s.match(/(\d+)\s*[–-]\s*(\d+)/);
  if (range) return { low: Number(range[1]), high: Number(range[2]) };
  const one = s.match(/(\d+)/);
  const n = one ? Number(one[1]) : 7;
  return { low: n, high: n };
}

/** Sweep every manufacturable (process × material) for this geometry and rank the results. */
export function optimizeQuote(input: OptimizerInput): OptimizerResult {
  const opts: OptimizerOption[] = [];
  for (const proc of PROCESSES) {
    for (const mat of MATERIALS) {
      if (!mat.processes.includes(proc.code)) continue;
      if (input.itarOnly && !mat.itarEligible) continue;
      const q = quote({
        volumeCm3: input.volumeCm3,
        bboxMm: input.bboxMm,
        triangleCount: input.triangleCount,
        processSlug: proc.slug,
        materialSlug: mat.slug,
        quantity: input.quantity,
        finish: input.finish,
        expedite: input.expedite,
      });
      if (!q.compatible) continue;
      const ss = printSuccess({ volumeCm3: input.volumeCm3, bboxMm: input.bboxMm, processSlug: proc.slug, materialSlug: mat.slug });
      const lead = parseLead(q.leadTimeDays);
      opts.push({
        processSlug: proc.slug,
        processName: proc.name,
        processShort: proc.short,
        materialSlug: mat.slug,
        materialName: mat.name,
        materialShort: mat.shortName,
        itarEligible: !!mat.itarEligible,
        unitPriceCents: q.unitPriceCents,
        totalPriceCents: q.totalPriceCents,
        leadTimeDays: q.leadTimeDays,
        leadLowDays: lead.low,
        leadHighDays: lead.high,
        successScore: ss.score,
        successBand: ss.band,
        valueScore: 0,
        tags: [],
      });
    }
  }
  if (!opts.length) return { options: [], cheapest: null, fastest: null, bestValue: null, count: 0 };

  // Composite value score: cheaper, faster and higher print-success all help.
  const prices = opts.map((o) => o.totalPriceCents);
  const leads = opts.map((o) => o.leadHighDays);
  const minP = Math.min(...prices), maxP = Math.max(...prices);
  const minL = Math.min(...leads), maxL = Math.max(...leads);
  const norm = (v: number, lo: number, hi: number) => (hi === lo ? 0 : (v - lo) / (hi - lo));
  for (const o of opts) {
    const pn = norm(o.totalPriceCents, minP, maxP); // 0 = cheapest
    const ln = norm(o.leadHighDays, minL, maxL); // 0 = fastest
    const sn = (100 - o.successScore) / 100; // 0 = highest success
    const cost = pn * 0.55 + ln * 0.3 + sn * 0.15; // lower is better
    o.valueScore = Math.round((1 - cost) * 100);
  }

  const cheapest = [...opts].sort((a, b) => a.totalPriceCents - b.totalPriceCents || a.leadHighDays - b.leadHighDays)[0];
  const fastest = [...opts].sort((a, b) => a.leadHighDays - b.leadHighDays || a.totalPriceCents - b.totalPriceCents)[0];
  const bestValue = [...opts].sort((a, b) => b.valueScore - a.valueScore)[0];
  cheapest.tags.push("Cheapest");
  fastest.tags.push("Fastest");
  bestValue.tags.push("Best value");

  const options = [...opts].sort((a, b) => b.valueScore - a.valueScore);
  return { options, cheapest, fastest, bestValue, count: opts.length };
}

export interface CostLever {
  id: string;
  label: string;
  detail: string;
  newUnitCents: number;
  newTotalCents: number;
  /** Order-level saving vs the current selection. For volume levers this is the saving at newQty. */
  savedCents: number;
  savedPct: number;
  /** The change(s) to apply when the buyer accepts the lever. */
  apply: Partial<{ quantity: number; expedite: Expedite; materialSlug: string; processSlug: string; finish: string }>;
}

export interface CostDownInput {
  volumeCm3: number;
  bboxMm: { x: number; y: number; z: number };
  triangleCount?: number;
  processSlug: string;
  materialSlug: string;
  finish?: string;
  expedite?: Expedite;
  quantity: number;
}

const VOLUME_TIERS = [5, 25, 100, 500];

/** Concrete, priced ways to cut the bill for a given selection — the deterministic "quote negotiator". */
export function costDownLevers(input: CostDownInput): CostLever[] {
  const base = {
    volumeCm3: input.volumeCm3,
    bboxMm: input.bboxMm,
    triangleCount: input.triangleCount,
    processSlug: input.processSlug,
    materialSlug: input.materialSlug,
    finish: input.finish ?? "standard",
    expedite: (input.expedite ?? "standard") as Expedite,
    quantity: input.quantity,
  };
  const current = quote(base);
  if (!current.compatible) return [];
  const curTotal = current.totalPriceCents;
  const levers: CostLever[] = [];

  const sameQtySaving = (newTotal: number) => ({
    savedCents: curTotal - newTotal,
    savedPct: curTotal > 0 ? Math.round(((curTotal - newTotal) / curTotal) * 100) : 0,
  });

  // 1) Economy lead time (10% off, 2× lead) — only if not already economy/rush.
  if (base.expedite === "standard") {
    const q = quote({ ...base, expedite: "economy" });
    if (q.compatible && q.totalPriceCents < curTotal) {
      levers.push({
        id: "economy",
        label: "Switch to the economy lead time",
        detail: `Same part, ~2× the lead time (${q.leadTimeDays}).`,
        newUnitCents: q.unitPriceCents,
        newTotalCents: q.totalPriceCents,
        ...sameQtySaving(q.totalPriceCents),
        apply: { expedite: "economy" },
      });
    }
  }

  // 2) Drop a premium finish back to standard.
  if (base.finish !== "standard") {
    const q = quote({ ...base, finish: "standard" });
    if (q.compatible && q.totalPriceCents < curTotal) {
      levers.push({
        id: "finish",
        label: "Use the standard finish",
        detail: "Skip the secondary finishing operation.",
        newUnitCents: q.unitPriceCents,
        newTotalCents: q.totalPriceCents,
        ...sameQtySaving(q.totalPriceCents),
        apply: { finish: "standard" },
      });
    }
  }

  // 3) Cheaper compatible material on the SAME process (that still prints well).
  {
    const proc = PROCESSES.find((p) => p.slug === base.processSlug);
    if (proc) {
      let best: { slug: string; name: string; total: number; unit: number } | null = null;
      for (const mat of MATERIALS) {
        if (mat.slug === base.materialSlug) continue;
        if (!mat.processes.includes(proc.code)) continue;
        const q = quote({ ...base, materialSlug: mat.slug });
        if (!q.compatible || q.totalPriceCents >= curTotal) continue;
        const ss = printSuccess({ volumeCm3: base.volumeCm3, bboxMm: base.bboxMm, processSlug: base.processSlug, materialSlug: mat.slug });
        if (ss.band === "low") continue; // don't trade cost for a part that won't build
        if (!best || q.totalPriceCents < best.total) best = { slug: mat.slug, name: mat.shortName, total: q.totalPriceCents, unit: q.unitPriceCents };
      }
      if (best) {
        const curMat = MATERIALS.find((m) => m.slug === base.materialSlug);
        levers.push({
          id: "material",
          label: `Switch material to ${best.name}`,
          detail: `${curMat?.shortName ?? "Current material"} → ${best.name} on the same process.`,
          newUnitCents: best.unit,
          newTotalCents: best.total,
          ...sameQtySaving(best.total),
          apply: { materialSlug: best.slug },
        });
      }
    }
  }

  // 4) Cheaper PROCESS entirely (the global cheapest option that still builds well).
  {
    const opt = optimizeQuote({ volumeCm3: base.volumeCm3, bboxMm: base.bboxMm, triangleCount: base.triangleCount, quantity: base.quantity, finish: base.finish, expedite: base.expedite });
    const cand = opt.cheapest;
    if (cand && cand.successBand !== "low" && (cand.processSlug !== base.processSlug) && cand.totalPriceCents < curTotal * 0.97) {
      levers.push({
        id: "process",
        label: `Make it on ${cand.processShort} in ${cand.materialShort}`,
        detail: `The cheapest process+material for this geometry (ships in ${cand.leadTimeDays}, ${cand.successScore}% print-success).`,
        newUnitCents: cand.unitPriceCents,
        newTotalCents: cand.totalPriceCents,
        ...sameQtySaving(cand.totalPriceCents),
        apply: { processSlug: cand.processSlug, materialSlug: cand.materialSlug },
      });
    }
  }

  // 5) Volume break — the best per-unit price at a higher quantity (framed per-unit, not per-order).
  {
    let best: { qty: number; unit: number; total: number } | null = null;
    for (const tier of VOLUME_TIERS) {
      if (tier <= base.quantity) continue;
      const q = quote({ ...base, quantity: tier });
      if (!q.compatible || q.unitPriceCents >= current.unitPriceCents) continue;
      if (!best || q.unitPriceCents < best.unit) best = { qty: tier, unit: q.unitPriceCents, total: q.totalPriceCents };
    }
    if (best) {
      const unitSaved = current.unitPriceCents - best.unit;
      levers.push({
        id: "volume",
        label: `Order ${best.qty} and the unit price drops`,
        detail: `Per-part price falls from the current tier at quantity ${best.qty}.`,
        newUnitCents: best.unit,
        newTotalCents: best.total,
        savedCents: unitSaved, // per-unit saving (quantity changes, so not an order-level delta)
        savedPct: current.unitPriceCents > 0 ? Math.round((unitSaved / current.unitPriceCents) * 100) : 0,
        apply: { quantity: best.qty },
      });
    }
  }

  return levers.sort((a, b) => b.savedPct - a.savedPct);
}
