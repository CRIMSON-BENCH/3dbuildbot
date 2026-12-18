// Catalog printability — the Print-Guaranteed promise, computed up front for every design.
// One deterministic source of truth (no AI, no spend): run the same printSuccess() engine the quote
// widget uses on a catalog design's geometry, at the print-on-demand default process/material
// (FDM / PLA), so a shopper — or an AI agent — sees the real odds and the guarantee BEFORE they
// commit, not only after an upload. "Guaranteed" means exactly what /print-guaranteed promises:
// a score at or above GUARANTEE_MIN_SCORE (85) prints to spec or we reprint it free.
import { printSuccess } from "@/lib/print-success";
import { isGuaranteed, GUARANTEE_MIN_SCORE } from "@/lib/print-guarantee";

/** The default process/material a one-click "Print this now" order uses (print-on-demand baseline). */
export const POD_DEFAULT_PROCESS = "fdm";
export const POD_DEFAULT_MATERIAL = "pla";

export interface CatalogModel {
  volumeCm3: number;
  bboxMm: { x: number; y: number; z: number };
  triangleCount?: number;
}

export interface Printability {
  /** 0–100 deterministic print-success score at the POD default (FDM/PLA). */
  score: number;
  band: "high" | "medium" | "low";
  /** True when score ≥ GUARANTEE_MIN_SCORE — this design ships Print-Guaranteed. */
  guaranteed: boolean;
  /** Short public label, e.g. "96% Print-Success". */
  label: string;
}

export { GUARANTEE_MIN_SCORE };

/** Printability for a catalog design's geometry, or null when the design carries no model stats. */
export function catalogPrintability(model: CatalogModel | null | undefined): Printability | null {
  if (!model || !model.bboxMm || model.volumeCm3 <= 0) return null;
  const { score, band } = printSuccess({
    volumeCm3: model.volumeCm3,
    bboxMm: model.bboxMm,
    processSlug: POD_DEFAULT_PROCESS,
    materialSlug: POD_DEFAULT_MATERIAL,
  });
  return {
    score,
    band,
    guaranteed: isGuaranteed(score),
    label: `${score}% Print-Success`,
  };
}
