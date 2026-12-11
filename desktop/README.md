# 3DBuildBot Desktop (Tauri v2)

Native desktop apps (macOS `.dmg`/`.app`, Windows `.exe` NSIS, Linux AppImage/`.deb`) that
wrap the live **3dbuildbot.com** web app in a lightweight Tauri v2 shell — system tray,
deep-link OAuth callbacks (`threedbuildbot://…`), and silent auto-update.

This mirrors the **Scoville Splice desktop** setup (the canonical Crimson Bench desktop infra):
one Next.js app, loaded remotely by a thin Rust/WebView shell, so every platform ships the same
UI as the web + Capacitor (iOS/Android) targets.

## Build

Prerequisites: Node 20+, Rust (stable), and the platform's Tauri system deps
(<https://tauri.app/start/prerequisites/>).

```bash
cd desktop
npm install
npm run dev          # run the shell against the live site
npm run build        # build native bundles for the current OS
./build-dmg.sh       # macOS: signed+notarized .dmg when APPLE_* env is set, else unsigned
```

CI builds (manual `workflow_dispatch`) live in `.github/workflows/desktop-build-*.yml` and
publish artifacts to a GitHub release.

## Configuration

- **Live URL / title / deep-link scheme:** `src-tauri/src/lib.rs` (`APP_URL`, `APP_TITLE`) and
  `src-tauri/tauri.conf.json` (`build.devUrl`, `plugins.deepLink.schemes`).
- **Icons:** `src-tauri/icons/` (generated from the shared 1024 app icon).
- **macOS signing:** `tauri.conf.json → bundle.macOS.signingIdentity` + `entitlements.plist`.
  Owner provides `APPLE_SIGNING_IDENTITY`, `APPLE_ID`, `APPLE_PASSWORD`, `APPLE_TEAM_ID`.
- **Auto-update:** set `plugins.updater.pubkey` and serve the manifest at the configured endpoint
  once release signing keys exist.

Store submission (Mac App Store / Microsoft Store) is an owner-driven step — it needs the owner's
Apple Developer / Microsoft Partner credentials.
