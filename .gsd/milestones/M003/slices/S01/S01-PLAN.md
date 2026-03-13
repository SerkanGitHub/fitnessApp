# S01: Push & SMS Notifications with Scheduled Reminders

**Goal:** Operational notification infrastructure — push (FCM), SMS (Twilio), and scheduled reminders (pg-boss) — integrated into the appointment lifecycle, with native iOS push registration via Capacitor.

**Demo:** A customer who books an appointment via chat receives a push notification and SMS confirmation on their real device. A stylist sees a notification record for new bookings in the notifications table (admin dashboard display is S04 polish). Scheduled reminders fire 24h and 1h before appointments via pg-boss. All notification delivery has dev-mode bypass (D083).

## Must-Haves

- `notifications` table in DB schema with type, channel, status, scheduledAt, sentAt, body, appointmentId
- `pushToken` column on customers table for FCM token storage (separate from `deviceToken`)
- pg-boss instance starts in `hooks.server.ts`, stops on shutdown, uses separate connection pool (max:5)
- pg-boss job handlers for `appointment-reminder-24h`, `appointment-reminder-1h`, and `booking-confirmation` queues
- Firebase Admin SDK wrapper with dev-mode bypass for `sendPushNotification()`
- Twilio Programmable SMS via extended `twilio.ts` with `sendSms(phone, body)` function
- Notification service layer: `sendPushNotification()`, `sendSms()`, `scheduleReminder()`, `cancelReminders()`
- Fire-and-forget notification triggers in `createAppointment`, `rescheduleAppointment`, `cancelAppointment` (D084)
- Stylist notification stored in `notifications` table on new booking (R026)
- `POST /api/push/register` endpoint for mobile push token registration
- Capacitor push notification registration in `apps/mobile/src/lib/push.ts`
- Native iOS Firebase setup: `AppDelegate.swift` modified, Firebase iOS SDK added via SPM
- Reminder scheduling uses absolute timestamps; reminders in the past are skipped
- On reschedule: old reminders cancelled, new ones scheduled
- On cancel: all reminders cancelled
- All notification body text localized using customer locale (fallback: `de`)
- i18n keys added to all 5 mobile locales and 2 web locales

## Proof Level

- This slice proves: integration (server-side notification delivery, job scheduling, mobile push registration)
- Real runtime required: yes — pg-boss requires live PostgreSQL; push token registration requires Capacitor runtime
- Human/UAT required: yes — real push notification delivery requires a physical iOS device with Firebase configured (manual prerequisites: Firebase project, APNs key, GoogleService-Info.plist)

## Verification

- `pnpm test --filter @repo/db` — 182+ existing tests pass (no regressions) plus new notification scheduling tests
- `packages/db/src/__tests__/notification-layer.test.ts` — Tests for notification record creation, reminder scheduling logic, reminder cancellation on appointment cancel/reschedule, past-reminder skip, localized body generation
- `packages/db/src/__tests__/pg-boss-integration.test.ts` — Tests for pg-boss start/stop lifecycle, job scheduling with `sendAfter`, job handler execution, job cancellation
- Manual: `POST /api/push/register` with device token returns 200 and persists pushToken on customer row
- Manual: Creating an appointment via chat triggers notification records in DB (push + SMS for customer, in-app for stylist)
- Manual: Dev-mode console logs show `[notifications] DEV BYPASS: push to customer ...` and `[notifications] DEV BYPASS: SMS to ...`

## Observability / Diagnostics

- Runtime signals: `[notifications]` prefixed structured console logs for every send/schedule/cancel operation. `[pg-boss]` prefixed logs for lifecycle events (start, stop, error). All logs include tenantId and appointmentId for correlation.
- Inspection surfaces: `notifications` table is the primary inspection surface — query by appointmentId, customerId, or status to see full notification history. pg-boss `pgboss.job` table shows scheduled/completed/failed jobs.
- Failure visibility: Notification records have `status` field (`pending`, `sent`, `failed`, `cancelled`). Failed notifications store error in a `failureReason` column. pg-boss dead-letter queue captures failed reminder jobs with error details.
- Redaction constraints: Customer phone numbers are masked in logs (`***1234`). Push tokens are never logged. Notification body text may contain customer names — acceptable for server-side logs.

## Integration Closure

- Upstream surfaces consumed:
  - `packages/db/src/schema/customers.ts` — customer identity (phone, locale, id)
  - `apps/web/src/lib/server/appointments/index.ts` — appointment create/reschedule/cancel functions (hook points)
  - `apps/web/src/lib/server/auth/twilio.ts` — existing Twilio raw-fetch pattern (extended for SMS)
  - `apps/web/src/lib/server/ai/tools.ts` — tool executor where notifications trigger after booking actions
  - `apps/mobile/src/lib/auth.ts` — Preferences persistence pattern (reused for push token caching)
  - `apps/mobile/src/lib/api.ts` — `mobileFetch` wrapper for push token registration API call
  - `apps/mobile/src/routes/+layout.svelte` — auth gate callback where push registration initiates

- New wiring introduced in this slice:
  - pg-boss lifecycle in `hooks.server.ts` (new runtime dependency alongside SvelteKit)
  - Notification trigger side-effects in AI tool executor (`tools.ts`)
  - Push token registration endpoint (`POST /api/push/register`)
  - Native iOS Firebase SDK integration (`AppDelegate.swift`, `Package.swift`)
  - Capacitor push registration module (`apps/mobile/src/lib/push.ts`)

- What remains before the milestone is truly usable end-to-end:
  - S02: Payment confirmation notifications (uses this slice's notification service)
  - S03: No-show escalation notifications (uses this slice's notification service)
  - S04: Android push setup (google-services.json), admin dashboard notification display
  - Firebase project creation, APNs key upload, GoogleService-Info.plist placement (manual prerequisites — code is ready, credentials are user-provided)

## Tasks

- [x] **T01: Schema, pg-boss setup, and notification test scaffolding** `est:2h`
  - Why: Foundation for everything else — the notifications table, pushToken column, pg-boss lifecycle, and test files that define the acceptance criteria for the slice.
  - Files: `packages/db/src/schema/notifications.ts`, `packages/db/src/schema/customers.ts`, `packages/db/src/schema/index.ts`, `packages/db/src/schema/relations.ts`, `packages/db/src/__tests__/setup.ts`, `packages/db/src/__tests__/notification-layer.test.ts`, `packages/db/src/__tests__/pg-boss-integration.test.ts`, `apps/web/package.json`, `apps/web/src/lib/server/jobs/boss.ts`, `apps/web/src/hooks.server.ts`
  - Do: (1) Add `pushToken` text column to customers table. (2) Create `notifications` table with id, tenantId, customerId, staffId, appointmentId, type (booking_confirmation, reminder_24h, reminder_1h, reschedule, cancellation, new_booking_staff), channel (push, sms, in_app), status (pending, sent, failed, cancelled), body, failureReason, scheduledAt, sentAt, createdAt. (3) Update schema barrel and relations. (4) Install `pg-boss` and `firebase-admin` in apps/web. (5) Create `boss.ts` with singleton pg-boss instance using `DATABASE_URL`, `max:5` connections, `schema:'pgboss'`. Export `getBoss()`, `startBoss()`, `stopBoss()`. (6) Wire pg-boss startup in `hooks.server.ts` using a `handleInit` hook that runs once. (7) Update test setup.ts to include `notifications` in TRUNCATE. (8) Create test files with initial failing tests for notification CRUD and pg-boss job scheduling. (9) Run `pnpm --filter @repo/db db:push` to sync schema.
  - Verify: `pnpm test --filter @repo/db` — existing 182 tests pass, new notification tests exist (some may fail, they define acceptance for T02/T03)
  - Done when: Schema is migrated, pg-boss starts in hooks.server.ts without errors, test files exist with meaningful assertions

- [ ] **T02: Notification service layer — push, SMS, and scheduling functions** `est:2h`
  - Why: The core notification logic that all downstream consumers depend on — sending push via FCM, SMS via Twilio, scheduling reminders via pg-boss, and cancelling reminders.
  - Files: `apps/web/src/lib/server/notifications/index.ts`, `apps/web/src/lib/server/notifications/push.ts`, `apps/web/src/lib/server/notifications/sms.ts`, `apps/web/src/lib/server/notifications/templates.ts`, `apps/web/src/lib/server/auth/twilio.ts`, `apps/web/src/lib/server/jobs/handlers.ts`
  - Do: (1) Create `push.ts` — Firebase Admin SDK wrapper with dev-mode bypass (D083). `initFirebase()` called lazily. `sendPush(token, title, body, data?)` returns success/failure. Dev mode logs `[notifications] DEV BYPASS: push to ***token`. Handles `messaging/registration-token-not-registered` by returning a stale-token signal. (2) Create `sms.ts` — extend Twilio pattern from `twilio.ts`. New `sendSms(phone, body)` function using `POST /2010-04-01/Accounts/{SID}/Messages.json` with same Basic auth, 5s timeout, dev bypass. Uses new `TWILIO_FROM_NUMBER` env var. (3) Create `templates.ts` — notification body templates per type and locale. Uses customer locale with `de` fallback. Templates are simple string interpolation (service name, staff name, date/time). (4) Create `index.ts` — orchestration layer. `notifyBookingConfirmation(db, tenantId, appointment, customer, staff, service)` creates notification records and dispatches push+SMS. `notifyStaffNewBooking(db, tenantId, appointment, staff, service, customer)` creates in-app notification for staff. `scheduleReminders(db, tenantId, appointment, customer)` uses pg-boss `sendAfter()` with absolute timestamps. `cancelReminders(db, tenantId, appointmentId)` cancels pending reminder jobs. Skip reminders where time < now. (5) Create `handlers.ts` — pg-boss job handlers for `appointment-reminder-24h` and `appointment-reminder-1h` queues. Each handler loads appointment+customer from DB, checks appointment not cancelled, then dispatches push+SMS. (6) Register handlers in `boss.ts` after start.
  - Verify: `pnpm test --filter @repo/db` — notification layer tests pass (record creation, scheduling, cancellation, past-reminder skip, localization)
  - Done when: All notification service functions work, pg-boss handlers registered, dev-mode bypass logs correctly, notification records persisted in DB

- [ ] **T03: Wire notification triggers into appointment lifecycle and AI tools** `est:1h30m`
  - Why: Connects the notification service to the actual booking flow — appointment create/reschedule/cancel in the AI tool executor triggers notifications as fire-and-forget side effects (D084).
  - Files: `apps/web/src/lib/server/ai/tools.ts`, `apps/web/src/lib/server/appointments/index.ts`
  - Do: (1) In `handleCreateAppointment()` in tools.ts, after successful appointment creation, fire-and-forget call to `notifyBookingConfirmation()` and `notifyStaffNewBooking()` and `scheduleReminders()`. Use `Promise.resolve().then(() => ...).catch(console.error)` pattern — notification failure must never fail the booking (D084). (2) In `handleRescheduleAppointment()`, fire-and-forget `cancelReminders()` for old appointment, then `notifyBookingConfirmation()` (with reschedule type) and `scheduleReminders()` for new appointment. (3) In `handleCancelAppointment()`, fire-and-forget `cancelReminders()` and send cancellation notification to customer. (4) Load customer from DB in each handler to get locale and pushToken for notification dispatch.
  - Verify: Manual — create an appointment via chat, verify notification records appear in `notifications` table. Reschedule — verify old reminders cancelled, new ones created. Cancel — verify reminders cancelled, cancellation notification created. Console shows `[notifications] DEV BYPASS` logs. `pnpm test --filter @repo/db` — all tests still pass.
  - Done when: Every appointment mutation via chat creates the correct notification records and scheduled reminders, with no impact on booking success/failure

- [ ] **T04: Push token registration endpoint and Capacitor push module** `est:1h30m`
  - Why: Mobile app needs to register its FCM push token with the server, and the native Capacitor push notification plugin needs initialization and token forwarding.
  - Files: `apps/web/src/routes/api/push/register/+server.ts`, `apps/mobile/src/lib/push.ts`, `apps/mobile/src/routes/+layout.svelte`, `apps/mobile/package.json`
  - Do: (1) Create `POST /api/push/register` endpoint. Validates `x-device-token` header (customer auth). Accepts `{ token: string }` body. Upserts `pushToken` on the customer row. Returns `{ data: { registered: true } }`. (2) Install `@capacitor/push-notifications` in mobile app. (3) Create `apps/mobile/src/lib/push.ts` — `initPushNotifications(tenantId, deviceToken)` function. Calls `PushNotifications.requestPermissions()`, then `register()`. Listens for `registration` event → sends token to `/api/push/register` via `mobileFetch`. Listens for `registrationError` → logs error. Listens for `pushNotificationReceived` (foreground) → could show toast (basic handling). Listens for `pushNotificationActionPerformed` (tap) → could navigate (basic handling). Saves FCM token to Preferences. (4) Call `initPushNotifications()` in `+layout.svelte` after `handleAuthenticated()` callback and also on app launch if already authenticated.
  - Verify: Manual on iOS simulator — `registrationError` fires (expected, simulator doesn't support push). On real device — `registration` event fires, token sent to server, `pushToken` column populated on customer row. `pnpm test --filter @repo/db` — all tests pass.
  - Done when: Push token registration round-trip works (mobile → API → DB), push module handles all lifecycle events

- [ ] **T05: Native iOS Firebase setup — AppDelegate, SPM, and Xcode configuration** `est:1h`
  - Why: iOS push notifications require Firebase SDK integration at the native level — AppDelegate must initialize Firebase and forward APNs tokens. This is the highest-risk native work in the slice.
  - Files: `apps/mobile/ios/App/App/AppDelegate.swift`, `apps/mobile/ios/App/CapApp-SPM/Package.swift`
  - Do: (1) Modify `AppDelegate.swift` — import `FirebaseCore` and `FirebaseMessaging`. Call `FirebaseApp.configure()` in `didFinishLaunchingWithOptions` before `return true`. Add `didRegisterForRemoteNotificationsWithDeviceToken` method to forward APNs token to Firebase: `Messaging.messaging().apnsToken = deviceToken`. Keep existing Capacitor notification center forwarding. (2) Add Firebase iOS SDK to `Package.swift` — add `.package(url: "https://github.com/firebase/firebase-ios-sdk", from: "11.8.0")` to dependencies. Add `.product(name: "FirebaseCore", package: "firebase-ios-sdk")` and `.product(name: "FirebaseMessaging", package: "firebase-ios-sdk")` to target dependencies. (3) Document in the task summary: user must place `GoogleService-Info.plist` in `apps/mobile/ios/App/App/` and enable Push Notifications capability in Xcode before real push works. (4) Verify `npx cap sync` doesn't revert `Package.swift` changes — if it does, document the Xcode Package Dependencies alternative.
  - Verify: `npx cap sync ios` completes without errors. Xcode project builds with Firebase imports. On simulator — app launches without crash. On real device — Firebase initializes, APNs token forwarded.
  - Done when: Firebase SDK integrated at native level, AppDelegate forwards APNs tokens, build succeeds

- [ ] **T06: i18n — Add notification keys to all 5 mobile locales (de, en, es, fr, it)** `est:45m`
  - Why: Notification body text and any push-related UI strings must be available in all supported mobile locales. Base locale is de (source of truth per AGENTS.md).
  - Files: `apps/mobile/messages/de.json`, `apps/mobile/messages/en.json`, `apps/mobile/messages/es.json`, `apps/mobile/messages/fr.json`, `apps/mobile/messages/it.json`
  - Do: (1) Add notification template keys to `de.json` first: `notification_booking_confirmed_title`, `notification_booking_confirmed_body` (with `{serviceName}`, `{staffName}`, `{date}`, `{time}` params), `notification_reminder_24h_title`, `notification_reminder_24h_body`, `notification_reminder_1h_title`, `notification_reminder_1h_body`, `notification_cancelled_title`, `notification_cancelled_body`, `notification_rescheduled_title`, `notification_rescheduled_body`, `push_permission_title`, `push_permission_description`. (2) Translate to en, es, fr, it with context-aware translations. (3) Verify all files have identical key sets.
  - Verify: `cd apps/mobile/messages && for file in *.json; do echo -n "$file: " && jq 'keys | length' "$file"; done` — all counts match. `pnpm paraglide:compile` succeeds.
  - Done when: All 5 locale files synchronized with notification keys, translations are contextually accurate

- [ ] **T07: i18n — Add notification keys to 2 web locales (de, en)** `est:30m`
  - Why: Server-side notification templates and any admin notification UI use web locale files. Staff notification text needs web locales.
  - Files: `apps/web/messages/de.json`, `apps/web/messages/en.json`
  - Do: (1) Add server-side notification template keys to `de.json`: `notification_booking_confirmed_body`, `notification_reminder_24h_body`, `notification_reminder_1h_body`, `notification_cancelled_body`, `notification_rescheduled_body`, `notification_staff_new_booking_body` (with `{customerName}`, `{serviceName}`, `{date}`, `{time}` params). (2) Translate to en. (3) Wire templates.ts to use these keys for notification body generation (or verify templates.ts already uses simple interpolation matching these keys).
  - Verify: Key counts match between de.json and en.json. `pnpm paraglide:compile` succeeds (or build succeeds).
  - Done when: Web locale files have all notification keys, server-side notification templates use localized strings

## Files Likely Touched

- `packages/db/src/schema/notifications.ts` (new)
- `packages/db/src/schema/customers.ts` (add pushToken column)
- `packages/db/src/schema/index.ts` (re-export notifications)
- `packages/db/src/schema/relations.ts` (add notification relations)
- `packages/db/src/__tests__/setup.ts` (add notifications to TRUNCATE)
- `packages/db/src/__tests__/notification-layer.test.ts` (new)
- `packages/db/src/__tests__/pg-boss-integration.test.ts` (new)
- `apps/web/package.json` (add pg-boss, firebase-admin)
- `apps/web/src/hooks.server.ts` (pg-boss lifecycle)
- `apps/web/src/lib/server/notifications/index.ts` (new)
- `apps/web/src/lib/server/notifications/push.ts` (new)
- `apps/web/src/lib/server/notifications/sms.ts` (new)
- `apps/web/src/lib/server/notifications/templates.ts` (new)
- `apps/web/src/lib/server/auth/twilio.ts` (extend with sendSms)
- `apps/web/src/lib/server/jobs/boss.ts` (new)
- `apps/web/src/lib/server/jobs/handlers.ts` (new)
- `apps/web/src/lib/server/ai/tools.ts` (notification triggers)
- `apps/web/src/routes/api/push/register/+server.ts` (new)
- `apps/mobile/src/lib/push.ts` (new)
- `apps/mobile/src/routes/+layout.svelte` (push init)
- `apps/mobile/package.json` (add @capacitor/push-notifications)
- `apps/mobile/ios/App/App/AppDelegate.swift` (Firebase init)
- `apps/mobile/ios/App/CapApp-SPM/Package.swift` (Firebase SPM dep)
- `apps/mobile/messages/de.json`, `en.json`, `es.json`, `fr.json`, `it.json`
- `apps/web/messages/de.json`, `en.json`
