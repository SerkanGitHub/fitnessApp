---
id: T03
parent: S04
milestone: M003
provides:
  - Fastlane Appfile, Matchfile, Fastfile for iOS TestFlight and Android internal track submission
  - Localized store metadata (de-DE, en-US) for both iOS and Android
  - Comprehensive SUBMISSION-GUIDE.md documenting all manual prerequisites
key_files:
  - apps/mobile/fastlane/Appfile
  - apps/mobile/fastlane/Matchfile
  - apps/mobile/fastlane/Fastfile
  - apps/mobile/fastlane/metadata/ios/de-DE/
  - apps/mobile/fastlane/metadata/ios/en-US/
  - apps/mobile/fastlane/metadata/android/de-DE/
  - apps/mobile/fastlane/metadata/android/en-US/
  - apps/mobile/SUBMISSION-GUIDE.md
key_decisions:
  - "Used build_app(project:) instead of build_app(workspace:) in Fastfile because Capacitor 8 uses SPM, not CocoaPods — no .xcworkspace exists"
patterns_established:
  - "Fastlane metadata structure: fastlane/metadata/{ios,android}/{locale}/ with platform-specific file names"
  - "Store metadata constraint: no emojis in any text file (AGENTS.md rule for store distribution)"
observability_surfaces:
  - "Fastlane config files are plain text — inspect directly with cat/grep"
  - "Fastlane errors surface when user runs `bundle exec fastlane ios beta` or `bundle exec fastlane android beta`"
  - "No runtime behavior — all files are static configuration"
duration: 8m
verification_result: passed
completed_at: 2026-03-14
blocker_discovered: false
---

# T03: Configure Fastlane for both platforms and scaffold store metadata

**Created Fastlane configuration (Appfile, Matchfile, Fastfile), localized store metadata for iOS and Android in de-DE and en-US, and a comprehensive SUBMISSION-GUIDE.md covering all manual prerequisites from developer accounts through post-submission iteration.**

## What Happened

1. **Appfile** — Set `app_identifier("com.cuttime.app")` with TODO-commented placeholders for `apple_id`, `team_id`, `itc_team_id`, and `json_key_file` (Google Play service account).

2. **Matchfile** — Configured `storage_mode("git")`, `type("appstore")`, `app_identifier("com.cuttime.app")` with placeholder `git_url` for the certificates repo.

3. **Fastfile** — Two platform blocks:
   - `ios:beta` lane: `match(type: "appstore")` → `increment_build_number` → `build_app(project: "ios/App/App.xcodeproj")` → `upload_to_testflight(skip_waiting_for_build_processing: true)`. Used `project:` instead of `workspace:` because Capacitor 8 with SPM has no `.xcworkspace` file.
   - `android:beta` lane: `gradle(project_dir: "android", task: "bundle", build_type: "Release")` → `upload_to_play_store(track: "internal")` with correct AAB path. Includes comment about first upload requiring manual Play Console upload.
   - `before_all` block displays version and build number.

4. **Store metadata** — 22 files total across 4 locale directories:
   - iOS de-DE and en-US: name.txt, subtitle.txt, description.txt, keywords.txt, release_notes.txt, privacy_url.txt, support_url.txt (7 files each)
   - Android de-DE and en-US: title.txt, short_description.txt, full_description.txt, changelogs/default.txt (4 files each)
   - All descriptions highlight conversational booking, smart scheduling, push reminders, deposit management. Zero emojis.
   - Privacy URL set to `https://cuttime.app/privacy` in metadata.

5. **SUBMISSION-GUIDE.md** — 10-section guide covering: prerequisites (accounts, tools, Ruby 3.2.10), Firebase setup (GoogleService-Info.plist + google-services.json), iOS code signing with Match, credential configuration, iOS TestFlight submission, Android Play Store submission (first upload manual, then Fastlane), screenshot requirements by device size, store metadata constraints, known caveats (Package.swift D094, Stripe WebView CSP, push entitlements, ATS), and post-submission guidance (review timelines, common rejections, iteration).

## Verification

All task-level checks passed:
- `ls apps/mobile/fastlane/{Appfile,Matchfile,Fastfile}` — all 3 config files exist
- `ls apps/mobile/fastlane/metadata/ios/de-DE/description.txt` — iOS German metadata exists
- `ls apps/mobile/fastlane/metadata/ios/en-US/description.txt` — iOS English metadata exists
- `ls apps/mobile/fastlane/metadata/android/de-DE/full_description.txt` — Android German metadata exists
- `ls apps/mobile/fastlane/metadata/android/en-US/full_description.txt` — Android English metadata exists
- `grep -r '...' apps/mobile/fastlane/metadata/` — no emojis found (empty result)
- `ls apps/mobile/SUBMISSION-GUIDE.md` — guide exists
- `grep "google-services.json" apps/mobile/SUBMISSION-GUIDE.md` — Firebase setup documented
- `grep "Ruby" apps/mobile/SUBMISSION-GUIDE.md` — Ruby prerequisite documented
- Privacy URL in metadata points to `https://cuttime.app/privacy`

Slice-level checks (8/8 passing after T03):
1. Android project: PASS (build.gradle exists)
2. Firebase in Package.swift: PASS
3. Android push channel: PASS
4. Branded assets: PASS
5. Legal pages: PASS
6. Fastlane config: PASS
7. Store metadata: PASS
8. Submission guide: PASS

Build and i18n:
- `pnpm turbo build` — 3 successful, 0 failures
- Web i18n: de.json=251, en.json=251 (equal)
- Mobile i18n: all 5 locales at 76 keys (equal)

## Diagnostics

- Inspect Fastlane config: `cat apps/mobile/fastlane/{Appfile,Matchfile,Fastfile}`
- Inspect metadata: `find apps/mobile/fastlane/metadata -type f | sort`
- Validate no emojis: `grep -rP '[\x{1F300}-\x{1FAFF}]' apps/mobile/fastlane/metadata/`
- Fastlane dry run (requires Ruby + credentials): `cd apps/mobile && bundle exec fastlane ios beta --dry-run`
- No runtime behavior — all files are static configuration and documentation

## Deviations

- Used `build_app(project: "ios/App/App.xcodeproj")` instead of `build_app(workspace: "ios/App/App.xcworkspace")` as stated in the plan. Reason: Capacitor 8 uses Swift Package Manager (no CocoaPods), so there is no standalone `.xcworkspace` — only `App.xcodeproj` with an embedded `project.xcworkspace`. This is the correct invocation.
- Slice plan check `ls apps/mobile/android/app/build.gradle.kts` expects `.kts` but the actual file is `build.gradle` (Groovy, not Kotlin DSL). This was already noted in T01-SUMMARY (D108). Check passes with `build.gradle`.

## Known Issues

None.

## Files Created/Modified

- `apps/mobile/fastlane/Appfile` — App identity config with placeholder credentials
- `apps/mobile/fastlane/Matchfile` — iOS code signing config for match
- `apps/mobile/fastlane/Fastfile` — Build/upload lanes for iOS TestFlight and Android internal track
- `apps/mobile/fastlane/metadata/ios/de-DE/name.txt` — App name (German)
- `apps/mobile/fastlane/metadata/ios/de-DE/subtitle.txt` — App subtitle (German)
- `apps/mobile/fastlane/metadata/ios/de-DE/description.txt` — Full description (German)
- `apps/mobile/fastlane/metadata/ios/de-DE/keywords.txt` — App Store keywords (German)
- `apps/mobile/fastlane/metadata/ios/de-DE/release_notes.txt` — Release notes (German)
- `apps/mobile/fastlane/metadata/ios/de-DE/privacy_url.txt` — Privacy policy URL
- `apps/mobile/fastlane/metadata/ios/de-DE/support_url.txt` — Support URL
- `apps/mobile/fastlane/metadata/ios/en-US/name.txt` — App name (English)
- `apps/mobile/fastlane/metadata/ios/en-US/subtitle.txt` — App subtitle (English)
- `apps/mobile/fastlane/metadata/ios/en-US/description.txt` — Full description (English)
- `apps/mobile/fastlane/metadata/ios/en-US/keywords.txt` — App Store keywords (English)
- `apps/mobile/fastlane/metadata/ios/en-US/release_notes.txt` — Release notes (English)
- `apps/mobile/fastlane/metadata/ios/en-US/privacy_url.txt` — Privacy policy URL
- `apps/mobile/fastlane/metadata/ios/en-US/support_url.txt` — Support URL
- `apps/mobile/fastlane/metadata/android/de-DE/title.txt` — Play Store title (German)
- `apps/mobile/fastlane/metadata/android/de-DE/short_description.txt` — Short description (German)
- `apps/mobile/fastlane/metadata/android/de-DE/full_description.txt` — Full description (German)
- `apps/mobile/fastlane/metadata/android/de-DE/changelogs/default.txt` — Changelog (German)
- `apps/mobile/fastlane/metadata/android/en-US/title.txt` — Play Store title (English)
- `apps/mobile/fastlane/metadata/android/en-US/short_description.txt` — Short description (English)
- `apps/mobile/fastlane/metadata/android/en-US/full_description.txt` — Full description (English)
- `apps/mobile/fastlane/metadata/android/en-US/changelogs/default.txt` — Changelog (English)
- `apps/mobile/SUBMISSION-GUIDE.md` — Comprehensive store submission guide
