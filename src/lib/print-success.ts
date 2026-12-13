// Print-success probability for a quote — a deterministic, explainable score (not a guess) built
// from the DFM findings and the part's geometry against the chosen process/material. Shown on every
// quote so the buyer knows the odds before they order.
import { getMaterialBySlug } from "@/data/materials";

export interface SuccessFactor { label: string; delta: number }
export interface PrintSuccess { score: number; band: "high" | "medium" | "low"; factors: SuccessFactor[] }

export function printSuccess(input: {
  volumeCm3: number;
  bboxMm: { x: number; y: number; z: number };
  processSlug: string;
  materialSlug: string;
  dfmIssues?: { level: string; text: string }[];
}): PrintSuccess {
  const factors: SuccessFactor[] = [];
  let score = 96;

  const dims = [input.bboxMm.x, input.bboxMm.y, input.bboxMm.z].filter((n) => n > 0);
  const maxD = dims.length ? Math.max(...dims) : 1;
  const minD = dims.length ? Math.min(...dims) : 1;

  const issues = input.dfmIssues ?? [];
  const errs = issues.filter((i) => i.level === "error").length;
  const warns = issues.filter((i) => i.level === "warn").length;
  if (errs) { const d = -errs * 18; score += d; factors.push({ label: `${errs} DFM error${errs > 1 ? "s" : ""}`, delta: d }); }
  if (warns) { const d = -warns * 7; score += d; factors.push({ label: `${warns} DFM warning${warns > 1 ? "s" : ""}`, delta: d }); }

  const ar = maxD / Math.max(0.1, minD);
  if (ar > 10) { score -= 12; factors.push({ label: `Tall/thin aspect ${ar.toFixed(0)}:1`, delta: -12 }); }
  else if (ar > 6) { score -= 6; factors.push({ label: `Aspect ratio ${ar.toFixed(0)}:1`, delta: -6 }); }

  if (maxD > 300) { score -= 8; factors.push({ label: `Large part (${maxD.toFixed(0)}mm)`, delta: -8 }); }

  const m = getMaterialBySlug(input.materialSlug);
  if (m && minD < m.minWallMm * 2) { score -= 10; factors.push({ label: `Thin overall section (${minD.toFixed(1)}mm)`, delta: -10 }); }

  if (input.processSlug === "cnc-machining") { score += 2; factors.push({ label: "Subtractive process — high repeatability", delta: 2 }); }

  score = Math.max(40, Math.min(99, Math.round(score)));
  const band: PrintSuccess["band"] = score >= 85 ? "high" : score >= 70 ? "medium" : "low";
  return { score, band, factors };
}
