// Responsive hero/demo video slot (BUILD-SPEC §6.2 "hero/demo video"). Server-safe. Drops in a
// real clip when the Social Engine / Video Studio produces one; until then it renders a branded
// placeholder with a poster so the layout and OG are ready today.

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
          {/* subtle grid */}
          <svg className="absolute inset-0 w-full h-full opacity-[0.07]" aria-hidden="true">
            <defs>
              <pattern id="hv-grid" width="28" height="28" patternUnits="userSpaceOnUse">
                <path d="M 28 0 L 0 0 0 28" fill="none" stroke="currentColor" strokeWidth="0.5" className="text-white" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#hv-grid)" />
          </svg>
          <div className="relative">
            <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-brand-600/90 text-white shadow-lg shadow-brand-600/40 ring-1 ring-white/20">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
            </span>
            <div className="mt-4 text-lg font-semibold text-white">{caption}</div>
            <div className="mt-1 text-sm text-slate-300">Watch an upload become a US-made part in under a minute.</div>
            <div className="mt-3 inline-block text-[10px] font-mono uppercase tracking-widest text-brand-300/80">Demo reel · coming soon</div>
          </div>
        </div>
      )}
    </figure>
  );
}
