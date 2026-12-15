"use client";
// Native-polish wrapper for the Capacitor shells (Column 2), from
// @crimson-bench/core/mobile-ui (0.6.0). All three providers no-op on the web:
// the error boundary still catches, OfflineGuard uses navigator.onLine, and the
// splash gate hands off the native Capacitor splash (removing the launch
// white-flash) — on web there is no native splash to hide.
//
// Push registration + deep-link routing is Clerk-dependent, so it lives in a
// separate <PushBootstrap> that layout.tsx renders only when Clerk is
// configured (keeps the no-key build working).
import { useEffect } from "react";
import { MobileErrorBoundary, OfflineGuard, MobileSplashGate, setupMobileChrome } from "@crimson-bench/core/mobile-ui";

function BrandSplash() {
  return (
    <div className="flex min-h-[100dvh] w-full items-center justify-center bg-slate-950">
      <span className="inline-flex h-16 w-16 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 items-center justify-center text-white font-bold text-xl shadow-lg shadow-brand-500/30">
        3D
      </span>
    </div>
  );
}

export function MobileShell({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Light status-bar icons over the dark header. Don't pass `overlay` or
    // `safeAreaVars` — the shell already sets the StatusBar overlay
    // (capacitor.config) and declares --sat/--sab/--sal/--sar (globals.css);
    // this avoids fighting the existing shell / double-padding.
    void setupMobileChrome({ style: "dark", safeAreaVars: false });
  }, []);

  return (
    <MobileErrorBoundary>
      <OfflineGuard>
        <MobileSplashGate splash={<BrandSplash />}>{children}</MobileSplashGate>
      </OfflineGuard>
    </MobileErrorBoundary>
  );
}
