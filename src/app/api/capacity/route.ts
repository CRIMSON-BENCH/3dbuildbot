// Live capacity / lead-time widget backing endpoint.
// Computes current queue depth per process from real orders in production and returns projected lead time.
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { PROCESSES } from "@/data/processes";
import { capacityFromQueue, scaleLead } from "@/lib/capacity";

export async function GET() {
  const orders = await db.orders.listAll();
  const inProd = orders.filter((o) => ["queued", "in-production", "post-processing", "qc"].includes(o.status));
  const quotes = await Promise.all(inProd.map((o) => db.quotes.findById(o.quoteId)));
  const byProc: Record<string, { queue: number; averageLead: string; state: string; loadPct: number; projectedLead: string }> = {};
  for (const p of PROCESSES) {
    const q = inProd.filter((_, i) => quotes[i]?.process === p.slug);
    const cap = capacityFromQueue(q.length);
    byProc[p.slug] = { queue: q.length, averageLead: p.leadTimeDays, state: cap.state, loadPct: cap.loadPct, projectedLead: scaleLead(p.leadTimeDays, cap.leadMultiplier) };
  }
  return NextResponse.json({ ok: true, at: Date.now(), capacity: byProc });
}
