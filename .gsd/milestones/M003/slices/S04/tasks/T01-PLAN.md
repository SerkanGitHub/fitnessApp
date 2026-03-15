---
estimated_steps: 8
estimated_files: 8
---

# T01: Scaffold Android project, generate branded app icons and splash screens, add Android push channel

**Slice:** S04 — App Store Submission & Launch Polish
**Milestone:** M003

## Description

Create the Android project via `npx cap add android`, generate branded app icons and splash screens from source assets using `@capacitor/assets`, restore Firebase entries in Package.swift that cap sync overwrites (D094), and add Android notification channel creation to push.ts for Android 8+ push notification support.

## Steps

1. **Create branded source assets** in `apps/mobile/assets/`:
   - `logo.png` — 1024x1024 with "CT" monogram on brand primary background (oklch(0.6149 0.2522 29.116) ≈ #c4563a warm terracotta). Use a programmatic SVG→PNG approach or a simple canvas-based generator. The logo should be clean, bold "CT" letters centered on the brand color.
   - `splash.png` — 2732x2732 with "CT" monogram centered on light background (#ffffff). Small, centered mark.
   - `splash-dark.png` — 2732x2732 with "CT" monogram centered on dark background (oklch(0.145 0.03 150) ≈ #0f1f17). Small, centered mark.

2. **Scaffold Android project**: `cd apps/mobile && npx cap add android`. This creates `apps/mobile/android/` with full Gradle project structure.

3. **Sync both platforms**: `cd apps/mobile && npx cap sync`. This copies the web build and updates native configs. **WARNING: This overwrites Package.swift (D094).**

4. **Restore Firebase entries in Package.swift**: After sync, re-add the firebase-ios-sdk dependency and FirebaseCore/FirebaseMessaging products to Package.swift. Compare against the pre-sync backup to ensure all entries are restored.

5. **Generate app icons and splash screens**: Run `cd apps/mobile && npx @capacitor/assets generate --iconBackgroundColor '#c4563a' --iconBackgroundColorDark '#1a0e0a' --splashBackgroundColor '#ffffff' --splashBackgroundColorDark '#0f1f17'`. This generates all platform-specific icon sizes and splash variants from the source files.

6. **Add Android notification channel in push.ts**: Add a `createDefaultChannel()` function that calls `PushNotifications.createChannel({ id: 'default', name: 'Allgemein', importance: 5, description: 'Terminbenachrichtigungen' })` for Android. Call it during `initPushNotifications()` after platform check. Only runs on Android (Capacitor platform check).

7. **Add PushNotifications server config** in `capacitor.config.ts`: Add `PushNotifications: { presentationOptions: ['badge', 'sound', 'alert'] }` if not already present.

8. **Verify**: Confirm Android project files exist, Package.swift has Firebase, icon files generated in both iOS and Android asset directories, push.ts has createChannel.

## Must-Haves

- [ ] `apps/mobile/android/` directory exists with `app/build.gradle.kts`
- [ ] `apps/mobile/assets/logo.png` and `apps/mobile/assets/splash.png` exist as branded source files
- [ ] Firebase SDK entries present in Package.swift after cap sync (D094 handled)
- [ ] Android icon files generated in `apps/mobile/android/app/src/main/res/`
- [ ] iOS icon files regenerated in `apps/mobile/ios/App/App/Assets.xcassets/AppIcon.appiconset/`
- [ ] `PushNotifications.createChannel()` call added to push.ts for Android default channel
- [ ] `pnpm turbo build` still passes

## Verification

- `ls apps/mobile/android/app/build.gradle.kts` — Android project exists
- `grep "firebase-ios-sdk" apps/mobile/ios/App/CapApp-SPM/Package.swift` — Firebase preserved
- `grep "createChannel" apps/mobile/src/lib/push.ts` — Android channel present
- `ls apps/mobile/assets/logo.png apps/mobile/assets/splash.png` — source assets exist
- `ls apps/mobile/android/app/src/main/res/mipmap-xxxhdpi/` — Android icons generated
- `pnpm turbo build` — no regressions

## Observability Impact

- **New signals:** `[push] Created default Android channel` console log on Android app launch confirms channel creation. Capacitor `createChannel` promise rejection surfaces as `[push] Channel creation error:` in console.
- **Inspection surfaces:** `apps/mobile/android/app/build.gradle.kts` existence confirms scaffold. `apps/mobile/android/app/src/main/res/mipmap-xxxhdpi/` contains generated icon PNGs. `apps/mobile/ios/App/App/Assets.xcassets/AppIcon.appiconset/` contains regenerated iOS icons.
- **Failure visibility:** Missing Firebase in Package.swift → Xcode build fails with "No such module 'FirebaseCore'". Missing Android channel → push notifications silently dropped on Android 8+. Missing icons → stores reject submission.
- **Redaction constraints:** None — no secrets in generated assets or config.

## Inputs

- `apps/mobile/capacitor.config.ts` — existing Capacitor config (appId: com.cuttime.app, appName: CUTTIME)
- `apps/mobile/ios/App/CapApp-SPM/Package.swift` — current state with Firebase entries that must be preserved
- `apps/mobile/src/lib/push.ts` — existing push module to extend with Android channel
- `packages/ui/src/globals.css` — brand colors: primary oklch(0.6149 0.2522 29.116), secondary oklch(0.3845 0.0562 149.3267)
- `apps/mobile/package.json` — has @capacitor/android and @capacitor/assets as devDeps

## Expected Output

- `apps/mobile/android/` — complete Android project (generated)
- `apps/mobile/assets/logo.png` — branded 1024x1024 source icon
- `apps/mobile/assets/splash.png` — branded 2732x2732 splash (light)
- `apps/mobile/assets/splash-dark.png` — branded 2732x2732 splash (dark)
- `apps/mobile/src/lib/push.ts` — extended with Android notification channel creation
- `apps/mobile/ios/App/CapApp-SPM/Package.swift` — Firebase entries intact after sync
- `apps/mobile/capacitor.config.ts` — potentially updated with push presentation options
- iOS and Android app icon + splash files regenerated from branded sources
