import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "3DBuildBot app",
  description: "Explore processes, materials, DFM guides, and free engineering tools in the 3DBuildBot app.",
  robots: { index: false, follow: false },
};

const explore = [
  { label: "Manufacturing processes", href: "/processes/fdm", desc: "FDM · SLS · SLA · MJF · 5-axis CNC" },
  { label: "Materials library", href: "/materials", desc: "20 materials with real datasheets" },
  { label: "DFM & design guides", href: "/guides", desc: "Engineer-grade manufacturing guides" },
  { label: "3D CAD inspector", href: "/tools/viewer", desc: "Render · measure · section · overhang overlay" },
  { label: "Tolerance calculator", href: "/tools/tolerance-calculator", desc: "GD&T Monte-Carlo stack-up" },
  { label: "Standard parts library", href: "/parts", desc: "Free CAD for fasteners, bearings, motors" },
];

export default function CompanionPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
      <span className="inline-flex h-10 w-10 rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 items-center justify-center text-white font-bold shadow-md shadow-brand-500/30">3D</span>
      <h1 className="mt-6 text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
        Welcome to the 3DBuildBot app
      </h1>
      <p className="mt-4 text-slate-600 dark:text-slate-400 leading-relaxed">
        The app is your engineering companion — browse manufacturing processes and materials, read the
        DFM guides, and run the free design tools. Instant quoting and ordering aren&rsquo;t part of the
        app experience.
      </p>

      <div className="mt-10 grid sm:grid-cols-2 gap-3">
        {explore.map((it) => (
          <Link
            key={it.href}
            href={it.href}
            className="flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-brand-500 dark:hover:border-brand-500 transition-colors group"
          >
            <span className="text-sm font-medium text-slate-900 dark:text-slate-100 group-hover:text-brand-600 dark:group-hover:text-brand-400">
              {it.label}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">{it.desc}</span>
          </Link>
        ))}
      </div>

      <div className="mt-10">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium"
        >
          Back to home
        </Link>
      </div>
    </div>
  );
}
