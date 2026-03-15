---
estimated_steps: 5
estimated_files: 12
---

# T03: Configure Fastlane for both platforms and scaffold store metadata

**Slice:** S04 — App Store Submission & Launch Polish
**Milestone:** M003

## Description

Create Fastlane configuration files (Appfile, Matchfile, Fastfile) with lanes for iOS TestFlight and Android internal track submission. Scaffold the store metadata directory structure with localized descriptions, keywords, and changelogs in de and en. Write a comprehensive SUBMISSION-GUIDE.md documenting every manual prerequisite the user must complete before the first store submission. No emojis in any metadata text (AGENTS.md constraint).

## Steps

1. **Create `apps/mobile/fastlane/Appfile`**: Set `app_identifier("com.cuttime.app")`. Add placeholder `apple_id` and `team_id` with TODO comments. Add `json_key_file` placeholder for Google Play service account.

2. **Create `apps/mobile/fastlane/Matchfile`**: Set `type("appstore")`, `app_identifier("com.cuttime.app")`. Add placeholder `git_url` for certificates repo. Add `storage_mode("git")`.

3. **Create `apps/mobile/fastlane/Fastfile`**: 
   - `platform :ios` block: `beta` lane with `match(type: "appstore")` → `increment_build_number` → `build_app(workspace: "ios/App/App.xcworkspace", scheme: "App")` → `upload_to_testflight(skip_waiting_for_build_processing: true)`.
   - `platform :android` block: `beta` lane with `gradle(project_dir: "android", task: "bundle", build_type: "Release")` → `upload_to_play_store(track: "internal", aab: "android/app/build/outputs/bundle/release/app-release.aab")`.
   - Add `before_all` with version/build number display.

4. **Create store metadata directories and content**:
   - iOS: `fastlane/metadata/ios/{de-DE,en-US}/{name.txt,subtitle.txt,description.txt,keywords.txt,release_notes.txt,privacy_url.txt,support_url.txt}`
   - Android: `fastlane/metadata/android/{de-DE,en-US}/{title.txt,short_description.txt,full_description.txt,changelogs/default.txt}`
   - Content: App name "CUTTIME", subtitle about AI-powered salon booking, full description highlighting conversational booking, smart scheduling, push reminders, deposit management. Keywords for salon/barbershop/booking/appointment. Privacy URL pointing to `/privacy`. No emojis anywhere.

5. **Write `apps/mobile/SUBMISSION-GUIDE.md`**: Comprehensive guide covering:
   - Prerequisites: Apple Developer account ($99/yr), Google Play Console ($25 one-time), Firebase project, Ruby 3.2.10 (via rbenv), Android Studio + SDK, Xcode
   - Firebase setup: Create project, add iOS + Android apps, download GoogleService-Info.plist → `ios/App/App/`, google-services.json → `android/app/`
   - Code signing: Create private Git repo for match, run `fastlane match init`, run `fastlane match appstore`
   - iOS submission: `bundle install`, `bundle exec fastlane ios beta`, TestFlight distribution
   - Android submission: First upload must be via Play Console web UI, subsequent via `bundle exec fastlane android beta`
   - Screenshot requirements: Device sizes for iOS (6.7", 6.1") and Android (phone, 7" tablet, 10" tablet)
   - Post-submission: App review timelines, common rejection reasons, how to iterate
   - Package.swift warning: cap sync overwrites Firebase entries (D094)
   - Stripe in Capacitor WebView: CSP considerations, test with real Stripe key before submission

## Must-Haves

- [ ] `Appfile` with correct app identifier and placeholder credentials
- [ ] `Matchfile` for code signing configuration
- [ ] `Fastfile` with iOS beta and Android beta lanes
- [ ] iOS metadata in de-DE and en-US with descriptions, keywords, release notes
- [ ] Android metadata in de-DE and en-US with descriptions and changelogs
- [ ] No emojis in any metadata text
- [ ] `SUBMISSION-GUIDE.md` covers all manual prerequisites
- [ ] Privacy URL in metadata points to `/privacy`

## Verification

- `ls apps/mobile/fastlane/{Appfile,Matchfile,Fastfile}` — all config files exist
- `ls apps/mobile/fastlane/metadata/ios/de-DE/description.txt` — iOS German metadata exists
- `ls apps/mobile/fastlane/metadata/ios/en-US/description.txt` — iOS English metadata exists
- `ls apps/mobile/fastlane/metadata/android/de-DE/full_description.txt` — Android German metadata exists
- `ls apps/mobile/fastlane/metadata/android/en-US/full_description.txt` — Android English metadata exists
- `grep -r '🎲\|🔥\|✨\|📱\|💈\|✂️' apps/mobile/fastlane/metadata/` returns empty — no emojis
- `ls apps/mobile/SUBMISSION-GUIDE.md` — guide exists
- `grep "google-services.json" apps/mobile/SUBMISSION-GUIDE.md` — Firebase setup documented
- `grep "Ruby" apps/mobile/SUBMISSION-GUIDE.md` — Ruby prerequisite documented

## Inputs

- `apps/mobile/fastlane/.gitignore` — already configured for keys, screenshots, metadata PNGs
- `apps/mobile/Gemfile` — already has `gem "fastlane"`
- `apps/mobile/.ruby-version` — 3.2.10
- `apps/mobile/capacitor.config.ts` — appId: com.cuttime.app, appName: CUTTIME
- S01 summary — Firebase setup details, Package.swift warning (D094)
- S02 summary — Stripe in Capacitor WebView consideration
- Research — Fastlane match, deliver, supply patterns; Google Play requires AAB; first upload is manual

## Expected Output

- `apps/mobile/fastlane/Appfile` — app identity config
- `apps/mobile/fastlane/Matchfile` — code signing config
- `apps/mobile/fastlane/Fastfile` — build and upload lanes
- `apps/mobile/fastlane/metadata/ios/de-DE/` — 7 metadata files
- `apps/mobile/fastlane/metadata/ios/en-US/` — 7 metadata files
- `apps/mobile/fastlane/metadata/android/de-DE/` — 4 metadata files
- `apps/mobile/fastlane/metadata/android/en-US/` — 4 metadata files
- `apps/mobile/SUBMISSION-GUIDE.md` — comprehensive submission guide
