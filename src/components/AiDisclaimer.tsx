// Operative AI-output notice (BUILD-SPEC §6.2 rider — print liability on output). This is a
// protective, user-facing product term — it states the customer's responsibility to validate before
// manufacturing, mirroring the "Fitness and liability" clause in /terms. It is NOT a review hedge;
// it shields the business and is required on every AI result surface.
import Link from "next/link";

export function AiDisclaimer({ className = "" }: { className?: string }) {
  return (
    <p className={`text-[11px] leading-snug text-slate-500 dark:text-slate-500 ${className}`}>
      AI-assisted result. Dimensions, materials, and analyses are a starting point — validate critical
      tolerances and fitness for your intended use before manufacturing. Governed by our{" "}
      <Link href="/terms" className="underline hover:text-slate-700 dark:hover:text-slate-300">Terms</Link>.
    </p>
  );
}
