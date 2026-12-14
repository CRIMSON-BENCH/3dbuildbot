# Capacitor — iOS + Android apps

3DBuildBot ships to the App Store and Google Play as native apps via Capacitor. The native shell is
a thin WebView that loads the live production site (`server.url` in `capacitor.config.ts`), so the
web app and the native apps stay in sync automatically — ship the web, and both stores get it.

- **appId:** `com.threedbuildbot.app` · **appName:** 3DBuildBot
- **iOS target:** `ios/` (committed) · **Android target:** `android/` (committed)
- Native **build artifacts** (`android/build`, `android/app/build`, `android/local.properties`,
  Pods, DerivedData) are gitignored; the project sources are committed.

## Prerequisites
- **iOS:** macOS + Xcode + CocoaPods (`sudo gem install cocoapods`).
- **Android:** Android Studio + the Android SDK (set `sdk.dir` in `android/local.properties`, which
  Android Studio writes for you).
- `npm install` (needs a `GITHUB_TOKEN` with `read:packages` for `@crimson-bench/core`).

## Workflow
```bash
npm install
npm run cap:sync          # copy web assets + config into ios/ and android/
npm run cap:open:ios      # opens Xcode → set a Signing Team → Run / Product ▸ Archive
npm run cap:open:android  # opens Android Studio → Run / Build ▸ Generate Signed Bundle (.aab)
```

## Notes
- Because the shell loads the live site, there is no static web export step — update the config's
  `server.url` to a Vercel preview URL to test an unreleased build inside the app.
- `allowNavigation` in `capacitor.config.ts` whitelists Stripe, Clerk (Google/Apple/Microsoft
  sign-in), and the app's own domains so auth + checkout work inside the WebView.
- The shell loads the live domain `https://3dbuildbot.com`.
- Store submission details (icons, screenshots, privacy strings) live in `APP-STORE-SUBMISSION.md`.

## Free-companion (iOS) + UA markers
Each shell appends a distinct token to its WebView user-agent (`ios.appendUserAgent` /
`android.appendUserAgent` in `capacitor.config.ts`):

- **iOS → `3DBuildBotiOS`.** The web app detects this marker and runs a **free-companion** build:
  all pricing, instant-quote/quote-pay, checkout, and purchase UI is removed, per **App Store
  Review Guideline 3.1.1**. On iOS the app is a viewer — browse processes, materials, guides, and
  the free design tools. Detection + the blocked route list live in `src/lib/companion.ts`; the
  gate is enforced in `src/middleware.ts` (commerce pages → `/companion`, commerce APIs → 403) and
  in CSS (`.ios-companion [data-commerce]` hidden; `.companion-only` shown) set pre-paint in
  `src/app/layout.tsx`.
- **Android → `3DBuildBotAndroid`.** Android keeps the **full commerce** experience (quotes +
  ordering). The marker is set for parity and future use; nothing gates on it today.
- **Web** carries neither marker and is completely unchanged.

## Build-verification status
The **web app** the shell wraps is verified (`next build` exits 0). The **native binaries** must be
compiled on a dev machine with the toolchains above — Xcode for the `.ipa`, Android Studio/Gradle for
the `.aab` — and signed with the owner's certificates; that step can't run in the headless build
environment. Both native projects are scaffolded, synced, and ready to open and build.
