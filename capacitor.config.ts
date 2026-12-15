import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.threedbuildbot.app",
  appName: "3DBuildBot",
  webDir: "www",
  server: {
    // Load the live production site inside the WebView.
    // When testing a preview build, swap this to your Vercel preview URL.
    url: "https://3dbuildbot.com",
    cleartext: false,
    allowNavigation: [
      "3dbuildbot.com",
      "*.3dbuildbot.com",
      "3dbuildbot.vercel.app",
      "*.vercel.app",
      "*.stripe.com",
      "checkout.stripe.com",
      "*.google.com",
      "accounts.google.com",
      "*.apple.com",
      "*.microsoft.com",
      "cal.com",
      "*.cal.com",
    ],
  },
  // Overlay model: the WebView goes edge-to-edge and the web owns the safe-area
  // insets via env(safe-area-inset-*) (see globals.css + viewport-fit=cover in
  // layout.tsx). Consistent across all Crimson Bench shells. Needs the
  // @capacitor/status-bar plugin installed before `cap:sync`.
  plugins: {
    StatusBar: { overlaysWebView: true, style: "DARK", backgroundColor: "#00000000" },
    // Keep the native splash up until the web hands off (MobileSplashGate hides
    // it once the first frame has painted) — removes the launch white-flash.
    SplashScreen: { launchAutoHide: false, backgroundColor: "#020617" },
    // Show the system banner for notifications that arrive while the app is
    // foregrounded; `onReceived` also fires so the app can render its own toast.
    PushNotifications: { presentationOptions: ["badge", "sound", "alert"] },
  },
  ios: {
    // "never": the web content owns the insets, not the WebView — single source
    // of truth with the StatusBar overlay above.
    contentInset: "never",
    backgroundColor: "#020617", // slate-950 to match dark hero; fills the safe areas (not white)
    limitsNavigationsToAppBoundDomains: false,
    scheme: "3DBuildBot",
    // Distinct marker on the iOS WebView UA. The web app detects it and runs the
    // free-companion build (no pricing / quote-pay / purchase UI) per App Store
    // Review Guideline 3.1.1. Kept in sync with IOS_COMPANION_UA in src/lib/companion.ts.
    appendUserAgent: "3DBuildBotiOS",
  },
  android: {
    backgroundColor: "#020617", // slate-950, matches the iOS target + dark hero
    // Distinct marker on the Android WebView UA. Android keeps the FULL commerce
    // experience (quotes + ordering); this marker is for parity + future use.
    // Kept in sync with ANDROID_APP_UA in src/lib/companion.ts.
    appendUserAgent: "3DBuildBotAndroid",
  },
};

export default config;
