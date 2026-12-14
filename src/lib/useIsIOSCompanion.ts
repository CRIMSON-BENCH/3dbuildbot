"use client";
import { useSyncExternalStore } from "react";

// True inside the Capacitor iOS app (the WebView UA carries the 3DBuildBotiOS
// marker; layout.tsx adds the `.ios-companion` class to <html> pre-paint).
// Used to swap digital-download purchases to Apple IAP on iOS, per App Store
// Guideline 3.1.1. Server + first client render return false, then it syncs to
// the real value after hydration without a mismatch.
const subscribe = () => () => {};

export function useIsIOSCompanion(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => typeof document !== "undefined" && document.documentElement.classList.contains("ios-companion"),
    () => false,
  );
}
