// Public Print-Success / Print-Guaranteed badge. Presentational only (no hooks) so it renders in
// both server and client components. Shows the up-front, deterministic printability score and, at
// 85%+, the Print-Guaranteed mark — the wedge, staked in the open on every listing.
import Link from "next/link";
import type { Printability } from "@/lib/printability";

const BAND: Record<Printability["band"], { dot: string; text: string; ring: string }> = {
  high: {
    dot: "bg-emerald-500",
    text: "text-emerald-700 dark:text-emerald-300",
    ring: "border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40",
  },
  medium: {
    dot: "bg-amber-500",
    text: "text-amber-700 dark:text-amber-300",
    ring: "border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40",
  },
  low: {
    dot: "bg-slate-400",
    text: "text-slate-600 dark:text-slate-400",
    ring: "border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900",
  },
};

/**
 * `size="sm"` is the compact card pill; `size="md"` is the product-page hero badge.
 * `as="span"` renders a non-interactive badge (use inside an existing link, e.g. a store card).
 */
export function PrintabilityBadge({
  printability,
  size = "sm",
  as = "link",
  className = "",
}: {
  printability: Printability;
  size?: "sm" | "md";
  as?: "link" | "span";
  className?: string;
}) {
  const b = BAND[printability.band];
  const pad = size === "md" ? "px-3 py-1.5 text-sm" : "px-2 py-0.5 text-[11px]";
  const inner = (
    <>
      <span className={`inline-block rounded-full ${size === "md" ? "w-2 h-2" : "w-1.5 h-1.5"} ${b.dot}`} aria-hidden />
      <span className="font-semibold tabular-nums">{printability.label}</span>
      {printability.guaranteed && (
        <span className="inline-flex items-center gap-0.5 font-medium">
          <span aria-hidden>·</span>
          <svg width={size === "md" ? 13 : 11} height={size === "md" ? 13 : 11} viewBox="0 0 20 20" fill="currentColor" aria-hidden>
            <path d="M8.2 13.2 5 10l-1.3 1.3 4.5 4.5 8.1-8.1L15 6.4z" />
          </svg>
          Print-Guaranteed
        </span>
      )}
    </>
  );
  const classes = `inline-flex items-center gap-1.5 rounded-full border ${pad} ${b.ring} ${b.text} ${className}`;
  const label = printability.guaranteed
    ? `${printability.label}, Print-Guaranteed — prints to spec or we reprint it free`
    : `${printability.label} — see the Print-Guaranteed policy`;

  if (as === "span") {
    return <span className={classes} title={label}>{inner}</span>;
  }
  return (
    <Link href="/print-guaranteed" className={`${classes} hover:opacity-90 transition-opacity`} title={label} aria-label={label}>
      {inner}
    </Link>
  );
}
