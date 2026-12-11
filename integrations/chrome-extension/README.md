# 3DBuildBot Chrome extension

A Manifest V3 browser extension that quotes parts and generates 3D models from text using the
3DBuildBot REST API (`/api/v1`).

## Load it (development)
1. Visit `chrome://extensions`, enable **Developer mode**.
2. **Load unpacked** → select this `integrations/chrome-extension` folder.
3. Open the popup, paste an API key from your [dashboard](https://www.3dbuildbot.com/dashboard/api-keys), and generate.

## Files
- `manifest.json` — MV3 manifest (popup action, `storage`, host access to `3dbuildbot.com`).
- `popup.html` / `popup.js` — the popup UI; calls `POST /api/v1/text-to-3d`.

## Publish
Add a 128px `icon128.png`, zip the folder, and submit to the Chrome Web Store. The same code works
unmodified in Edge (Chromium) and, with a WebExtension polyfill, in Firefox.
