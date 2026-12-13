// Multi-vendor instant price arbitrage across 3DBuildBot's OWN fulfillment network (not scraped
// competitor quotes). Each route is an internal option — our US cells, a domestic print-on-demand
// network, precision/metal partners, and an overseas economy network — with real US-made / ITAR
// eligibility and process coverage. We take the deterministic engine price as the baseline and apply
// each route's multiplier + setup + lead factor, then rank. US-only / ITAR-required filters drop any
// route that can't carry the work, so a controlled-data part never routes offshore.
import { quote } from "./quote-engine";

export interface VendorRoute {
  id: string;
  name: string;
  kind: "in-house" | "pod-partner" | "precision-partner" | "metal-partner" | "overseas";
  usMade: boolean;
  itarEligible: boolean;
  processes: string[];
  priceMult: number;
  setupAddCents: number;
  leadMult: number;
  note: string;
}

export const VENDOR_ROUTES: VendorRoute[] = [
  { id: "inhouse", name: "3DBuildBot in-house cells", kind: "in-house", usMade: true, itarEligible: true, processes: ["fdm", "sla", "sls", "mjf", "cnc-machining"], priceMult: 1.0, setupAddCents: 0, leadMult: 1.0, note: "Our own US production — default route, ITAR-eligible." },
  { id: "pod-us", name: "US print-on-demand network", kind: "pod-partner", usMade: true, itarEligible: false, processes: ["fdm", "sls", "mjf"], priceMult: 0.9, setupAddCents: 0, leadMult: 0.9, note: "Fast, high-throughput FDM/SLS/MJF. Not cleared for controlled data." },
  { id: "precision-us", name: "US precision partner", kind: "precision-partner", usMade: true, itarEligible: true, processes: ["cnc-machining", "sla"], priceMult: 1.25, setupAddCents: 4000, leadMult: 1.2, note: "Tight-tolerance CNC + optical SLA. ITAR-eligible." },
  { id: "metal-us", name: "US metal partner", kind: "metal-partner", usMade: true, itarEligible: true, processes: ["cnc-machining"], priceMult: 1.4, setupAddCents: 6000, leadMult: 1.3, note: "Metals + superalloys. ITAR-eligible." },
  { id: "overseas", name: "Overseas economy network", kind: "overseas", usMade: false, itarEligible: false, processes: ["fdm", "sls", "cnc-machining"], priceMult: 0.7, setupAddCents: 0, leadMult: 1.9, note: "Lowest cost, longest lead. Excluded when US-made or ITAR is required." },
];

export interface ArbitrageInput {
  volumeCm3: number;
  bboxMm: { x: number; y: number; z: number };
  processSlug: string;
  materialSlug: string;
  quantity: number;
  itarRequired?: boolean;
  usOnly?: boolean;
}

export interface VendorOption {
  routeId: string;
  name: string;
  kind: VendorRoute["kind"];
  usMade: boolean;
  itarEligible: boolean;
  unitPriceCents: number;
  totalPriceCents: number;
  leadTimeDays: string;
  note: string;
  savingsPct: number; // vs the in-house baseline
}

export interface ArbitrageResult {
  base: { unitPriceCents: number; leadTimeDays: string; compatible: boolean; reason?: string };
  options: VendorOption[];
  bestValueId?: string;
  fastestId?: string;
}

function parseRange(s: string): [number, number] {
  const nums = (s.match(/\d+/g) || []).map(Number);
  if (nums.length >= 2) return [nums[0], nums[1]];
  if (nums.length === 1) return [nums[0], nums[0]];
  return [7, 10];
}
function scaleLead(s: string, mult: number): string {
  const [a, b] = parseRange(s);
  return `${Math.max(1, Math.round(a * mult))}–${Math.max(1, Math.round(b * mult))} days`;
}
function leadMid(s: string): number {
  const [a, b] = parseRange(s);
  return (a + b) / 2;
}

export function vendorArbitrage(input: ArbitrageInput): ArbitrageResult {
  const base = quote({ volumeCm3: input.volumeCm3, bboxMm: input.bboxMm, processSlug: input.processSlug, materialSlug: input.materialSlug, quantity: input.quantity });
  if (!base.compatible) {
    return { base: { unitPriceCents: 0, leadTimeDays: "—", compatible: false, reason: base.reason }, options: [] };
  }
  const baseUnit = base.unitPriceCents;

  const options: VendorOption[] = VENDOR_ROUTES
    .filter((r) => r.processes.includes(input.processSlug))
    .filter((r) => (input.usOnly ? r.usMade : true))
    .filter((r) => (input.itarRequired ? r.itarEligible : true))
    .map((r) => {
      const unit = Math.max(1, Math.round(baseUnit * r.priceMult + r.setupAddCents / input.quantity));
      return {
        routeId: r.id,
        name: r.name,
        kind: r.kind,
        usMade: r.usMade,
        itarEligible: r.itarEligible,
        unitPriceCents: unit,
        totalPriceCents: unit * input.quantity,
        leadTimeDays: scaleLead(base.leadTimeDays, r.leadMult),
        note: r.note,
        savingsPct: Math.round((1 - unit / baseUnit) * 100),
      };
    })
    .sort((a, b) => a.unitPriceCents - b.unitPriceCents);

  const bestValueId = options[0]?.routeId;
  const fastestId = [...options].sort((a, b) => leadMid(a.leadTimeDays) - leadMid(b.leadTimeDays))[0]?.routeId;

  return {
    base: { unitPriceCents: baseUnit, leadTimeDays: base.leadTimeDays, compatible: true },
    options,
    bestValueId,
    fastestId,
  };
}
