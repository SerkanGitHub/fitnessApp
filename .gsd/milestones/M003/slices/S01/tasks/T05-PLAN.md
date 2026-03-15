---
estimated_steps: 4
estimated_files: 2
---

# T05: Native iOS Firebase setup — AppDelegate, SPM, and Xcode configuration

**Slice:** S01 — Push & SMS Notifications with Scheduled Reminders
**Milestone:** M003

## Description

Integrate Firebase iOS SDK at the native level for push notification delivery. This is the highest-risk native work in the slice — `AppDelegate.swift` must initialize Firebase and forward APNs tokens to the Firebase Messaging SDK. The Firebase iOS SDK is added via Swift Package Manager to `CapApp-SPM/Package.swift`. This task produces the native code that enables real push delivery on physical iOS devices.

## Steps

1. Modify `apps/mobile/ios/App/CapApp-SPM/Package.swift`: Add `.package(url: "https://github.com/firebase/firebase-ios-sdk", from: "11.8.0")` to the `dependencies` array. Add `.product(name: "FirebaseCore", package: "firebase-ios-sdk")` and `.product(name: "FirebaseMessaging", package: "firebase-ios-sdk")` to the target's `dependencies` array. Preserve the existing capacitor-swift-pm dependency.

2. Modify `apps/mobile/ios/App/App/AppDelegate.swift`: Import `FirebaseCore` and `FirebaseMessaging` at the top. In `application(_:didFinishLaunchingWithOptions:)`, add `FirebaseApp.configure()` before the existing `return true` statement. Add `application(_:didRegisterForRemoteNotificationsWithDeviceToken:)` method that sets `Messaging.messaging().apnsToken = deviceToken` and then posts to `NotificationCenter.default` for Capacitor's `ApplicationDelegateProxy` to receive the token. Add `application(_:didFailToRegisterForRemoteNotificationsWithError:)` for error logging. Preserve all existing Capacitor delegate behavior.

3. Run `npx cap sync ios` to verify sync doesn't revert `Package.swift` changes. If it does, document the alternative (Xcode Package Dependencies UI modifying `.xcodeproj` instead). Verify the Xcode project builds with Firebase imports on simulator target.

4. Document in task summary the manual prerequisites for real push: (a) create Firebase project in Firebase Console, (b) generate APNs key in Apple Developer portal and upload to Firebase Console → Cloud Messaging → APNs authentication, (c) download `GoogleService-Info.plist` and place at `apps/mobile/ios/App/App/GoogleService-Info.plist`, (d) enable Push Notifications capability in Xcode → Signing & Capabilities.

## Must-Haves

- [ ] Firebase iOS SDK (FirebaseCore, FirebaseMessaging) added to SPM Package.swift
- [ ] AppDelegate calls `FirebaseApp.configure()` in didFinishLaunchingWithOptions
- [ ] AppDelegate forwards APNs token to Firebase Messaging SDK
- [ ] AppDelegate preserves existing Capacitor proxy forwarding
- [ ] `npx cap sync ios` doesn't break the Firebase integration
- [ ] Manual prerequisites documented clearly

## Verification

- `npx cap sync ios` completes without errors
- Xcode project opens and builds for simulator without compile errors (Firebase gracefully handles missing GoogleService-Info.plist in debug)
- On simulator: app launches without crash
- On real device with Firebase configured: Firebase initializes, APNs token forwarded to FCM

## Observability Impact

- Signals added/changed: Firebase SDK produces console logs on iOS (initialization status, token registration). `didFailToRegisterForRemoteNotificationsWithError` error is logged.
- How a future agent inspects this: Xcode console shows Firebase initialization. Missing GoogleService-Info.plist triggers clear Firebase error log.
- Failure state exposed: Missing plist → Firebase logs error but app doesn't crash. Invalid APNs key → didFailToRegister called with clear error.

## Inputs

- `apps/mobile/ios/App/App/AppDelegate.swift` — existing default Capacitor AppDelegate
- `apps/mobile/ios/App/CapApp-SPM/Package.swift` — existing SPM config with only capacitor-swift-pm
- Research: Capacitor 8 uses SPM, Firebase SDK >=11.8.0, add FirebaseCore + FirebaseMessaging products

## Expected Output

- `apps/mobile/ios/App/App/AppDelegate.swift` — updated with Firebase initialization and APNs token forwarding
- `apps/mobile/ios/App/CapApp-SPM/Package.swift` — updated with firebase-ios-sdk dependency
