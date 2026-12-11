# 3DBuildBot — Store Assets (prep only — DO NOT submit)

App Store / Play / desktop-store listing assets. **Submission is an owner-driven step** — it needs
the owner's Apple Developer and Google Play Console credentials. These files are the prepped source
set; generate device-framed variants at submission.

## Provided here
| File | Size | Use |
|---|---|---|
| `icon-1024.png` | 1024×1024 | App Store icon, Play high-res icon source (generated from the app icon) |
| `screenshot-mobile-home.png` | 750×1624 | Phone screenshot — hero / value prop |
| `screenshot-mobile-store.png` | 750×1624 | Phone screenshot — §3.7 design store |

## Still needed at submission (owner, per store)
**Apple App Store**
- App icon 1024×1024, **no alpha / no transparency** (flatten `icon-1024.png` onto an opaque background).
- Screenshots per device class: 6.7″ 1290×2796, 6.5″ 1242×2688, iPad 12.9″ 2048×2732 (≥1 each).
- Name, subtitle, keywords, description, support URL, privacy details. Draft copy in `../APP-STORE-SUBMISSION.md`.

**Google Play**
- Icon 512×512 (resize `icon-1024.png`), feature graphic 1024×500, ≥2 phone screenshots (≥1080×1920), ≥1 tablet.
- Short + full description, content rating, data-safety form.

**Desktop (Mac App Store / Microsoft Store)**
- Built by `../desktop` (Tauri). Icons already in `../desktop/src-tauri/icons/`.
- MAS needs the owner's Apple Developer provisioning; Microsoft Store needs Partner Center.

## How these were produced
Captured from the live production app at `https://www.3dbuildbot.com` (phone viewport, 375 pt).
The 1024 icon is derived from `ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png`.
