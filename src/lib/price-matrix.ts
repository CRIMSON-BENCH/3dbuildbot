// Transparent published pricing (BUILD-SPEC — trust/credibility). Every number here is computed
// by the SAME deterministic quote engine that prices real uploads — not a marketing placeholder.
// Competitors hide per-part pricing behind a quote form; we publish it. Reference parts are fixed
// standard sizes so the matrix is apples-to-apples across materials and processes.
import { quote } from "./quote-engine";
import { PROCESSES } from "@/data/processes";
import { MATERIALS, getMaterialBySlug } from "@/data/materials";
import { getProcessBySlug } from "@/data/processes";

export interface ReferencePart { label: string; volumeCm3: number; bboxMm: { x: number; y: number; z: number } }

export const REFERENCE_PARTS: ReferencePart[] = [
  { label: "Small", volumeCm3: 8, bboxMm: { x: 40, y: 25, z: 12 } },
  { label: "Medium", volumeCm3: 40, bboxMm: { x: 90, y: 60, z: 25 } },
  { label: "Large", volumeCm3: 120, bboxMm: { x: 160, y: 110, z: 45 } },
];

export const REFERENCE_QTYS = [1, 10, 100];

export interface PriceRow { label: string; volumeCm3: number; bboxMm: ReferencePart["bboxMm"]; unitByQty: { qty: number; unitPriceCents: number }[]; leadTimeDays: string }

/** Per-reference-part price table for one process×material, from the live engine. Null if incompatible. */
export function referencePricing(processSlug: string, materialSlug: string): PriceRow[] | null {
  const p = getProcessBySlug(processSlug);
  const m = getMaterialBySlug(materialSlug);
  if (!p || !m || !m.processes.includes(p.code)) return null;
  return REFERENCE_PARTS.map((ref) => {
    const first = quote({ volumeCm3: ref.volumeCm3, bboxMm: ref.bboxMm, processSlug, materialSlug, quantity: 1 });
    return {
      label: ref.label,
      volumeCm3: ref.volumeCm3,
      bboxMm: ref.bboxMm,
      leadTimeDays: first.leadTimeDays,
      unitByQty: REFERENCE_QTYS.map((q) => {
        const r = quote({ volumeCm3: ref.volumeCm3, bboxMm: ref.bboxMm, processSlug, materialSlug, quantity: q });
        return { qty: q, unitPriceCents: r.compatible ? r.unitPriceCents : 0 };
      }),
    };
  });
}

export interface MatrixEntry { processSlug: string; processName: string; materialSlug: string; materialName: string; unitPriceCents: number }

/** The full compatible material×process matrix at qty 1 for one reference size (default: Medium). */
export function fullMatrix(ref: ReferencePart = REFERENCE_PARTS[1]): MatrixEntry[] {
  const out: MatrixEntry[] = [];
  for (const p of PROCESSES) {
    for (const m of MATERIALS) {
      if (!m.processes.includes(p.code)) continue;
      const r = quote({ volumeCm3: ref.volumeCm3, bboxMm: ref.bboxMm, processSlug: p.slug, materialSlug: m.slug, quantity: 1 });
      if (r.compatible) {
        out.push({
          processSlug: p.slug,
          processName: p.short ?? p.name,
          materialSlug: m.slug,
          materialName: m.shortName ?? m.name,
          unitPriceCents: r.unitPriceCents,
        });
      }
    }
  }
  return out;
}

export const formatUsd = (cents: number) => `$${(cents / 100).toFixed(2)}`;
