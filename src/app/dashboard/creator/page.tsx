import type { Metadata } from "next";
import { CreatorDashboard } from "@/components/CreatorDashboard";

export const metadata: Metadata = { title: "Creator — sell your designs" };

export default function CreatorPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">Sell your designs</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          List your 3D designs on the 3DBuildBot store and earn on every sale and every print-on-demand order — paid out automatically via Stripe.
        </p>
      </div>
      <CreatorDashboard />
    </div>
  );
}
