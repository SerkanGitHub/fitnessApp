# S04: App Store Submission & Launch Polish — UAT

**Milestone:** M003
**Written:** 2026-03-14

## UAT Type

- UAT mode: artifact-driven
- Why this mode is sufficient: S04 produces static configuration files, legal pages, store metadata, and build infrastructure. No new runtime behavior — all deliverables are verifiable by inspecting files, opening web routes, and running builds. Actual store submission requires human execution.

## Preconditions

- macOS with Node.js 20+, pnpm installed
- Repository cloned with all dependencies installed (`pnpm install`)
- For legal page visual check: dev server running (`pnpm --filter web dev`)
- For Android project verification: Android Studio installed (optional, for deeper inspection)
- For Fastlane verification: Ruby 3.2.10 with bundler (optional, for `bundle exec fastlane` dry run)

## Smoke Test

Run `pnpm turbo build` from the repo root. All 3 packages (@repo/db, web, mobile) must build successfully with 0 failures. This confirms S04 additions don't break anything.

## Test Cases

### 1. Android project exists and is structurally valid

1. Run `ls apps/mobile/android/app/build.gradle`
2. Run `ls apps/mobile/android/app/src/main/AndroidManifest.xml`
3. Run `ls apps/mobile/android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png`
4. **Expected:** All three files exist. `build.gradle` is Groovy syntax (not `.kts`). The mipmap directory contains the branded CT monogram icon (not the default Capacitor icon).

### 2. Firebase entries preserved in Package.swift

1. Run `grep -c "firebase-ios-sdk" apps/mobile/ios/App/CapApp-SPM/Package.swift`
2. Run `grep "FirebaseCore" apps/mobile/ios/App/CapApp-SPM/Package.swift`
3. Run `grep "FirebaseMessaging" apps/mobile/ios/App/CapApp-SPM/Package.swift`
4. **Expected:** Count is 3 (one package URL + two product entries). Both `FirebaseCore` and `FirebaseMessaging` appear as products.

### 3. Android push notification channel configured

1. Run `grep -A5 "createDefaultChannel" apps/mobile/src/lib/push.ts`
2. **Expected:** Function creates a channel with `id: 'default'`, `name: 'Allgemein'`, `importance: 5`. Channel creation is guarded by platform check (`Capacitor.getPlatform() === 'android'` or similar).

### 4. Branded source assets exist and are correct size

1. Run `ls -la apps/mobile/assets/logo.png apps/mobile/assets/splash.png apps/mobile/assets/splash-dark.png`
2. Open `apps/mobile/assets/logo.png` in an image viewer.
3. **Expected:** `logo.png` is approximately 1024x1024, shows "CT" monogram on terracotta background. `splash.png` is approximately 2732x2732 with CT on white. `splash-dark.png` is approximately 2732x2732 with CT on dark background. All three files exist and are non-zero size.

### 5. Privacy policy page renders correctly

1. Start the web dev server: `pnpm --filter web dev`
2. Navigate to `http://localhost:5173/privacy` (or the dev server port)
3. Switch language to German, then to English.
4. **Expected:** Page renders with proper heading ("Datenschutzrichtlinie" in German, "Privacy Policy" in English). Content covers: phone number collection, push notifications (Firebase), SMS (Twilio), payment processing (Stripe), AI chat (OpenAI). Page has a link to /terms at the bottom. No emojis anywhere. Clean typography with max-width container.

### 6. Terms of service page renders correctly

1. Navigate to `http://localhost:5173/terms`
2. Switch language to German, then to English.
3. **Expected:** Page renders with proper heading ("Nutzungsbedingungen" in German, "Terms of Service" in English). Content covers: service description, user obligations, payment/deposit terms, cancellation policy, liability limitation. Page has a link to /privacy at the bottom. No emojis. Same layout as privacy page.

### 7. Fastlane configuration is complete

1. Run `cat apps/mobile/fastlane/Appfile`
2. Run `cat apps/mobile/fastlane/Matchfile`
3. Run `cat apps/mobile/fastlane/Fastfile`
4. **Expected:** Appfile has `app_identifier("com.cuttime.app")` with placeholder comments for credentials. Matchfile has `storage_mode("git")` and `type("appstore")`. Fastfile has `platform :ios` block with match/build_app/upload_to_testflight and `platform :android` block with gradle/upload_to_play_store. iOS lane uses `build_app(project:)` not `build_app(workspace:)`.

### 8. Store metadata is localized and complete

1. Run `find apps/mobile/fastlane/metadata -type f | sort`
2. Run `cat apps/mobile/fastlane/metadata/ios/de-DE/description.txt`
3. Run `cat apps/mobile/fastlane/metadata/android/en-US/full_description.txt`
4. Run `grep -rP '[\x{1F300}-\x{1FAFF}]' apps/mobile/fastlane/metadata/` (check for emojis)
5. **Expected:** At least 22 files across ios/de-DE, ios/en-US, android/de-DE, android/en-US. German descriptions are in proper German (with Umlaute). English descriptions are in proper English. No emojis found (grep returns empty). Privacy URL points to `https://cuttime.app/privacy`.

### 9. Submission guide covers all prerequisites

1. Run `cat apps/mobile/SUBMISSION-GUIDE.md`
2. **Expected:** Guide covers: Apple Developer account, Google Play Console, Firebase google-services.json + GoogleService-Info.plist, Ruby 3.2.10 install, Android Studio setup, iOS code signing (Match), first manual Android upload, screenshot requirements (specific device sizes), and post-submission iteration guidance. No placeholder "TODO" sections.

### 10. i18n key parity across all locale files

1. Run `for f in apps/mobile/messages/*.json; do echo -n "$(basename $f): "; jq 'keys | length' "$f"; done`
2. Run `for f in apps/web/messages/*.json; do echo -n "$(basename $f): "; jq 'keys | length' "$f"; done`
3. **Expected:** All 5 mobile locales show exactly 79 keys each. Both web locales show exactly 251 keys each. No locale has more or fewer keys than the others in its group.

### 11. Full monorepo build passes

1. Run `pnpm turbo build`
2. **Expected:** Output shows "3 successful, 3 total" (or all cached). Zero build failures. Svelte warnings (state_referenced_locally, a11y_label_has_associated_control) are pre-existing and acceptable.

## Edge Cases

### Firebase entries after fresh cap sync

1. Back up Package.swift: `cp apps/mobile/ios/App/CapApp-SPM/Package.swift /tmp/Package.swift.bak`
2. Run `cd apps/mobile && npx cap sync ios`
3. Run `grep "firebase-ios-sdk" apps/mobile/ios/App/CapApp-SPM/Package.swift`
4. **Expected:** Firebase entries are GONE after sync (confirming D094 is real). Restore from backup: `cp /tmp/Package.swift.bak apps/mobile/ios/App/CapApp-SPM/Package.swift`

### No merge conflict markers

1. Run `grep -rl '<<<<<<' apps/ packages/`
2. **Expected:** Empty output — no merge conflict markers anywhere in the codebase.

### Capacitor config has push presentation options

1. Run `grep -A3 "PushNotifications" apps/mobile/capacitor.config.ts`
2. **Expected:** `presentationOptions: ['badge', 'sound', 'alert']` is present in the config.

## Failure Signals

- `pnpm turbo build` fails with errors — indicates S04 changes broke the build
- i18n key counts differ between locales — indicates missing or extra translations
- `grep firebase-ios-sdk Package.swift` returns nothing — Firebase entries lost, iOS push will fail at build time
- Fastlane files missing or empty — submission automation won't work
- Legal pages don't render or have hardcoded strings — store review may reject
- Emojis found in store metadata — store rejection risk (AGENTS.md constraint)

## Requirements Proved By This UAT

- R020 (iOS + Android Simultaneous Launch) — Android project exists alongside iOS, both have icons/splash/push config, Fastlane configured for both, metadata for both stores
- R021 (Premium UI Aesthetic) — Branded icons replace defaults, consistent brand identity

## Not Proven By This UAT

- Actual store submission (requires Apple/Google developer accounts)
- TestFlight or internal track installation on real devices
- App Store/Play Store review approval
- Screenshot generation (requires running app on real devices)
- Fastlane execution (requires Ruby, credentials, and code signing setup)
- Push notification appearance on Android (requires real Android device)

## Notes for Tester

- This slice is 100% artifact-driven. No server needs to be running for most checks (except test cases 5 and 6 which need the web dev server for visual inspection).
- The Svelte warnings during build are pre-existing from M002 and are non-blocking. They are not regressions from S04.
- The SUBMISSION-GUIDE.md is the primary handoff document. Read it thoroughly before attempting actual store submission — it covers many caveats that are easy to miss.
- The privacy URL in store metadata (`https://cuttime.app/privacy`) assumes that domain will be configured for the production deployment. Adjust if using a different domain.
