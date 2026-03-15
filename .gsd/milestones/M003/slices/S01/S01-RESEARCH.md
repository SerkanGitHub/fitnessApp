# S01: Push & SMS Notifications with Scheduled Reminders — Research

**Date:** 2026-03-12

## Summary

S01 spans four distinct integration surfaces: (1) server-side push notification delivery via Firebase Admin SDK, (2) native iOS push token registration via `@capacitor/push-notifications` + Firebase, (3) SMS notification delivery via Twilio Programmable SMS (extending the existing Twilio wrapper), and (4) scheduled reminder jobs via pg-boss (PostgreSQL-backed job queue). The slice also requires a new `notifications` table, a `pushToken` column on customers, a push token registration API endpoint, and notification trigger hooks in the appointment service layer.

The highest risk is the **native iOS push setup** — it requires modifying `AppDelegate.swift` to forward APNs tokens to Firebase, adding the Firebase iOS SDK via Swift Package Manager to `CapApp-SPM/Package.swift`, placing `GoogleService-Info.plist` in the Xcode project, and enabling the Push Notifications capability in Xcode. All of these are manual/native steps that can only be fully verified on a real device, not the iOS simulator (which doesn't support push). The second risk area is **pg-boss integration** — it creates its own PostgreSQL tables on first start and needs a separate connection configuration to avoid exhausting the Drizzle connection pool. It must start in `hooks.server.ts` alongside the SvelteKit server and stop gracefully on shutdown.

The existing codebase provides strong foundations: the Twilio raw-fetch wrapper pattern (dev bypass, timeout, Basic auth) is directly reusable for Programmable SMS. The service layer pattern (`(db, tenantId, ...)` pure functions) applies to the notification service. The `tenantDb()` wrapper handles the new notifications table. The mobile `auth.ts` Preferences persistence pattern can be extended for push token caching. The `mobileFetch` wrapper handles the push token registration API call. The appointment service's `createAppointment`, `rescheduleAppointment`, and `cancelAppointment` functions are the hook points where notification triggers should fire.

## Recommendation

**Approach: Bottom-up infrastructure first, then integration hooks, then native mobile, then i18n.**

1. **Schema + pg-boss setup first** — Add `notifications` table, `pushToken` column on customers. Install `pg-boss` and `firebase-admin`. Wire pg-boss startup/shutdown in `hooks.server.ts`. This is the foundation everything else depends on.
2. **Notification service layer second** — Build `sendPushNotification()`, `sendSms()`, `scheduleReminder()` functions following the existing service pattern. Include dev-mode bypass (D083). Wire Twilio Programmable SMS (different API endpoint than Verify, same credentials).
3. **Appointment hooks third** — Add fire-and-forget notification triggers in `createAppointment`, `rescheduleAppointment`, `cancelAppointment`. Schedule 24h and 1h reminders via pg-boss `sendAfter()` with absolute timestamps. Cancel scheduled reminders on appointment cancel/reschedule.
4. **Push token registration endpoint + native iOS setup fourth** — `POST /api/push/register` endpoint. Modify `AppDelegate.swift` for Firebase + APNs. Add Firebase iOS SDK to SPM. Create `apps/mobile/src/lib/push.ts` for Capacitor push registration.
5. **Stylist notification** — Staff table doesn't have push tokens (stylists use the web admin). For R026, send push to the staff member if they have a token (future), otherwise store as in-app notification in the `notifications` table for the admin dashboard to display.
6. **i18n last** — Add all notification-related keys to all 5 mobile locales (de, en, es, fr, it) and 2 web locales (de, en).

## Don't Hand-Roll

| Problem | Existing Solution | Why Use It |
|---------|------------------|------------|
| Push notifications (iOS + Android) | `@capacitor/push-notifications` + Firebase Cloud Messaging | Native Capacitor plugin handles APNs/FCM registration. Firebase Admin SDK sends from server. One sender for both platforms. |
| Job scheduling for reminders | `pg-boss` (PostgreSQL-backed job queue) | Uses the existing PostgreSQL instance. `sendAfter()` supports absolute Date/ISO timestamps — perfect for "send reminder 24h before appointment". Retries, dead-letter, graceful shutdown built in. |
| SMS delivery | Twilio Programmable SMS API (raw fetch, same as existing OTP pattern) | Already have the raw-fetch wrapper with dev bypass in `twilio.ts` (D066, D071). Programmable SMS uses a different endpoint (`Messages.json`) but same auth. Extend, don't replace. |
| Server-side push sending | `firebase-admin` Node.js SDK | `admin.messaging().send()` handles both iOS (APNs) and Android (FCM) from a single API call. Supports notification + data payloads. Error codes identify stale/invalid tokens for cleanup. |
| Firebase iOS SDK (SPM) | `firebase-ios-sdk` via Swift Package Manager | Capacitor 8 uses SPM. Add `firebase-ios-sdk` to `CapApp-SPM/Package.swift` with `FirebaseMessaging` product. Official Capacitor docs confirm this approach. |

## Existing Code and Patterns

- `apps/web/src/lib/server/auth/twilio.ts` — Raw fetch Twilio wrapper with dev bypass, 5s timeout, Basic auth. **Extend** with a new `sendSms(phone, body)` function that calls `https://api.twilio.com/2010-04-01/Accounts/{SID}/Messages.json` instead of the Verify endpoint. Same auth pattern, same dev bypass, same timeout. Uses `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and a new `TWILIO_FROM_NUMBER` env var for the sender number.
- `apps/web/src/lib/server/appointments/index.ts` — `createAppointment()`, `rescheduleAppointment()`, `cancelAppointment()` are the hook points. Each returns the created/updated appointment row. Notification triggers should be fire-and-forget calls after the DB transaction completes (D084). **Do not** put notification logic inside the transaction — notification failures must not roll back bookings.
- `apps/web/src/lib/server/ai/tools.ts` — `handleCreateAppointment()` (line ~113) calls `createAppointment()` and enriches with staff/service names. This is where booking confirmation notifications should trigger after successful creation. Also `handleRescheduleAppointment()` and `handleCancelAppointment()`.
- `packages/db/src/schema/customers.ts` — Customer table with `phone`, `deviceToken` (auth token), `preferredStaffId`, `preferredServiceId`, `locale`. **Add** `pushToken text()` column for FCM token storage (separate from `deviceToken` which is the auth UUID). The customer's `locale` can be used to select the right notification language.
- `packages/db/src/tenant.ts` — `tenantDb()` wrapper with query/insert/update/delete. **Reuse** for the new `notifications` table.
- `packages/db/src/client.ts` — Singleton `getDb()` using `globalThis.__db` guard. pg-boss needs its own connection — do **not** share the same `postgres.js` pool. Create a separate pg-boss connection string or use `new PgBoss({ connectionString: DATABASE_URL })` which creates its own internal pool.
- `apps/web/src/hooks.server.ts` — Current hooks: CORS, tenant extraction, paraglide. **Add** a new hook or initialization block for pg-boss startup. pg-boss `start()` is async and creates tables on first run. The `sequence()` pattern can include an init hook that runs once.
- `apps/mobile/src/lib/auth.ts` — Capacitor Preferences persistence for device token and customer profile. **Follow this pattern** for push token persistence (save FCM token to Preferences and also send to server).
- `apps/mobile/src/lib/api.ts` — `mobileFetch()` with tenant ID and device token injection. **Reuse** for the `POST /api/push/register` call.
- `apps/mobile/src/routes/+layout.svelte` — Auth gate and context setup. Push notification registration should happen **after** authentication succeeds, inside the `handleAuthenticated()` callback or in a reactive effect.
- `apps/mobile/ios/App/App/AppDelegate.swift` — Default Capacitor AppDelegate. **Must modify** to import `FirebaseCore`/`FirebaseMessaging`, call `FirebaseApp.configure()` in `didFinishLaunchingWithOptions`, and forward APNs tokens to Firebase in `didRegisterForRemoteNotificationsWithDeviceToken`.
- `apps/mobile/ios/App/CapApp-SPM/Package.swift` — Currently has only `capacitor-swift-pm` dependency. **Add** `firebase-ios-sdk` package (from `https://github.com/firebase/firebase-ios-sdk`, version `>=11.8.0`) and include `FirebaseCore` and `FirebaseMessaging` products in the target dependencies.
- `packages/db/src/schema/staff.ts` — Staff table has `phone` and `email` but no push token. For R026 (stylist notification), store notifications in the `notifications` table for admin dashboard consumption. A staff `pushToken` column can be added later if staff get a mobile app.
- `packages/db/src/schema/appointments.ts` — Appointment status enum includes `no_show`. The `customerId` FK links to the customer who should receive notifications.

## Constraints

- **Firebase project is a manual prerequisite** — User must create a Firebase project, enable Cloud Messaging, download `GoogleService-Info.plist` (iOS) and `google-services.json` (Android, for S04). These cannot be generated programmatically by the agent. This blocks real push notification testing.
- **APNs key is a manual prerequisite** — User must create an APNs key in the Apple Developer portal and upload it to Firebase Console. Without this, iOS push won't work even with a correct code setup.
- **Push notifications don't work on iOS simulator** — APNs requires a real device. Token registration can be tested in simulator (it will fire `registrationError`), but actual delivery requires a physical iOS device.
- **pg-boss creates ~10 tables on first `start()`** — Tables are created in the `pgboss` schema by default. The `DATABASE_URL` user must have `CREATE TABLE` and `CREATE SCHEMA` permissions. This is a one-time operation.
- **pg-boss needs its own connection pool** — Default `max` is 20. Combined with Drizzle's pool (default 10 via postgres.js), total connections must stay under PostgreSQL's `max_connections` (default 100). Recommend `max: 5` for pg-boss since job volume is low.
- **Twilio Programmable SMS uses a different API than Verify** — Verify: `POST /v2/Services/{SID}/Verifications`. SMS: `POST /2010-04-01/Accounts/{SID}/Messages.json`. Same Basic auth (`accountSid:authToken`). New env var needed: `TWILIO_FROM_NUMBER` (the Twilio phone number to send from).
- **SvelteKit node adapter required** — pg-boss requires a persistent Node.js process. Cannot run in serverless/edge. The web app already uses `@sveltejs/adapter-node` (confirmed in deps). This is fine.
- **Notification body must be localized** — Customer `locale` column exists. Notification text should use the customer's locale, not the server's. Paraglide messages can be called server-side with locale parameter, or notification templates can be simple key-value lookups.
- **5 mobile locales + 2 web locales** — Mobile: de, en, es, fr, it. Web: de, en. All notification-related i18n keys must be added to all applicable locale files.
- **Reminder scheduling uses absolute timestamps** — pg-boss `sendAfter()` accepts a `Date` object or ISO string. Calculate `appointmentStartTime - 24h` and `appointmentStartTime - 1h` for the two reminders. No timezone math needed — store and compute in UTC (appointment `startTime` is already `timestamptz`).
- **Capacitor 8 + SPM** — iOS dependencies added via Swift Package Manager, not CocoaPods. The `CapApp-SPM/Package.swift` file is marked "DO NOT MODIFY - managed by Capacitor CLI commands" but Firebase must be added here or via Xcode Package Dependencies tab.
- **CORS headers** — The `hooks.server.ts` CORS handler already allows `x-device-token` in `Access-Control-Allow-Headers`. No change needed for the push register endpoint.

## Common Pitfalls

- **Push token rotation** — FCM/APNs tokens can change on app reinstall, OS update, or Firebase SDK update. The mobile app must send the token on every `registration` event (every app launch), not just first time. The server must upsert (overwrite) the stored token. If the old token is used, Firebase returns `messaging/registration-token-not-registered` — handle this gracefully.
- **Notification triggers must be fire-and-forget** — Per D084, notification failure must never fail the appointment operation. Use `Promise.resolve().then(() => sendNotification(...)).catch(console.error)` or similar pattern. Do not `await` notification sending inside the appointment transaction.
- **pg-boss `start()` is async and slow on first run** — First `start()` creates schema/tables, which takes a few seconds. Subsequent starts are fast. Don't block the entire SvelteKit server startup on it — start pg-boss in the background and let it resolve. Workers can be registered after `start()` resolves.
- **pg-boss job deduplication** — If a booking is rescheduled, the old reminder jobs must be cancelled and new ones scheduled. pg-boss supports `cancel(jobId)`. Store the reminder job IDs on the notification row or derive a unique `key` from `appointment-{id}-reminder-{24h|1h}` to enable cancellation.
- **AppDelegate.swift Firebase initialization order** — `FirebaseApp.configure()` must be called before any Firebase service is used. Call it early in `didFinishLaunchingWithOptions`, before the `return true`. The Capacitor notification forwarding methods (`didRegisterForRemoteNotificationsWithDeviceToken`, `didFailToRegisterForRemoteNotificationsWithError`) must post to the Capacitor notification center, not consume the token silently.
- **SPM Package.swift modification** — The file says "DO NOT MODIFY - managed by Capacitor CLI" but Capacitor CLI doesn't add Firebase automatically. The recommended Capacitor approach is to add Firebase via Xcode's Package Dependencies UI, which modifies the `.xcodeproj` file, not `Package.swift`. An alternative is to edit `Package.swift` directly. Either way, test that `npx cap sync` doesn't revert the change.
- **Twilio SMS sender number** — Programmable SMS requires a `From` number (a Twilio phone number, not a Verify Service SID). The user must purchase a Twilio phone number with SMS capability. In dev mode, bypass the entire call.
- **Reminder for past appointments** — If a booking is made less than 24h from now, the 24h reminder should be skipped (it's in the past). Only schedule reminders where `reminderTime > now`.

## Open Risks

- **Firebase project and APNs key are manual prerequisites** — Cannot be automated. Blocks real push testing. Mitigation: code can be fully written and dev-bypassed (D083) without Firebase credentials. Push delivery is verified on real device once credentials exist.
- **SPM Firebase dependency may conflict with Capacitor CLI** — The `Package.swift` is marked as Capacitor-managed. Adding Firebase may be overwritten by `npx cap sync`. Mitigation: Capacitor docs explicitly cover this scenario. If `Package.swift` is problematic, use Xcode Package Dependencies instead (modifies `.xcodeproj`, not `Package.swift`).
- **pg-boss schema creation permissions** — If the database user lacks `CREATE SCHEMA` permission, pg-boss `start()` will fail. Mitigation: The seed script already creates tables, so the DB user likely has sufficient permissions. Verify with a test `start()` early.
- **SMS delivery costs** — Twilio SMS costs ~$0.0079/message (US) to ~$0.08/message (international). For reminders (2 per appointment), costs can add up. This is a business decision, not a technical blocker. The code supports it; billing is the user's concern.
- **Stylist notification delivery channel (R026)** — Staff don't have a mobile app or push tokens. R026 says "push notification or in-dashboard alert." For S01, store stylist notifications in the `notifications` table and surface them in the admin dashboard. Real push to stylists requires them to have a mobile app (out of scope).
- **Notification localization quality** — Server-side notification text must be generated in the customer's locale. If the customer has no locale set (null), fall back to German (base locale per AGENTS.md). This needs careful handling in the notification service.

## Skills Discovered

| Technology | Skill | Status |
|------------|-------|--------|
| Capacitor Push Notifications | `cap-go/capgo-skills@capacitor-push-notifications` (76 installs) | available — directly relevant to Capacitor push setup with Firebase |
| Capacitor Push Notifications | `dpearson2699/swift-ios-skills@push-notifications` (173 installs) | available — iOS-specific push notification setup, higher installs but Swift-focused |
| Twilio SMS | `sickn33/antigravity-awesome-skills@twilio-communications` (366 installs) | available — covers Twilio Programmable SMS patterns |
| pg-boss | `omer-metin/skills-for-antigravity@pg-boss` (16 installs) | available — low install count but directly relevant |
| Frontend Design | `frontend-design` | installed — for notification UI components if needed |

**Recommended installs (user decision):**
- `npx skills add cap-go/capgo-skills@capacitor-push-notifications` — directly relevant to Capacitor push notification setup with Firebase, covers the native iOS/Android configuration
- `npx skills add sickn33/antigravity-awesome-skills@twilio-communications` — high install count, covers Programmable SMS patterns beyond the basic OTP we already have

## Sources

- pg-boss API: `sendAfter()` for deferred job scheduling with Date/ISO timestamps, `schedule()` for cron-based recurring jobs, `work()` for job handlers, `createQueue()` for queue configuration with retry limits (source: [pg-boss documentation via Context7](/timgit/pg-boss))
- Capacitor Push Notifications: `PushNotifications.register()`, `addListener('registration')` for token, `addListener('pushNotificationReceived')` for foreground, `addListener('pushNotificationActionPerformed')` for tap handling, `createChannel()` for Android 8+ (source: [Capacitor docs via Context7](/ionic-team/capacitor-docs))
- Firebase iOS setup with Capacitor: `AppDelegate.swift` must import `FirebaseCore`/`FirebaseMessaging`, call `FirebaseApp.configure()`, forward APNs tokens via `Messaging.messaging().apnsToken = deviceToken`. Firebase SDK added via Xcode Package Dependencies or SPM `Package.swift` (source: [Capacitor Firebase Push Guide via Context7](/ionic-team/capacitor-docs))
- Firebase Admin SDK: `admin.messaging().send({ token, notification, data, android, apns })` for single device, `sendEach()` for batch. Error codes `messaging/invalid-registration-token` and `messaging/registration-token-not-registered` identify stale tokens (source: [firebase-admin-node via Context7](/firebase/firebase-admin-node))
- Twilio Programmable SMS API: `POST https://api.twilio.com/2010-04-01/Accounts/{SID}/Messages.json` with form-encoded `To`, `From`, `Body` fields and Basic auth (source: [Twilio API Documentation](https://www.twilio.com/docs/messaging/api/message-resource))
