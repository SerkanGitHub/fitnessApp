---
estimated_steps: 4
estimated_files: 2
---

# T05: Native iOS Firebase setup — AppDelegate, SPM, and Xcode configuration

**Slice:** S01 — Push & SMS Notifications with Scheduled Reminders
**Milestone:** M003

## Description

Integrate Firebase iOS SDK at the native level for push notification delivery. This is the highest-risk native work — `AppDelegate.swift` must initialize Firebase and forward APNs tokens to the Firebase Messaging SDK. The Firebase iOS SDK is added via Swift Package Manager to `CapApp-SPM/Package.swift`. This task produces the native code that enables real push delivery on physical iOS devices.

## Steps

1. Modify `apps/mobile/ios/App/CapApp-SPM/Package.swift`: Add `.package(url: "https://github.com/firebase/firebase-ios-sdk", from: "11.8.0")` to the `dependencies` array. Add `.product(name: "FirebaseCore", package: "firebase-ios-sdk")` and `.product(name: "FirebaseMessaging", package: "firebase-ios-sdk")` to the target's `dependencies` array. Update the swift-tools-version comment if needed for compatibility.
2. Modify `apps/mobile/ios/App/App/AppDelegate.swift`: Import `FirebaseCore` and `FirebaseMessaging` at the top. In `didFinishLaunchingWithOptions`, add `FirebaseApp.configure()` before the `return true` statement. Add a new method `application(_:didRegisterForRemoteNotificationsWithDeviceToken:)` that sets `Messaging.messaging().apnsToken = deviceToken` and then forwards to `ApplicationDelegateProxy.shared` for Capacitor's push notification plugin to receive the token. Add `application(_:didFailToRegisterForRemoteNotificationsWithError:)` for error logging.
3. Run `npx cap sync ios` to verify the sync doesn't revert `Package.swift` changes. If it does, document the alternative (Xcode Package Dependencies UI modifying `.xcodeproj` instead). Verify the Xcode project builds with the new Firebase imports (`xcodebuild -scheme App -sdk iphonesimulator -quiet` or equivalent).
4. Document in task summary the manual prerequisites for real push: (a) user creates Firebase project in Firebase Console, (b) user generates APNs key in Apple Developer portal and uploads to Firebase Console → Cloud Messaging → APNs authentication, (c) user downloads `GoogleService-Info.plist` from Firebase Console and places it at `apps/mobile/ios/App/App/GoogleService-Info.plist`, (d) user enables Push Notifications capability in Xcode → Signing & Capabilities. Without these, the code is complete but push won't deliver to real devices.

## Must-Haves

- [ ] Firebase iOS SDK (FirebaseCore, FirebaseMessaging) added to SPM Package.swift
- [ ] AppDelegate calls `FirebaseApp.configure()` in didFinishLaunchingWithOptions
- [ ] AppDelegate forwards APNs token to Firebase Messaging SDK
- [ ] AppDelegate preserves existing Capacitor proxy forwarding
- [ ] `npx cap sync ios` doesn't break the Firebase integration
- [ ] Manual prerequisites documented clearly

## Verification

- `npx cap sync ios` completes without errors
- Xcode project opens and builds for simulator without compile errors (even without GoogleService-Info.plist — Firebase gracefully handles missing config in debug)
- On simulator: app launches without crash (Firebase logs warning about missing config, which is expected)
- On real device with Firebase configured: Firebase initializes, APNs token forwarded to FCM, push registration succeeds

## Observability Impact

- Signals added/changed: Firebase SDK produces its own console logs on iOS (initialization, token registration). Errors from `didFailToRegisterForRemoteNotificationsWithError` are logged via `print()` or `NSLog`.
- How a future agent inspects this: Xcode console shows Firebase initialization status. If GoogleService-Info.plist is missing, Firebase logs a clear error.
- Failure state exposed: Missing GoogleService-Info.plist → Firebase logs error but app doesn't crash. Invalid APNs key → `didFailToRegisterForRemoteNotificationsWithError` called with clear error.

## Inputs

- `apps/mobile/ios/App/App/AppDelegate.swift` — existing default Capacitor AppDelegate
- `apps/mobile/ios/App/CapApp-SPM/Package.swift` — existing SPM config with only capacitor-swift-pm
- Research finding: Capacitor 8 uses SPM, Firebase SDK >=11.8.0, add FirebaseCore + FirebaseMessaging products

## Expected Output

- `apps/mobile/ios/App/App/AppDelegate.swift` — updated with Firebase initialization and APNs token forwarding
- `apps/mobile/ios/App/CapApp-SPM/Package.swift` — updated with firebase-ios-sdk dependency
