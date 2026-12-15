# App icon + splash source assets

`@capacitor/assets` reads these and generates every native icon/splash set into
`ios/` and `android/`.

- **`icon.png`** — 1024×1024, the real 3DBuildBot app icon (from `store-assets/icon-1024.png`). Final.
- **`splash.png`** — ⚠️ **PLACEHOLDER** (a copy of the 1024 icon). Replace with a proper
  **2732×2732** splash on the `#020617` (slate-950) background to match the app. The ImageMagick
  tool wasn't available in the build environment to compose one.

## Generate the native assets (on a dev machine)

```bash
npm i -D @capacitor/assets
npx @capacitor/assets generate --iconBackgroundColor '#020617' --iconBackgroundColorDark '#020617' \
  --splashBackgroundColor '#020617' --splashBackgroundColorDark '#020617'
npx cap sync
```

The native splash is configured with `launchAutoHide: false` (see `capacitor.config.ts`) so the web
`<MobileSplashGate>` hands it off without a white flash.
