// Responsive hero (BUILD-SPEC §6.2 "hero/demo video"). Server-safe. When a real clip is passed
// via `src` it plays as an autoplaying loop; otherwise it renders a finished, animated brand
// motif — a rotating isometric part over the CAD→quote→ship pipeline — not a placeholder.

export function HeroVideo({
  src,
  poster,
  caption = "3DBuildBot — from CAD to shipped part",
}: {
  src?: string;
  poster?: string;
  caption?: string;
}) {
  return (
    <figure className="relative w-full aspect-video rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-brand-950 shadow-lg">
      {src ? (
        <video
          className="h-full w-full object-cover"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster={poster}
          aria-label={caption}
        >
          <source src={src} />
        </video>
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
          <style>{`
            @keyframes hv-spin { to { transform: rotate(360deg); } }
            @keyframes hv-float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
            @keyframes hv-flow { 0%,100% { opacity: .4; } 50% { opacity: 1; } }
          `}</style>
          {/* subtle grid */}
          <svg className="absolute inset-0 w-full h-full opacity-[0.07]" aria-hidden="true">
            <defs>
              <pattern id="hv-grid" width="28" height="28" patternUnits="userSpaceOnUse">
                <path d="M 28 0 L 0 0 0 28" fill="none" stroke="currentColor" strokeWidth="0.5" className="text-white" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#hv-grid)" />
          </svg>

          {/* Rotating isometric part motif */}
          <div className="relative mb-5 h-28 w-28" aria-hidden="true">
            <div
              className="absolute inset-0 rounded-full"
              style={{ background: "conic-gradient(from 0deg, rgba(59,130,246,0), rgba(59,130,246,.55), rgba(59,130,246,0))", animation: "hv-spin 16s linear infinite", filter: "blur(2px)" }}
            />
            <div className="absolute inset-[7px] rounded-full bg-slate-950/70 ring-1 ring-white/10" />
            <svg viewBox="0 0 120 120" className="absolute inset-0" style={{ animation: "hv-float 5s ease-in-out infinite" }}>
              <polygon points="60,32 90,49 60,66 30,49" fill="#60a5fa" />
              <polygon points="30,49 60,66 60,100 30,83" fill="#1d4ed8" />
              <polygon points="90,49 60,66 60,100 90,83" fill="#2563eb" />
              <g stroke="#bfdbfe" strokeOpacity="0.7" strokeWidth="0.9" fill="none">
                <polygon points="60,32 90,49 60,66 30,49" />
                <line x1="60" y1="66" x2="60" y2="100" />
                <line x1="30" y1="49" x2="30" y2="83" />
                <line x1="90" y1="49" x2="90" y2="83" />
              </g>
            </svg>
          </div>

          <div className="relative">
            <div className="text-lg font-semibold text-white">{caption}</div>
            <div className="mt-1 text-sm text-slate-300">Upload a CAD file, get an instant quote, and we ship the finished US-made part.</div>
            <div className="mt-4 flex items-center justify-center gap-2 text-[10px] font-mono uppercase tracking-widest text-brand-200/90">
              {["Upload CAD", "Instant quote", "Shipped part"].map((s, i) => (
                <span key={s} className="flex items-center gap-2">
                  <span className="rounded-full bg-white/10 px-2.5 py-1 ring-1 ring-white/15" style={{ animation: "hv-flow 3s ease-in-out infinite", animationDelay: `${i * 0.6}s` }}>{s}</span>
                  {i < 2 && <span className="text-white/30" aria-hidden="true">→</span>}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </figure>
  );
}
