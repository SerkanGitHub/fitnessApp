# S04: App Store Submission & Launch Polish — Research

**Date:** 2026-03-14

## Summary

S04 is the final slice of M003 and the entire milestone roadmap. The app is feature-complete (S01–S03 delivered notifications, payments, and no-show reputation). S04's job is to make it store-ready: scaffold the Android project, generate branded app icons and splash screens, configure Fastlane for both platforms, create a privacy policy page, and prepare store metadata. This is operationally complex but technically deterministic — no new business logic, no new external service integrations, no new database schema.

The primary risk is **manual prerequisites that the agent cannot complete**: Apple Developer account access, Google Play Console account, Firebase project creation for Android (`google-services.json`), and code signing certificates. All Fastlane configuration and store metadata files can be scaffolded, but actual submission requires human interaction with Apple and Google. The secondary risk is **Capacitor's Package.swift regeneration** (D094) — running `npx cap sync ios` after `npx cap add android` will overwrite the Firebase entries in Package.swift.

The recommended approach is: (1) scaffold Android project via `npx cap add android`, (2) generate app icons/splash screens from source assets via `@capacitor/assets`, (3) create a privacy policy web page, (4) configure Fastlane files (Appfile, Fastfile, Matchfile) for both platforms, (5) prepare store metadata text/structure, (6) add all new i18n keys, (7) document the manual steps the user must complete for actual submission. The branding/polish pass (R021) should be scoped to store-visible surfaces: app icon, splash screen, store screenshots guidance, and any glaring UI issues — not a full redesign.

## Recommendation

**Task order: Android scaffold → App icons/splash → Privacy policy → Fastlane config → Store metadata → Android push setup → i18n → Build verification**

- **Android scaffold first** — `npx cap add android` creates `apps/mobile/android/`. This must happen before icon/splash generation (needs the Android project to exist) and before Fastlane Android lanes. Quick, deterministic, and unblocks everything else.
- **App icons/splash second** — `@capacitor/assets` generates all platform-specific icon and splash variants from source files in an `assets/` folder. Requires creating `assets/logo.png` (or `icon-only.png`) and `assets/splash.png` source files. The existing iOS assets are Capacitor defaults (1024x1024 icon, 2732x2732 splash) — these must be replaced with branded CUTTIME assets.
- **Privacy policy third** — Required by both App Store and Google Play. Required by Stripe. Create a web-hosted page at `/privacy` in the web app. Also add `/terms` (terms of service). Both stores require URLs that resolve to real pages.
- **Fastlane config fourth** — `Appfile`, `Matchfile`, `Fastfile` with lanes for iOS TestFlight and Android internal track. The Gemfile already exists with the `fastlane` gem. Fastlane is not installed on the dev machine (Ruby 2.6.10 is too old for current Fastlane), so config files are scaffolded but execution requires user setup.
- **Store metadata fifth** — Fastlane's `metadata/` directory structure for both platforms. Descriptions, keywords, categories, changelogs in all supported languages (de, en). Screenshots are documented but not auto-generated (require real device or simulator).
- **Android push setup sixth** — Add notification channel creation in `push.ts`, document the `google-services.json` placement requirement, and ensure AndroidManifest.xml has the FCM default channel meta-data.
- **i18n last** — Privacy policy link text, terms of service, any new UI strings. Minimal — most S04 work is config files, not UI.

## Don't Hand-Roll

| Problem | Existing Solution | Why Use It |
|---------|------------------|------------|
| App icon and splash screen generation | `@capacitor/assets` (already a devDep) | Generates all platform-specific sizes from a single source image. Handles iOS asset catalog, Android adaptive icons, and PWA manifest. Already installed at v3.0.5. |
| iOS code signing management | Fastlane `match` | Manages certificates and provisioning profiles in a Git repo. Standard approach, avoids manual cert management. |
| iOS TestFlight upload | Fastlane `upload_to_testflight` | Handles build upload, processing wait, and distribution to testers. |
| Android Play Store upload | Fastlane `upload_to_play_store` with `track: 'internal'` | Handles AAB upload to internal testing track. Supports metadata sync. |
| Android project scaffolding | `npx cap add android` | Creates the full Android project structure with correct Capacitor integration. One command. |
| Store metadata structure | Fastlane `deliver` / `supply` metadata directories | Standard directory structure recognized by both Fastlane actions. |

## Existing Code and Patterns

- `apps/mobile/capacitor.config.ts` — App ID is `com.cuttime.app`, app name is `CUTTIME`, web dir is `build`. **Extend** with `PushNotifications` channel config for Android. The SplashScreen and CapacitorUpdater plugins are already configured.
- `apps/mobile/ios/App/App.xcodeproj/project.pbxproj` — Bundle ID is `com.cuttime.app`, version `1.0`, build `1`. DEVELOPMENT_TEAM is empty (Automatic signing). **User must set** their Apple Developer team ID before building.
- `apps/mobile/ios/App/App/Assets.xcassets/AppIcon.appiconset/` — Contains a single `AppIcon-512@2x.png` (1024x1024, Capacitor default). **Replace** with branded CUTTIME icon via `@capacitor/assets generate`.
- `apps/mobile/ios/App/App/Assets.xcassets/Splash.imageset/` — Contains 3 copies of `splash-2732x2732.png` (Capacitor default, 41KB each — likely solid color). **Replace** with branded splash via `@capacitor/assets generate`.
- `apps/mobile/ios/App/CapApp-SPM/Package.swift` — Has Firebase SDK entries that were manually added (D094). **CAUTION: `npx cap sync` regenerates this file**. After `npx cap add android` + sync, Firebase entries must be re-added.
- `apps/mobile/ios/App/App/AppDelegate.swift` — Firebase init and APNs token forwarding already set up from S01. **No changes needed** for S04.
- `apps/mobile/fastlane/.gitignore` — Already configured to ignore `keys`, `screenshots/**/*.png`, and `metadata/android/**/*.png`. **Ready** for Fastlane file additions.
- `apps/mobile/Gemfile` — Already has `gem "fastlane"` and Pluginfile support. **Ready** — just needs `bundle install`.
- `apps/mobile/.ruby-version` — Set to `3.2.10`. System Ruby is 2.6.10 (too old). **User must install Ruby 3.2.10** via rbenv/rvm before running Fastlane.
- `apps/mobile/package.json` — Has `@capacitor/android` as devDependency and `@capacitor/assets` as devDependency. Both already installed in node_modules. **Ready** for `npx cap add android`.
- `apps/mobile/src/lib/push.ts` — Capacitor push module from S01. **Extend** with `PushNotifications.createChannel()` call for Android (required for Android 8+).
- `apps/web/src/routes/` — No `/privacy` or `/terms` route exists. **Create** these as simple web pages with legal text.
- `packages/ui/src/globals.css` — Theme uses oklch colors with a primary of `oklch(0.6149 0.2522 29.116)` (warm terracotta/coral) and secondary of `oklch(0.3845 0.0562 149.3267)` (dark teal). Font is Inter. **Use these colors** for icon/splash branding consistency.
- `apps/web/src/routes/admin/+layout.svelte` — Admin sidebar has 7 nav items. Brand shown as "CT" badge + "CUTTIME" text. **Reference** for branding consistency.
- `apps/mobile/messages/de.json` — Currently 76 keys. `app_title: "CUTTIME"`, `app_description: "Ihr intelligenter Buchungsassistent"`. **Extend** with privacy/terms link text.
- `apps/web/messages/de.json` — Currently 207 keys. **Extend** with privacy policy page content keys.

## Constraints

- **No Xcode.app on dev machine** — Only Command Line Tools installed. Cannot build or archive iOS app. Fastlane lanes are scaffolded for a machine with Xcode. User must run `fastlane ios beta` on a machine with Xcode installed.
- **System Ruby is 2.6.10** — Too old for modern Fastlane (requires ≥2.7, recommends 3.x). `.ruby-version` specifies 3.2.10 but it's not installed. User needs rbenv/rvm to install Ruby 3.2.10 and then `bundle install`.
- **No Android SDK on dev machine** — Cannot build Android APK/AAB. `npx cap add android` works (creates project files), but `npx cap sync android` and Gradle builds require Android SDK. User must install Android Studio.
- **Firebase google-services.json not present** — Required for Android push notifications. User must create/download from Firebase Console and place in `android/app/`.
- **GoogleService-Info.plist not present** — Required for iOS push. User must download from Firebase Console and place in `ios/App/App/`.
- **Apple Developer account required** — Code signing, provisioning profiles, and App Store Connect access all require an active Apple Developer Program membership ($99/year).
- **Google Play Developer account required** — Android submission requires a Google Play Developer account ($25 one-time).
- **cap sync regenerates Package.swift (D094)** — After `npx cap add android`, running `npx cap sync ios` will overwrite the manually-added Firebase SDK entries. Must document the re-addition procedure.
- **Privacy policy must be hosted at a public URL** — Both stores require a live URL. During development, can point to the deployed web app's `/privacy` route.
- **AGENTS.md prohibits emojis in metadata texts** — Store descriptions, changelogs, and metadata must not contain emojis.
- **5 mobile locales (de, en, es, fr, it) + 2 web locales (de, en)** — All new i18n keys must be added to all locale files.
- **Drizzle-kit is broken (D101)** — No schema changes expected in S04, but if any are needed, hand-written SQL is the workaround.
- **Build currently passes** — `pnpm turbo build` succeeds (3/3 packages, fully cached). Must not regress.
- **242 test cases** — Must not regress existing tests. S04 adds no new business logic, so no new contract tests expected.

## Common Pitfalls

- **cap sync after cap add android overwrites Package.swift** — The most likely gotcha. After `npx cap add android`, if `npx cap sync` is run (which happens automatically in some flows), the iOS Package.swift loses Firebase entries. **Always re-add Firebase to Package.swift after any cap sync.**
- **@capacitor/assets needs source files in `assets/` directory** — The tool looks for `assets/logo.png` (Easy Mode) or `assets/icon-only.png` + `assets/splash.png` (Custom Mode) in the project root (`apps/mobile/`). Without these files, it errors with "Asset directory not found." **Create the `assets/` folder and source images before running generate.**
- **Android adaptive icon requires foreground + background** — Android adaptive icons need separate foreground and background layers. `@capacitor/assets` handles this in Easy Mode (generates from `logo.png` + background color) or Custom Mode (separate `icon-foreground.png` + `icon-background.png`). Using Easy Mode is simpler.
- **Fastlane match needs a private Git repo** — `match` stores certificates in a Git repo. The user must create one (can be a private GitHub repo). Without it, `match` won't work.
- **Google Play requires AAB, not APK** — Google Play Store requires Android App Bundle (AAB) format since 2021. Fastlane lane should use `gradle(task: 'bundle', build_type: 'Release')` not `assemble`.
- **Google Play first upload must be done manually** — The very first app upload to Google Play Console must be done through the web UI. Fastlane `supply` only works for updates after the initial upload.
- **App Store screenshots are device-specific** — Apple requires screenshots for specific device sizes (6.7", 6.1", etc.). Screenshots can't be auto-generated by the agent. Document the process for the user.
- **Privacy policy must mention data collection, third-party services** — Apple reviews privacy policies carefully. Must mention: phone number collection, push notifications, Stripe payment processing, Twilio SMS, OpenAI chat.
- **Android minSdkVersion** — Capacitor 8 sets a default minSdkVersion. Verify it's appropriate (API 22+ is Capacitor's default). Firebase Messaging requires API 19+.
- **NSUserTrackingUsageDescription not needed** — The app doesn't use IDFA/App Tracking Transparency. Don't add unnecessary privacy descriptions that trigger Apple review questions.

## Open Risks

- **App icon source files don't exist** — There are no branded CUTTIME icon/splash source images. The current assets are Capacitor defaults. The user must provide or approve designed source images. The agent can create placeholder source files with the brand colors and "CT" text, but final assets need design approval.
- **Privacy policy legal text** — The agent can draft a privacy policy based on the app's data handling, but legal review is the user's responsibility. Stores have rejected apps for inadequate privacy policies.
- **Fastlane won't run on current Ruby** — System Ruby 2.6.10 is end-of-life. Fastlane requires 2.7+ and recommends 3.x. The `.ruby-version` says 3.2.10 but it's not installed. User must install the correct Ruby before `bundle install` can succeed.
- **First Android build may surface Gradle/SDK issues** — Since no Android SDK is on the dev machine, the first real Android build (on user's machine with Android Studio) may surface version incompatibilities, missing SDK components, or Gradle plugin issues.
- **Store rejection is possible** — Apple can reject for: missing privacy policy URL, payment compliance issues, push notification misuse, or incomplete metadata. Google can reject for: policy violations, insufficient privacy disclosures. Both require iterative fix cycles.
- **Screenshot generation requires real device or simulator** — Store screenshots need real app screenshots on actual device dimensions. Cannot be auto-generated in this environment. Must be documented as a manual step.
- **Stripe Elements rendering in Capacitor WebView (M003 proof strategy risk)** — S02 built the PaymentForm with dev-mode bypass. Real Stripe rendering in Capacitor WebView hasn't been verified. This surfaces during TestFlight testing, not during S04 code work.

## Skills Discovered

| Technology | Skill | Status |
|------------|-------|--------|
| App Store Submission | `eddiebe147/claude-settings@appstore-readiness` (85 installs) | available — relevant to store readiness checklist |
| App Store Submission | `charleswiltgen/axiom@axiom-app-store-submission` (58 installs) | available — complementary to above |
| macOS Native | `travisjneuman/.claude@macos-native` (94 installs) | available — relevant for native iOS/Android concerns |
| Frontend Design | `frontend-design` | installed — for store screenshot polish and branding |
| Fastlane | No directly relevant skill found | none found — Fastlane docs are well-documented via Context7 |
| Capacitor | No directly relevant skill found | none found — Capacitor docs covered via Context7 |

**Recommended installs (user decision):**
- `npx skills add eddiebe147/claude-settings@appstore-readiness` — most relevant for the store submission checklist and compliance requirements
- Frontend design skill is already installed and relevant for the branding/polish pass

## Sources

- `@capacitor/assets` README (installed at v3.0.5) — Easy Mode: single `logo.png` in `assets/` folder, generate with `--iconBackgroundColor` and `--splashBackgroundColor` flags. Custom Mode: `icon-only.png` + `splash.png` in `assets/`.
- Capacitor docs for Android push — `google-services.json` in `android/app/`, default notification channel via `AndroidManifest.xml` meta-data, `PushNotifications.createChannel()` in client code.
- Fastlane docs — `Appfile` for app identity, `Matchfile` for code signing, `Fastfile` with `platform :ios` and `platform :android` blocks. iOS: `match(type: 'appstore')` → `build_app` → `upload_to_testflight`. Android: `gradle(task: 'bundle')` → `upload_to_play_store(track: 'internal')`.
- Capacitor docs for `npx cap add android` — creates `android/` directory with full Android project. Must run `npx cap sync android` after adding.
