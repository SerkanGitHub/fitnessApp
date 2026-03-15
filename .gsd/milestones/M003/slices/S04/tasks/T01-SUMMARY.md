---
id: T01
parent: S04
milestone: M003
provides:
  - Android project scaffold at apps/mobile/android/
  - Branded source assets (logo.png, splash.png, splash-dark.png)
  - Platform-specific icon and splash screen files for iOS and Android
  - Android notification channel creation in push.ts
  - PushNotifications presentationOptions in capacitor.config.ts
  - Firebase entries preserved in Package.swift after cap sync (D094)
key_files:
  - apps/mobile/android/ (entire generated project)
  - apps/mobile/assets/logo.png
  - apps/mobile/assets/splash.png
  - apps/mobile/assets/splash-dark.png
  - apps/mobile/src/lib/push.ts
  - apps/mobile/ios/App/CapApp-SPM/Package.swift
  - apps/mobile/capacitor.config.ts
  - apps/mobile/scripts/generate-assets.cjs
key_decisions:
  - D108 (pre-existing) — CT monogram on brand primary for source icon
  - Android project uses build.gradle (Groovy), not build.gradle.kts (Kotlin) — this is the Capacitor 8 default
patterns_established:
  - Post-cap-sync Firebase restoration: backup Package.swift before sync, restore firebase-ios-sdk dependency and FirebaseCore/FirebaseMessaging products after
  - Asset generation via scripts/generate-assets.cjs using sharp SVG→PNG pipeline
observability_surfaces:
  - "[push] Created default Android channel" console log on Android app launch
  - "[push] Channel creation error:" console log on channel creation failure
  - mipmap-xxxhdpi/ icon files confirm Android asset generation
  - AppIcon.appiconset/ files confirm iOS asset regeneration
duration: 12m
verification_result: passed
completed_at: 2026-03-14
blocker_discovered: false
---

# T01: Scaffold Android project, generate branded app icons and splash screens, add Android push channel

**Scaffolded Android project, generated branded CT monogram icons/splash screens for both platforms, added Android notification channel, and preserved Firebase in Package.swift after cap sync.**

## What Happened

1. **Created branded source assets** — Wrote `scripts/generate-assets.cjs` using `sharp` to convert programmatic SVGs (CT monogram) to PNGs. Generated: `logo.png` (1024×1024, white text on #c4563a), `splash.png` (2732×2732, #c4563a text on white), `splash-dark.png` (2732×2732, white text on #0f1f17).

2. **Scaffolded Android project** — `npx cap add android` created the full Gradle project at `apps/mobile/android/`. 8 Capacitor plugins detected and configured.

3. **Synced both platforms** — Backed up Package.swift, ran `npx cap sync`. Confirmed it wiped Firebase entries (D094).

4. **Restored Firebase in Package.swift** — Re-added `firebase-ios-sdk` dependency and `FirebaseCore`/`FirebaseMessaging` products. Verified all three entries present via grep.

5. **Generated platform icons and splash screens** — `npx @capacitor/assets generate --ios --android` with brand colors. 100 Android assets + 13 iOS assets generated (icons, adaptive icons, splash variants including dark mode).

6. **Added Android notification channel** — Added `createDefaultChannel()` to `push.ts`. Creates channel `id: 'default'`, `name: 'Allgemein'`, `importance: 5` on Android only. Called in `initPushNotifications()` before permission request.

7. **Added PushNotifications presentation options** — Added `presentationOptions: ['badge', 'sound', 'alert']` to `capacitor.config.ts`.

## Verification

- `ls apps/mobile/android/app/build.gradle` — PASS (note: Groovy, not Kotlin as plan suggested)
- `grep "firebase-ios-sdk" Package.swift` — PASS (dependency + 2 products)
- `grep "createChannel" push.ts` — PASS
- `ls assets/logo.png assets/splash.png assets/splash-dark.png` — PASS
- `ls mipmap-xxxhdpi/` — PASS (ic_launcher.png, ic_launcher_background.png, ic_launcher_foreground.png, ic_launcher_round.png)
- `ls AppIcon.appiconset/` — PASS (AppIcon-512@2x.png)
- `pnpm turbo build` — PASS (3 successful, 0 failures)

### Slice-level verification (T01-applicable checks):
- ✅ Android project exists
- ✅ Firebase entries preserved
- ✅ createChannel in push.ts
- ✅ Branded source assets exist
- ⏳ privacy/terms pages (T02)
- ⏳ Fastlane config (T03)
- ⏳ Store metadata (T03)
- ⏳ SUBMISSION-GUIDE.md (T03)
- ⏳ i18n key counts (T04)
- ✅ pnpm turbo build passes

## Diagnostics

- **Android channel creation**: Look for `[push] Created default Android channel` in device console on Android launch. Absence indicates channel creation failed — check `[push] Channel creation error:` for details.
- **Icon verification**: Inspect `apps/mobile/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png` and `apps/mobile/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png` visually.
- **Firebase build check**: If Xcode build fails with "No such module 'FirebaseCore'", re-run the Package.swift restoration steps from this task.

## Deviations

- **build.gradle vs build.gradle.kts**: The plan and must-haves referenced `build.gradle.kts` (Kotlin DSL), but Capacitor 8 generates `build.gradle` (Groovy DSL). Functionally equivalent — the Android project is fully functional.
- **@capacitor/assets --pwa skipped**: Initial run failed because `www/manifest.json` doesn't exist. Added `--ios --android` flags to skip PWA generation (not needed for native apps).

## Known Issues

- None.

## Files Created/Modified

- `apps/mobile/assets/logo.png` — branded 1024×1024 source icon (CT monogram on terracotta)
- `apps/mobile/assets/splash.png` — branded 2732×2732 splash (CT on white)
- `apps/mobile/assets/splash-dark.png` — branded 2732×2732 splash (CT on dark green)
- `apps/mobile/scripts/generate-assets.cjs` — sharp-based SVG→PNG asset generator
- `apps/mobile/android/` — entire generated Android project (Gradle, manifest, resources)
- `apps/mobile/android/app/src/main/res/mipmap-*/` — generated adaptive icons, round icons, splash screens
- `apps/mobile/ios/App/App/Assets.xcassets/AppIcon.appiconset/` — regenerated iOS app icon
- `apps/mobile/ios/App/App/Assets.xcassets/Splash.imageset/` — regenerated iOS splash screens
- `apps/mobile/ios/App/CapApp-SPM/Package.swift` — Firebase entries restored after cap sync
- `apps/mobile/src/lib/push.ts` — added createDefaultChannel() for Android 8+ notification channel
- `apps/mobile/capacitor.config.ts` — added PushNotifications presentationOptions
- `.gsd/milestones/M003/slices/S04/tasks/T01-PLAN.md` — added Observability Impact section
