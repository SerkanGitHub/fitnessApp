# S04: App Store Submission & Launch Polish

**Goal:** The app is ready for store submission with Android project scaffolded, branded icons/splash screens, privacy policy, Fastlane configuration, and store metadata — all documented so the user can execute the final submission steps.
**Demo:** Android project exists at `apps/mobile/android/`, app icons and splash screens are branded (not Capacitor defaults), `/privacy` and `/terms` web routes serve legal pages, Fastlane files are scaffolded for both platforms, store metadata directories contain localized descriptions, and `pnpm turbo build` still passes with 0 regressions.

## Must-Haves

- Android project scaffolded via `npx cap add android` with Capacitor config synced
- Package.swift Firebase entries preserved after cap sync (D094)
- Android notification channel created in push.ts for Android 8+ (required for push on Android)
- Branded app icon and splash screen source files in `apps/mobile/assets/` (using CUTTIME brand colors)
- `@capacitor/assets generate` icons and splash screens for both iOS and Android
- Privacy policy page at `/privacy` covering data collection, third-party services (Stripe, Twilio, OpenAI, Firebase)
- Terms of service page at `/terms`
- Fastlane `Appfile`, `Matchfile`, `Fastfile` with lanes for iOS TestFlight and Android internal track
- Store metadata directory structure with localized descriptions (de, en) for both platforms
- Comprehensive submission guide documenting all manual prerequisites
- All new i18n keys added to all locale files (5 mobile, 2 web)
- `pnpm turbo build` passes — no regressions

## Proof Level

- This slice proves: final-assembly
- Real runtime required: no (config scaffolding + static pages; actual builds require Xcode/Android Studio on user's machine)
- Human/UAT required: yes (store submission, TestFlight install, device screenshots are manual)

## Verification

- `ls apps/mobile/android/app/build.gradle.kts` — Android project exists
- `grep "firebase-ios-sdk" apps/mobile/ios/App/CapApp-SPM/Package.swift` — Firebase entries preserved
- `grep "createChannel" apps/mobile/src/lib/push.ts` — Android notification channel present
- `ls apps/mobile/assets/logo.png apps/mobile/assets/splash.png` — branded source assets exist
- `ls apps/web/src/routes/privacy/+page.svelte apps/web/src/routes/terms/+page.svelte` — legal pages exist
- `ls apps/mobile/fastlane/Appfile apps/mobile/fastlane/Matchfile apps/mobile/fastlane/Fastfile` — Fastlane config exists
- `ls apps/mobile/fastlane/metadata/ios/de-DE/description.txt` — store metadata exists
- `ls apps/mobile/SUBMISSION-GUIDE.md` — manual steps documented
- `pnpm turbo build` — all 3 packages build successfully
- i18n key counts: web de.json and en.json have identical key counts; mobile all 5 locales have identical key counts

## Observability / Diagnostics

- Runtime signals: none — S04 is config/static content; no new runtime behavior
- Inspection surfaces: `/privacy` and `/terms` web routes viewable in browser; Fastlane metadata files inspectable as text
- Failure visibility: build errors surface via `pnpm turbo build`; Fastlane errors surface when user runs `bundle exec fastlane`
- Redaction constraints: none — no secrets in any S04 files (credentials are placeholders for user to fill)

## Integration Closure

- Upstream surfaces consumed: S01 push.ts (extend with Android channel), S01 Package.swift (preserve Firebase), capacitor.config.ts, Gemfile, .ruby-version, brand colors from globals.css
- New wiring introduced: Android project ↔ Capacitor config, Fastlane ↔ app identity, privacy/terms pages in web routes
- What remains before the milestone is truly usable end-to-end: User must provide Firebase google-services.json, Apple/Google developer accounts, code signing setup, Ruby 3.2.10 install, Android Studio install, and execute Fastlane lanes. All documented in SUBMISSION-GUIDE.md.

## Tasks

- [x] **T01: Scaffold Android project, generate branded app icons and splash screens, add Android push channel** `est:35m`
  - Why: Android project is the foundation for Play Store submission (R020). Branded icons/splash replace Capacitor defaults (R021). Android notification channel is required for push on Android 8+.
  - Files: `apps/mobile/android/` (generated), `apps/mobile/assets/logo.png`, `apps/mobile/assets/splash.png`, `apps/mobile/assets/splash-dark.png`, `apps/mobile/src/lib/push.ts`, `apps/mobile/ios/App/CapApp-SPM/Package.swift`, `apps/mobile/capacitor.config.ts`
  - Do: (1) Create branded `logo.png` and `splash.png` source assets with CT monogram and brand colors, (2) run `npx cap add android` from apps/mobile, (3) run `npx cap sync` to sync both platforms, (4) restore Firebase entries in Package.swift (D094), (5) run `npx @capacitor/assets generate` with brand colors, (6) add `PushNotifications.createChannel()` call in push.ts for Android default channel, (7) add server config for Android push channel in capacitor.config.ts, (8) verify Android project structure and icon files exist.
  - Verify: `ls apps/mobile/android/app/build.gradle.kts` succeeds; `grep firebase-ios-sdk Package.swift` matches; `grep createChannel push.ts` matches; icon files exist in both iOS and Android asset directories.
  - Done when: Android project scaffolded, branded icons/splash generated for both platforms, Package.swift Firebase intact, Android push channel configured.

- [x] **T02: Create privacy policy and terms of service web pages** `est:25m`
  - Why: Both App Store and Google Play require a live privacy policy URL. Stripe also requires it. These are blocking for store submission.
  - Files: `apps/web/src/routes/privacy/+page.svelte`, `apps/web/src/routes/terms/+page.svelte`, `apps/web/messages/de.json`, `apps/web/messages/en.json`
  - Do: (1) Create `/privacy` route with comprehensive privacy policy covering: phone number collection, push notifications (Firebase), SMS (Twilio), payment processing (Stripe), AI chat (OpenAI), analytics. (2) Create `/terms` route with terms of service covering: service description, user obligations, payment terms, cancellation policy, limitation of liability. (3) Add all privacy/terms i18n keys to web de.json and en.json. (4) Style both pages with consistent typography using existing tailwind utilities. No emojis in any text (AGENTS.md constraint).
  - Verify: `ls apps/web/src/routes/privacy/+page.svelte apps/web/src/routes/terms/+page.svelte` succeeds; `pnpm turbo build` passes; web i18n key counts are equal between de.json and en.json.
  - Done when: Both pages exist with proper legal content, all i18n keys added, build passes.

- [x] **T03: Configure Fastlane for both platforms and scaffold store metadata** `est:30m`
  - Why: Fastlane automates TestFlight and Play Store uploads. Store metadata (descriptions, keywords, changelogs) is required for both stores. A submission guide documents all manual prerequisites the agent cannot complete.
  - Files: `apps/mobile/fastlane/Appfile`, `apps/mobile/fastlane/Matchfile`, `apps/mobile/fastlane/Fastfile`, `apps/mobile/fastlane/metadata/ios/de-DE/description.txt`, `apps/mobile/fastlane/metadata/ios/en-US/description.txt`, `apps/mobile/fastlane/metadata/android/de-DE/full_description.txt`, `apps/mobile/fastlane/metadata/android/en-US/full_description.txt`, `apps/mobile/SUBMISSION-GUIDE.md`
  - Do: (1) Create `Appfile` with placeholder app identifiers for iOS and Android, (2) create `Matchfile` for code signing config, (3) create `Fastfile` with `platform :ios` (match → build_app → upload_to_testflight) and `platform :android` (gradle bundle → upload_to_play_store internal track) lanes, (4) create metadata directory structure for iOS (de-DE, en-US) and Android (de-DE, en-US) with name, descriptions, keywords, changelogs, (5) write SUBMISSION-GUIDE.md covering all manual prerequisites: Apple Developer account, Google Play Console, Firebase google-services.json, Ruby 3.2.10 install, Android Studio setup, code signing, first Android upload via web UI, screenshot requirements per device. No emojis in metadata texts.
  - Verify: All Fastlane config files exist; metadata directories contain localized content; SUBMISSION-GUIDE.md exists and covers all manual steps.
  - Done when: Fastlane is fully configured (pending user credentials), store metadata is authored in de and en, submission guide covers every manual prerequisite.

- [x] **T04: Add i18n keys for mobile privacy/terms links and run final build verification** `est:15m`
  - Why: Mobile app needs link text for privacy policy and terms of service (shown in settings or footer). Final build verification ensures no regressions across all 242+ tests and 3 build targets.
  - Files: `apps/mobile/messages/de.json`, `apps/mobile/messages/en.json`, `apps/mobile/messages/es.json`, `apps/mobile/messages/fr.json`, `apps/mobile/messages/it.json`
  - Do: (1) Add privacy policy and terms of service link text keys to all 5 mobile locale files, (2) run `pnpm turbo build` and verify all 3 packages build, (3) verify all mobile locale files have identical key counts, (4) verify all web locale files have identical key counts, (5) do a final grep for merge conflict markers.
  - Verify: `pnpm turbo build` passes; `for f in apps/mobile/messages/*.json; do jq 'keys | length' "$f"; done` shows equal counts; `grep -rl '<<<<<<' apps/ packages/` returns empty.
  - Done when: All i18n keys synchronized, build green, zero merge conflicts, zero regressions.

## Files Likely Touched

- `apps/mobile/android/` (entire directory — generated by cap add)
- `apps/mobile/assets/logo.png` (new — branded source icon)
- `apps/mobile/assets/splash.png` (new — branded splash)
- `apps/mobile/assets/splash-dark.png` (new — dark mode splash)
- `apps/mobile/src/lib/push.ts` (extend with Android channel)
- `apps/mobile/ios/App/CapApp-SPM/Package.swift` (restore Firebase after sync)
- `apps/mobile/capacitor.config.ts` (Android push channel config)
- `apps/web/src/routes/privacy/+page.svelte` (new)
- `apps/web/src/routes/terms/+page.svelte` (new)
- `apps/mobile/fastlane/Appfile` (new)
- `apps/mobile/fastlane/Matchfile` (new)
- `apps/mobile/fastlane/Fastfile` (new)
- `apps/mobile/fastlane/metadata/` (new directory tree)
- `apps/mobile/SUBMISSION-GUIDE.md` (new)
- `apps/web/messages/de.json` (extend)
- `apps/web/messages/en.json` (extend)
- `apps/mobile/messages/de.json` (extend)
- `apps/mobile/messages/en.json` (extend)
- `apps/mobile/messages/es.json` (extend)
- `apps/mobile/messages/fr.json` (extend)
- `apps/mobile/messages/it.json` (extend)
