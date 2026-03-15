# CUTTIME -- App Store Submission Guide

This guide covers every prerequisite and step needed to submit CUTTIME to the Apple App Store (via TestFlight) and the Google Play Store. Complete each section in order before running your first Fastlane submission.

---

## Table of Contents

1. [Prerequisites](#1-prerequisites)
2. [Firebase Setup](#2-firebase-setup)
3. [iOS Code Signing with Match](#3-ios-code-signing-with-match)
4. [Configuring Fastlane Credentials](#4-configuring-fastlane-credentials)
5. [iOS Submission (TestFlight)](#5-ios-submission-testflight)
6. [Android Submission (Play Store)](#6-android-submission-play-store)
7. [Screenshot Requirements](#7-screenshot-requirements)
8. [Store Metadata](#8-store-metadata)
9. [Known Caveats](#9-known-caveats)
10. [Post-Submission](#10-post-submission)

---

## 1. Prerequisites

### Accounts

| Account | Cost | URL |
|---------|------|-----|
| Apple Developer Program | $99/year | https://developer.apple.com/programs/ |
| Google Play Console | $25 one-time | https://play.google.com/console/ |

### Development Tools

- **Xcode** (latest stable) -- required for iOS builds. Install from the Mac App Store.
- **Android Studio** with Android SDK -- required for Android builds. Install from https://developer.android.com/studio.
- **Ruby 3.2.10** -- required for Fastlane. Install via `rbenv`:

```bash
# Install rbenv if not already installed
brew install rbenv ruby-build

# Install the correct Ruby version (matches .ruby-version)
rbenv install 3.2.10
rbenv local 3.2.10

# Verify
ruby --version  # Should show 3.2.10
```

- **Bundler** -- for managing Ruby gems:

```bash
gem install bundler
```

- **Fastlane** -- installed via Bundler from the project Gemfile:

```bash
cd apps/mobile
bundle install
```

### Project Requirements

- Firebase project created and configured (see section 2)
- A web build of the app ready: `pnpm turbo build`
- Capacitor synced: `cd apps/mobile && npx cap sync`

---

## 2. Firebase Setup

CUTTIME uses Firebase for push notifications on both platforms.

### 2.1 Create a Firebase Project

1. Go to https://console.firebase.google.com/
2. Click "Add project" and name it (e.g., "CUTTIME" or "CUTTIME Production")
3. Enable Google Analytics if desired

### 2.2 Add the iOS App

1. In Firebase Console, click "Add app" and choose iOS
2. Enter bundle ID: `com.cuttime.app`
3. Download `GoogleService-Info.plist`
4. Place it at: `apps/mobile/ios/App/App/GoogleService-Info.plist`

### 2.3 Add the Android App

1. In Firebase Console, click "Add app" and choose Android
2. Enter package name: `com.cuttime.app`
3. Download `google-services.json`
4. Place it at: `apps/mobile/android/app/google-services.json`

### 2.4 Enable Cloud Messaging

1. In Firebase Console, go to Project Settings > Cloud Messaging
2. Ensure the Cloud Messaging API (V1) is enabled
3. For iOS: Upload your APNs authentication key (p8 file) or certificate

> **Important:** If you regenerate Firebase config files, repeat the placement steps above. These files are gitignored and must be present locally for builds.

---

## 3. iOS Code Signing with Match

Fastlane Match manages iOS code signing certificates and provisioning profiles in a private Git repository, keeping the team in sync.

### 3.1 Create a Certificates Repository

Create a new **private** Git repository (e.g., `github.com/your-org/ios-certificates`). This repo will store encrypted signing certificates and profiles.

### 3.2 Configure Matchfile

Edit `apps/mobile/fastlane/Matchfile`:

```ruby
git_url("git@github.com:your-org/ios-certificates.git")
storage_mode("git")
type("appstore")
app_identifier("com.cuttime.app")
team_id("YOUR_TEAM_ID")
```

### 3.3 Initialize Match

```bash
cd apps/mobile
bundle exec fastlane match init
```

This creates the repo structure. You will be prompted for an encryption passphrase -- store it securely (e.g., in a password manager).

### 3.4 Generate Certificates and Profiles

```bash
bundle exec fastlane match appstore
```

This creates (or downloads existing) App Store distribution certificates and provisioning profiles. You will need your Apple Developer credentials.

### 3.5 Verify in Xcode

Open `apps/mobile/ios/App/App.xcodeproj` in Xcode:
1. Select the "App" target
2. Go to Signing & Capabilities
3. Uncheck "Automatically manage signing"
4. Select the provisioning profile created by Match

---

## 4. Configuring Fastlane Credentials

### 4.1 Apple Credentials (Appfile)

Edit `apps/mobile/fastlane/Appfile` and uncomment/fill:

```ruby
apple_id("your@apple-id.com")
team_id("YOUR_TEAM_ID")        # Apple Developer Team ID
itc_team_id("YOUR_ITC_TEAM_ID") # App Store Connect Team ID
```

Find your Team ID at https://developer.apple.com/account under Membership Details.

### 4.2 Google Play Service Account

1. In Google Play Console, go to Setup > API access
2. Create a new service account (or link an existing one)
3. Grant the service account "Release manager" permissions
4. Download the JSON key file
5. Place it somewhere secure (outside the repo) and reference it in `Appfile`:

```ruby
json_key_file("/path/to/google-play-service-account.json")
```

> **Security:** Never commit the JSON key file. It is already covered by the fastlane `.gitignore`.

---

## 5. iOS Submission (TestFlight)

### 5.1 Build the Web App

```bash
# From the repository root
pnpm turbo build
```

### 5.2 Sync Capacitor

```bash
cd apps/mobile
npx cap sync ios
```

> **Warning (D094):** `cap sync` may overwrite Firebase entries in `ios/App/CapApp-SPM/Package.swift`. After syncing, verify that the `firebase-ios-sdk` dependency and `FirebaseCore`/`FirebaseMessaging` products are still present. If they were removed, restore them from git or re-add manually. See the T01 task summary for the exact restoration steps.

### 5.3 Submit to TestFlight

```bash
cd apps/mobile
bundle exec fastlane ios beta
```

This will:
1. Fetch signing certificates via Match
2. Increment the build number
3. Build the app archive
4. Upload to TestFlight

### 5.4 Distribute via TestFlight

1. Go to App Store Connect > TestFlight
2. Once the build finishes processing, add internal/external testers
3. External testers require a brief beta app review by Apple

---

## 6. Android Submission (Play Store)

### 6.1 First Upload (Manual -- Required)

Google Play requires the very first AAB upload to be done through the Play Console web UI. Fastlane cannot create a new app listing.

1. Build the release AAB:

```bash
cd apps/mobile
cd android && ./gradlew bundleRelease && cd ..
```

2. The AAB is at: `android/app/build/outputs/bundle/release/app-release.aab`

3. In Google Play Console:
   - Create the app listing
   - Go to Release > Production (or Internal testing)
   - Upload the AAB manually
   - Fill in the store listing content
   - Submit for review

### 6.2 Subsequent Uploads (Fastlane)

After the first manual upload, use Fastlane for all subsequent releases:

```bash
cd apps/mobile
bundle exec fastlane android beta
```

This will:
1. Build the release AAB via Gradle
2. Upload to the internal testing track on Google Play

### 6.3 Signing

Android uses a keystore for signing. For production:

1. Generate a release keystore:

```bash
keytool -genkey -v -keystore cuttime-release.keystore \
  -alias cuttime -keyalg RSA -keysize 2048 -validity 10000
```

2. Configure signing in `android/app/build.gradle` under `signingConfigs`
3. Enroll in Google Play App Signing (recommended) -- Google manages the upload key

---

## 7. Screenshot Requirements

### iOS (App Store Connect)

| Device | Size (px) | Required |
|--------|-----------|----------|
| iPhone 6.7" (15 Pro Max) | 1290 x 2796 | Yes |
| iPhone 6.1" (15 Pro) | 1179 x 2556 | Yes |
| iPad Pro 12.9" (6th gen) | 2048 x 2732 | If supporting iPad |

- Minimum 1 screenshot per device size, maximum 10
- Screenshots must be actual app content (no device frames required)
- Accepted formats: PNG or JPEG

### Android (Google Play)

| Device | Size (px) | Required |
|--------|-----------|----------|
| Phone | 1080 x 1920 (min) | Yes |
| 7-inch tablet | 1200 x 1920 (min) | If targeting tablets |
| 10-inch tablet | 1800 x 2560 (min) | If targeting tablets |

- Minimum 2 screenshots, maximum 8 per device type
- 16:9 or 9:16 aspect ratio
- Accepted formats: PNG or JPEG (24-bit, no alpha)

### Tips

- Capture screenshots showing key flows: booking conversation, appointment list, push reminder
- Use real or realistic demo data, not placeholder content
- Text in screenshots should match the store listing language (German for de-DE, English for en-US)
- Fastlane's `snapshot` (iOS) and `screengrab` (Android) can automate capture

---

## 8. Store Metadata

Store metadata files are scaffolded at:

- **iOS:** `fastlane/metadata/ios/{de-DE,en-US}/`
- **Android:** `fastlane/metadata/android/{de-DE,en-US}/`

Review and customize the descriptions, keywords, and release notes before submission. Key constraints:

- **No emojis** in any metadata text (store rejection risk)
- iOS keywords: comma-separated, max 100 characters total
- iOS subtitle: max 30 characters
- Android short description: max 80 characters
- Android full description: max 4000 characters
- Privacy URL must point to your deployed privacy policy (currently set to `https://cuttime.app/privacy`)

---

## 9. Known Caveats

### 9.1 Package.swift and cap sync (D094)

Running `npx cap sync ios` can overwrite the `ios/App/CapApp-SPM/Package.swift` file, removing manually added Firebase dependencies. Always check and restore Firebase entries after syncing:

```bash
# Check if firebase-ios-sdk is still in Package.swift
grep "firebase-ios-sdk" ios/App/CapApp-SPM/Package.swift

# If missing, restore from git
git checkout -- ios/App/CapApp-SPM/Package.swift
```

### 9.2 Stripe in Capacitor WebView

CUTTIME uses Stripe for deposit payments inside a Capacitor WebView. Before submission:

1. **Content Security Policy (CSP):** Ensure your CSP headers allow connections to Stripe domains:
   - `js.stripe.com`
   - `api.stripe.com`
   - `m.stripe.network`

2. **Test with a real Stripe key:** Stripe Elements may behave differently in a native WebView versus a regular browser. Test the full payment flow on a physical device with your Stripe test key before submitting.

3. **Apple Guidelines:** Apple allows payment processing through web-based payment providers for physical services (salon appointments qualify). This is not subject to the in-app purchase requirement since CUTTIME books real-world services.

### 9.3 Push Notification Entitlements

Ensure the Push Notifications capability is enabled in your Xcode project:
1. Open `ios/App/App.xcodeproj`
2. Select App target > Signing & Capabilities
3. Add "Push Notifications" capability if not already present
4. Add "Background Modes" and check "Remote notifications"

### 9.4 App Transport Security (iOS)

If your API server uses HTTPS (required for production), no ATS exceptions are needed. If you need to test against a local HTTP server, add an ATS exception in `Info.plist` -- but remove it before App Store submission.

---

## 10. Post-Submission

### Review Timelines

- **iOS:** Typically 24-48 hours for the first review; subsequent updates are often faster. TestFlight builds process in 15-30 minutes.
- **Android:** Internal testing track is available almost immediately. Production review takes 1-7 days for the first submission.

### Common Rejection Reasons

| Reason | Prevention |
|--------|-----------|
| Missing privacy policy | Ensure `https://cuttime.app/privacy` is accessible |
| Incomplete metadata | Fill all required fields in App Store Connect / Play Console |
| Crashes on launch | Test on physical devices before submission |
| Login/account issues | Provide demo credentials to the review team if login is required |
| Missing push notification purpose | Add a clear NSUserNotificationUsageDescription in Info.plist |
| Payment-related rejections | Clarify that payments are for physical services, not digital goods |

### Iterating After Rejection

1. Read the rejection reason carefully in App Store Connect or Play Console
2. Fix the issue and increment the build number
3. Re-submit using the same Fastlane lane: `bundle exec fastlane ios beta` or `bundle exec fastlane android beta`
4. Reply to the reviewer in the Resolution Center (iOS) explaining the fix

### Promoting from Testing to Production

- **iOS:** In App Store Connect, go to the build and click "Submit for Review" to promote from TestFlight to the App Store.
- **Android:** In Play Console, promote the internal testing release to production via Release > Production > "Promote release."
