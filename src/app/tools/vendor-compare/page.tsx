import type { Metadata } from "next";
import { Container, Section } from "@/components/Card";
import { VendorCompare } from "@/components/VendorCompare";

export const metadata: Metadata = {
  title: "Instant multi-vendor price arbitrage (US / ITAR-filtered) | 3DBuildBot",
  description:
    "Compare instant per-part prices across 3DBuildBot's whole fulfillment network — in-house US cells, domestic print-on-demand, precision and metal partners — filtered to US-made or ITAR-eligible routing. Best value and fastest, side by side, from the live quote engine.",
  keywords: "instant quote, price comparison, US manufacturing, ITAR, make vs buy, multi-vendor, 3D printing CNC",
};

export default function VendorComparePage() {
  return (
    <Section>
      <Container className="max-w-4xl">
        <div className="text-xs font-mono uppercase tracking-widest text-brand-600 dark:text-brand-400 mb-2">Tools</div>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">Instant multi-vendor price arbitrage</h1>
        <p className="mt-3 text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
          One part, every eligible route across 3DBuildBot's own US + partner network, priced instantly and ranked. Require US-made or ITAR-eligible routing and offshore routes drop out automatically — a controlled-data part never routes where it shouldn't.
        </p>
        <div className="mt-8">
          <VendorCompare />
        </div>
      </Container>
    </Section>
  );
}
