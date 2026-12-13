// Capacity-aware dynamic lead times + transparent surge/economy pricing, driven by the REAL queue
// depth per process (orders actually in production). A quiet floor earns an economy discount at the
// normal lead time; a busy floor extends the lead time and adds a small, clearly-labelled peak
// surcharge (shown as its own cost driver — never a hidden price change).
import { db } from "./db";

export type CapacityState = "economy" | "normal" | "surge";

export interface Capacity {
  queue: number;
  loadPct: number;
  state: CapacityState;
  leadMultiplier: number;
  priceMultiplier: number;
  label: string;
  detail: string;
}

const SOFT_CAP = 10; // soft concurrent-jobs capacity per process, for the load %

export function capacityFromQueue(queue: number): Capacity {
  const loadPct = Math.min(100, Math.round((queue / SOFT_CAP) * 100));
  if (queue <= 1) {
    return { queue, loadPct, state: "economy", leadMultiplier: 1.0, priceMultiplier: 0.94, label: "Low load · economy pricing", detail: "The floor is quiet — 6% off at the normal lead time." };
  }
  if (queue >= 6) {
    return { queue, loadPct, state: "surge", leadMultiplier: 1.35, priceMultiplier: 1.06, label: "Peak capacity · longer lead", detail: "High demand — longer lead time and a small peak surcharge. Pick a rush tier to protect your date." };
  }
  return { queue, loadPct, state: "normal", leadMultiplier: 1.0, priceMultiplier: 1.0, label: "Normal capacity", detail: "Standard lead time and pricing." };
}

let cache: { at: number; data: Record<string, number> } | null = null;

/** Live queue depth per process slug, from orders in production. Cached 30s to bound DB reads. */
export async function processQueueDepths(): Promise<Record<string, number>> {
  if (cache && Date.now() - cache.at < 30_000) return cache.data;
  const orders = await db.orders.listAll();
  const inProd = orders.filter((o) => ["queued", "in-production", "post-processing", "qc"].includes(o.status));
  const quotes = await Promise.all(inProd.map((o) => db.quotes.findById(o.quoteId)));
  const out: Record<string, number> = {};
  quotes.forEach((q) => { if (q) out[q.process] = (out[q.process] || 0) + 1; });
  cache = { at: Date.now(), data: out };
  return out;
}

export function scaleLead(s: string, mult: number): string {
  const n = (s.match(/\d+/g) || []).map(Number);
  if (n.length >= 2) return `${Math.max(1, Math.round(n[0] * mult))}–${Math.max(1, Math.round(n[1] * mult))} days`;
  if (n.length === 1) return `${Math.max(1, Math.round(n[0] * mult))} days`;
  return s;
}

interface Priced { unitPriceCents: number; totalPriceCents: number; leadTimeDays: string; costDrivers: { label: string; cents: number; pct: number }[] }

/** Apply capacity to a priced quote: scale lead time + a transparent surge/economy cost driver. */
export function applyCapacity(priced: Priced, cap: Capacity, quantity: number): Priced {
  const unit = Math.max(1, Math.round(priced.unitPriceCents * cap.priceMultiplier));
  const delta = unit - priced.unitPriceCents;
  const drivers = [...priced.costDrivers];
  if (cap.state !== "normal" && delta !== 0) {
    drivers.push({ label: cap.state === "surge" ? "Peak-capacity surge" : "Low-load economy", cents: delta, pct: 0 });
  }
  return {
    unitPriceCents: unit,
    totalPriceCents: unit * quantity,
    leadTimeDays: scaleLead(priced.leadTimeDays, cap.leadMultiplier),
    costDrivers: drivers,
  };
}
