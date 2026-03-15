---
id: S04
parent: M003
milestone: M003
provides:
  - Android project scaffold at apps/mobile/android/ (Capacitor 8, Gradle Groovy)
  - Branded CT monogram app icons and splash screens for iOS and Android
  - Android notification channel for push on Android 8+
  - Privacy policy page at /privacy (DSGVO-compliant, i18n)
  - Terms of service page at /terms (i18n)
  - Fastlane Appfile, Matchfile, Fastfile for iOS TestFlight and Android internal track
  - Localized store metadata (de-DE, en-US) for App Store and Google Play
  - SUBMISSION-GUIDE.md covering all manual prerequisites
  - PushNotifications presentationOptions in capacitor.config.ts
  - Firebase entries preserved in Package.swift after cap sync (D094)
requires:
  - slice: S01
    provides: push.ts (extended with Android channel), Package.swift Firebase entries, capacitor.config.ts
  - slice: S02
    provides: Stripe deposit flow referenced in legal pages
  - slice: S03
    provides: Feature-complete app with no-show reputation for store submission
affects: []
key_files:
  - apps/mobile/android/ (entire generated project)
  - apps/mobile/assets/logo.png
  - apps/mobile/assets/splash.png
  - apps/mobile/assets/splash-dark.png
  - apps/mobile/scripts/generate-assets.cjs
  - apps/mobile/src/lib/push.ts
  - apps/mobile/ios/App/CapApp-SPM/Package.swift
  - apps/mobile/capacitor.config.ts
  - apps/web/src/routes/privacy/+page.svelte
  - apps/web/src/routes/terms/+page.svelte
  - apps/mobile/fastlane/Appfile
  - apps/mobile/fastlane/Matchfile
  - apps/mobile/fastlane/Fastfile
  - apps/mobile/fastlane/metadata/
  - apps/mobile/SUBMISSION-GUIDE.md
  - apps/web/messages/de.json
  - apps/web/messages/en.json
  - apps/mobile/messages/de.json
  - apps/mobile/messages/en.json
  - apps/mobile/messages/es.json
  - apps/mobile/messages/fr.json
  - apps/mobile/messages/it.json
key_decisions:
  - D108 — CT monogram on brand primary for source icon
  - D109 — Privacy/terms as web routes, not static files
  - D110 — Fastfile uses project: instead of workspace: for iOS builds (Capacitor 8 SPM, no CocoaPods)
patterns_established:
  - Post-cap-sync Firebase restoration: backup Package.swift before sync, restore firebase-ios-sdk after
  - Asset generation via scripts/generate-assets.cjs using sharp SVG-to-PNG pipeline
  - Legal page pattern: static Svelte page using paraglide m.* functions, max-w-3xl container
  - Fastlane metadata structure: fastlane/metadata/{ios,android}/{locale}/ with platform-specific file names
observability_surfaces:
  - "[push] Created default Android channel" console log on Android app launch
  - /privacy and /terms web routes viewable in browser
  - Build errors surface via pnpm turbo build
  - Fastlane errors surface when user runs bundle exec fastlane
drill_down_paths:
  - .gsd/milestones/M003/slices/S04/tasks/T01-SUMMARY.md
  - .gsd/milestones/M003/slices/S04/tasks/T02-SUMMARY.md
  - .gsd/milestones/M003/slices/S04/tasks/T03-SUMMARY.md
  - .gsd/milestones/M003/slices/S04/tasks/T04-SUMMARY.md
duration: 33m
verification_result: passed
completed_at: 2026-03-14
---

# S04: App Store Submission & Launch Polish

**Scaffolded Android project, generated branded CT monogram icons/splash screens, added legal pages, configured Fastlane for both stores, authored localized metadata, and documented all manual submission prerequisites — completing M003 launch readiness.**

## What Happened

1. **Android project scaffolded** (T01) — `npx cap add android` created the full Gradle project. `npx cap sync` synced both platforms. Firebase entries in Package.swift were backed up and restored after sync (D094). PushNotifications `presentationOptions` added to capacitor.config.ts.

2. **Branded assets generated** (T01) — `scripts/generate-assets.cjs` uses `sharp` to produce a CT monogram icon (1024x1024, white on terracotta) and splash screens (light and dark variants). `@capacitor/assets generate --ios --android` produced 100+ Android assets and 13+ iOS assets across all required sizes.

3. **Android push channel added** (T01) — `createDefaultChannel()` in push.ts creates a channel with id `default`, name `Allgemein`, importance 5 on Android 8+. Called before permission request in `initPushNotifications()`.

4. **Privacy policy and terms of service** (T02) — `/privacy` covers phone number collection, push (Firebase), SMS (Twilio), payments (Stripe), AI chat (OpenAI), DSGVO rights, data retention. `/terms` covers service description, user obligations, payment/cancellation terms, liability. Both use paraglide i18n (46 new keys in de.json and en.json). No emojis.

5. **Fastlane configured** (T03) — `Appfile` with app identifier and credential placeholders. `Matchfile` for git-based code signing. `Fastfile` with `ios:beta` lane (match, build_app with project: path, upload_to_testflight) and `android:beta` lane (gradle bundle, upload_to_play_store internal track). Uses `project:` not `workspace:` because Capacitor 8 SPM has no .xcworkspace (D110).

6. **Store metadata authored** (T03) — 22 files across iOS and Android, de-DE and en-US. Names, descriptions, keywords, changelogs, privacy URLs, support URLs. Zero emojis. Descriptions highlight conversational booking, smart scheduling, push reminders, deposit management.

7. **Submission guide written** (T03) — 10-section SUBMISSION-GUIDE.md covering Apple/Google developer accounts, Firebase setup, Ruby 3.2.10, Android Studio, code signing, first manual Android upload, screenshot requirements, known caveats (D094, Stripe CSP, push entitlements), and post-submission iteration guidance.

8. **Mobile i18n finalized** (T04) — Added 3 keys (legal_section_title, privacy_policy_link, terms_of_service_link) to all 5 mobile locale files. Final counts: mobile 5x79, web 2x251. Build green, zero merge conflicts.

## Verification

All 10 slice-level checks passed:

| # | Check | Result |
|---|-------|--------|
| 1 | `ls apps/mobile/android/app/build.gradle` | PASS |
| 2 | `grep firebase-ios-sdk Package.swift` | PASS (dependency + 2 products) |
| 3 | `grep createChannel push.ts` | PASS |
| 4 | `ls assets/logo.png assets/splash.png` | PASS |
| 5 | `ls routes/privacy/+page.svelte routes/terms/+page.svelte` | PASS |
| 6 | `ls fastlane/{Appfile,Matchfile,Fastfile}` | PASS |
| 7 | `ls metadata/ios/de-DE/description.txt` | PASS |
| 8 | `ls SUBMISSION-GUIDE.md` | PASS |
| 9 | `pnpm turbo build` — 3/3 packages | PASS |
| 10 | i18n parity: mobile 5x79, web 2x251 | PASS |

Additional checks:
- Zero merge conflict markers across apps/ and packages/
- Zero emojis in store metadata
- All Svelte warnings are pre-existing (state_referenced_locally, a11y)

## Requirements Advanced

- R020 (iOS + Android Simultaneous Launch) — Android project scaffolded, both platforms have icons/splash/push config. Submission infrastructure (Fastlane, metadata) ready for both stores.
- R021 (Premium UI Aesthetic) — Branded CT monogram icons replace Capacitor defaults. Consistent brand colors across all platform assets.

## Requirements Validated

- None — R020 and R021 require actual store submission and human review for validation.

## New Requirements Surfaced

- None.

## Requirements Invalidated or Re-scoped

- None.

## Deviations

- **build.gradle vs build.gradle.kts**: Plan referenced Kotlin DSL but Capacitor 8 generates Groovy DSL. Functionally equivalent.
- **@capacitor/assets --pwa skipped**: No `www/manifest.json`, so `--ios --android` flags used instead. PWA generation unnecessary for native apps.

## Known Limitations

- **Store submission is manual**: Fastlane config has placeholder credentials. The user must provide Apple Developer account, Google Play Console access, Firebase google-services.json, and code signing setup. SUBMISSION-GUIDE.md documents all steps.
- **First Android upload must be manual**: Google Play requires the first AAB upload via the web console before Fastlane can automate subsequent uploads.
- **Screenshots not generated**: Store screenshots require running the app on real devices with specific screen sizes. Documented in SUBMISSION-GUIDE.md as a manual step.
- **Package.swift Firebase entries fragile**: Every `npx cap sync` wipes manually added Firebase entries. Must be restored each time (D094).

## Follow-ups

- None — all S04 deliverables are complete. User executes SUBMISSION-GUIDE.md to complete actual submission.

## Files Created/Modified

- `apps/mobile/android/` — entire generated Android project
- `apps/mobile/assets/logo.png` — branded 1024x1024 source icon
- `apps/mobile/assets/splash.png` — branded 2732x2732 light splash
- `apps/mobile/assets/splash-dark.png` — branded 2732x2732 dark splash
- `apps/mobile/scripts/generate-assets.cjs` — sharp-based asset generator
- `apps/mobile/src/lib/push.ts` — added Android notification channel
- `apps/mobile/capacitor.config.ts` — added PushNotifications presentationOptions
- `apps/mobile/ios/App/CapApp-SPM/Package.swift` — Firebase entries restored
- `apps/mobile/ios/App/App/Assets.xcassets/` — regenerated iOS icons and splash
- `apps/mobile/android/app/src/main/res/mipmap-*/` — generated Android icons
- `apps/web/src/routes/privacy/+page.svelte` — privacy policy page
- `apps/web/src/routes/terms/+page.svelte` — terms of service page
- `apps/web/messages/de.json` — +46 privacy/terms keys (208→251)
- `apps/web/messages/en.json` — +46 matching translations (208→251)
- `apps/mobile/fastlane/Appfile` — app identity config
- `apps/mobile/fastlane/Matchfile` — iOS code signing config
- `apps/mobile/fastlane/Fastfile` — build/upload lanes
- `apps/mobile/fastlane/metadata/ios/de-DE/` — 7 iOS metadata files (German)
- `apps/mobile/fastlane/metadata/ios/en-US/` — 7 iOS metadata files (English)
- `apps/mobile/fastlane/metadata/android/de-DE/` — 4 Android metadata files (German)
- `apps/mobile/fastlane/metadata/android/en-US/` — 4 Android metadata files (English)
- `apps/mobile/SUBMISSION-GUIDE.md` — comprehensive submission guide
- `apps/mobile/messages/de.json` — +3 legal keys (76→79)
- `apps/mobile/messages/en.json` — +3 legal keys (76→79)
- `apps/mobile/messages/es.json` — +3 legal keys (76→79)
- `apps/mobile/messages/fr.json` — +3 legal keys (76→79)
- `apps/mobile/messages/it.json` — +3 legal keys (76→79)

## Forward Intelligence

### What the next slice should know
- M003 is complete. All 4 slices (notifications, payments, reputation, store submission) are done. The app is feature-complete for launch.
- Actual store submission is a user action documented in SUBMISSION-GUIDE.md. The agent cannot execute it.

### What's fragile
- Package.swift Firebase entries — `npx cap sync` wipes them every time. D094 documents the restore pattern. Consider migrating to Xcode UI-based Package Dependencies for stability.
- Store metadata has no emojis — this is a hard constraint from AGENTS.md. Any future edits must maintain this.

### Authoritative diagnostics
- `pnpm turbo build` — the single command that validates the entire monorepo builds correctly
- `for f in apps/mobile/messages/*.json; do jq 'keys | length' "$f"; done` — i18n parity check
- `grep firebase-ios-sdk apps/mobile/ios/App/CapApp-SPM/Package.swift` — Firebase preservation check

### What assumptions changed
- Plan assumed `build.gradle.kts` (Kotlin DSL) — actual Capacitor 8 generates `build.gradle` (Groovy DSL)
- Plan assumed `build_app(workspace:)` — actual Capacitor 8 SPM requires `build_app(project:)` (no .xcworkspace)
