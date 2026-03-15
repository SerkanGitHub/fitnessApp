# S01: Push & SMS Notifications with Scheduled Reminders

**Goal:** Operational notification infrastructure — push (FCM), SMS (Twilio), and scheduled reminders (pg-boss) — integrated into the appointment lifecycle, with native iOS push registration via Capacitor.

**Demo:** A customer who books an appointment via chat receives a push notification and SMS confirmation on their real device. A stylist sees a notification record for new bookings in the notifications table. Scheduled reminders fire 24h and 1h before appointments via pg-boss. All notification delivery has dev-mode bypass (D083).

## Must-Haves

- `notifications` table in DB schema with type, channel, status, scheduledAt, sentAt, body, appointmentId, pgBossJobId
- `pushToken` column on customers table for FCM token storage (separate from `deviceToken`)
- pg-boss instance starts in `hooks.server.ts`, stops on shutdown, uses separate connection pool (max:5)
- pg-boss job handlers for `appointment-reminder-24h`, `appointment-reminder-1h`, and `booking-confirmation` queues
- Firebase Admin SDK wrapper with dev-mode bypass for `sendPush()`
- Twilio Programmable SMS `sendSms(phone, body)` function with dev-mode bypass
- Notification service layer: `notifyBookingConfirmation()`, `notifyStaffNewBooking()`, `scheduleReminders()`, `cancelReminders()`
- Fire-and-forget notification triggers in AI tool handlers for create, reschedule, cancel (D084)
- Stylist notification stored in `notifications` table on new booking (R026)
- `POST /api/push/register` endpoint for mobile push token registration
- Capacitor push notification registration in `apps/mobile/src/lib/push.ts`
- Native iOS Firebase setup: `AppDelegate.swift` modified, Firebase iOS SDK added via SPM
- Reminder scheduling uses absolute timestamps; past reminders skipped
- On reschedule: old reminders cancelled, new ones scheduled
- On cancel: all reminders cancelled
- All notification body text localized using customer locale (fallback: `de`)
- i18n keys added to all 5 mobile locales and 2 web locales

## Proof Level

- This slice proves: integration (server-side notification delivery, job scheduling, mobile push registration)
- Real runtime required: yes — pg-boss requires live PostgreSQL; push token registration requires Capacitor runtime
- Human/UAT required: yes — real push notification delivery requires physical iOS device with Firebase configured

## Verification

- `pnpm test --filter @repo/db` — 203 existing tests pass (no regressions)
- `packages/db/src/__tests__/notification-layer.test.ts` — 14 tests for notification record CRUD, status transitions, pushToken operations
- `packages/db/src/__tests__/pg-boss-integration.test.ts` — 7 tests for pg-boss lifecycle, job scheduling, job cancellation
- Manual: `POST /api/push/register` with device token returns 200 and persists pushToken on customer row
- Manual: Creating an appointment via chat triggers notification records in DB (push + SMS for customer, in_app for stylist) plus two pending reminder records
- Manual: Dev-mode console logs show `[notifications] DEV BYPASS: push ...` and `[notifications] DEV BYPASS: SMS ...`
- Manual: Reschedule → old reminders cancelled, new reminders created. Cancel → reminders cancelled, cancellation notification created.

## Observability / Diagnostics

- Runtime signals: `[notifications]` prefixed structured console logs for every send/schedule/cancel. `[pg-boss]` prefixed logs for lifecycle events. All logs include tenantId and appointmentId for correlation.
- Inspection surfaces: `notifications` table queryable by appointmentId, customerId, status. pg-boss `pgboss.job` table shows scheduled/completed/failed jobs.
- Failure visibility: Notification records have `status` field (pending, sent, failed, cancelled). Failed notifications store error in `failureReason`. pg-boss dead-letter queue captures failed reminder jobs.
- Redaction constraints: Customer phone numbers masked in logs (`***1234`). Push tokens never logged. Notification body may contain customer names — acceptable for server-side logs.

## Integration Closure

- Upstream surfaces consumed:
  - `packages/db/src/schema/customers.ts` — customer identity (phone, locale, pushToken)
  - `apps/web/src/lib/server/appointments/index.ts` — appointment create/reschedule/cancel functions
  - `apps/web/src/lib/server/auth/twilio.ts` — existing Twilio raw-fetch pattern (extended for SMS)
  - `apps/web/src/lib/server/ai/tools.ts` — tool executor where notification triggers fire after booking actions
  - `apps/mobile/src/lib/auth.ts` — Preferences persistence pattern (reused for push token caching)
  - `apps/mobile/src/lib/api.ts` — `mobileFetch` wrapper for push token registration

- New wiring introduced in this slice:
  - pg-boss lifecycle in `hooks.server.ts` (runtime dependency alongside SvelteKit)
  - Notification trigger side-effects in AI tool executor (`tools.ts`)
  - Push token registration endpoint (`POST /api/push/register`)
  - Native iOS Firebase SDK integration (`AppDelegate.swift`, `Package.swift`)
  - Capacitor push registration module (`apps/mobile/src/lib/push.ts`)

- What remains before the milestone is truly usable end-to-end:
  - S02: Payment confirmation notifications (uses this slice's notification service)
  - S03: No-show escalation notifications (uses this slice's notification service)
  - S04: Android push setup, admin dashboard notification display
  - Manual: Firebase project creation, APNs key upload, GoogleService-Info.plist placement

## Tasks

- [x] **T01: Schema, pg-boss setup, and notification test scaffolding** `est:2h`
  - Why: Foundation — notifications table, pushToken column, pg-boss lifecycle, and tests that define acceptance criteria
  - Files: `packages/db/src/schema/notifications.ts`, `packages/db/src/schema/customers.ts`, `packages/db/src/schema/index.ts`, `packages/db/src/schema/relations.ts`, `packages/db/src/__tests__/notification-layer.test.ts`, `packages/db/src/__tests__/pg-boss-integration.test.ts`, `apps/web/src/lib/server/jobs/boss.ts`, `apps/web/src/hooks.server.ts`
  - Do: Add pushToken to customers, create notifications table, wire pg-boss startup in hooks.server.ts, write 21 tests for notification CRUD and pg-boss lifecycle
  - Verify: `pnpm test --filter @repo/db` — 203 tests pass
  - Done when: Schema migrated, pg-boss starts in hooks.server.ts, 21 tests pass

- [x] **T02: Notification service layer — push, SMS, and scheduling functions** `est:2h`
  - Why: Core notification logic all downstream consumers depend on — push via FCM, SMS via Twilio, scheduling via pg-boss, and the orchestration that creates notification records and dispatches delivery
  - Files: `apps/web/src/lib/server/notifications/index.ts`, `apps/web/src/lib/server/notifications/push.ts`, `apps/web/src/lib/server/notifications/sms.ts`, `apps/web/src/lib/server/notifications/templates.ts`, `apps/web/src/lib/server/jobs/handlers.ts`, `apps/web/src/lib/server/jobs/boss.ts`
  - Do: (1) Create push.ts with Firebase Admin SDK wrapper + dev bypass. (2) Create sms.ts with Twilio Programmable SMS + dev bypass. (3) Create templates.ts for localized notification bodies. (4) Create index.ts orchestration: notifyBookingConfirmation, notifyStaffNewBooking, scheduleReminders, cancelReminders. (5) Create handlers.ts with pg-boss job handlers for reminder queues. (6) Register handlers in boss.ts after start.
  - Verify: Dev server starts, handlers registered in console. Calling notification functions creates records in DB with dev bypass logs.
  - Done when: All notification service functions work, pg-boss handlers registered, dev-mode bypass logs correctly

- [x] **T03: Wire notification triggers into appointment lifecycle and AI tools** `est:1h30m`
  - Why: Connects the notification service to the real booking flow — appointment create/reschedule/cancel in AI tool executor triggers notifications as fire-and-forget side effects (D084)
  - Files: `apps/web/src/lib/server/ai/tools.ts`
  - Do: (1) In handleCreateAppointment: fire-and-forget notifyBookingConfirmation + notifyStaffNewBooking + scheduleReminders. (2) In handleRescheduleAppointment: cancelReminders for old, notify + scheduleReminders for new. (3) In handleCancelAppointment: cancelReminders + send cancellation notification. (4) Load customer from DB for locale and pushToken.
  - Verify: Create appointment via chat → query notifications table shows 4+ records (push confirm, sms confirm, staff in_app, 24h/1h reminders). Console shows DEV BYPASS logs. `pnpm test --filter @repo/db` passes.
  - Done when: Every appointment mutation via chat creates correct notification records and scheduled reminders

- [x] **T04: Push token registration endpoint and Capacitor push module** `est:1h30m`
  - Why: Mobile app needs to register its FCM push token with the server; Capacitor push plugin needs initialization and token forwarding
  - Files: `apps/web/src/routes/api/push/register/+server.ts`, `apps/mobile/src/lib/push.ts`, `apps/mobile/src/routes/+layout.svelte`, `apps/mobile/package.json`
  - Do: (1) Create POST /api/push/register — validates auth, upserts pushToken on customer. (2) Install @capacitor/push-notifications. (3) Create push.ts — permissions, registration, token forwarding, foreground/tap handling. (4) Call initPushNotifications in layout after auth and on every app launch (D082).
  - Verify: `curl -X POST .../api/push/register -H 'x-device-token: ...' -d '{"token":"test"}' ` → 200. Customer push_token column updated.
  - Done when: Push token registration round-trip works (mobile → API → DB)

- [x] **T05: Native iOS Firebase setup — AppDelegate, SPM, and Xcode configuration** `est:1h`
  - Why: iOS push notifications require Firebase SDK at the native level — AppDelegate must initialize Firebase and forward APNs tokens
  - Files: `apps/mobile/ios/App/App/AppDelegate.swift`, `apps/mobile/ios/App/CapApp-SPM/Package.swift`
  - Do: (1) Add firebase-ios-sdk to Package.swift with FirebaseCore + FirebaseMessaging products. (2) Modify AppDelegate: FirebaseApp.configure() in didFinishLaunchingWithOptions, forward APNs token to Messaging.messaging(). (3) Verify npx cap sync ios doesn't revert changes. (4) Document manual prerequisites (Firebase project, APNs key, GoogleService-Info.plist).
  - Verify: `npx cap sync ios` succeeds. Xcode project builds for simulator without errors.
  - Done when: Firebase SDK integrated, AppDelegate forwards APNs tokens, build succeeds

- [x] **T06: i18n — Add notification keys to all 5 mobile locales (de, en, es, fr, it)** `est:45m`
  - Why: Notification body text and push UI strings must be available in all supported mobile locales
  - Files: `apps/mobile/messages/de.json`, `apps/mobile/messages/en.json`, `apps/mobile/messages/es.json`, `apps/mobile/messages/fr.json`, `apps/mobile/messages/it.json`
  - Do: Add ~12 notification keys to de.json first (base locale), then translate to en, es, fr, it with context-aware translations. Proper Umlaute and accent marks.
  - Verify: `cd apps/mobile/messages && for file in *.json; do echo -n "$file: " && jq 'keys | length' "$file"; done` — all 5 match
  - Done when: All 5 locale files synchronized with notification keys, translations contextually accurate

- [x] **T07: i18n — Add notification keys to 2 web locales (de, en)** `est:30m`
  - Why: Server-side notification templates and staff notification text use web locale files
  - Files: `apps/web/messages/de.json`, `apps/web/messages/en.json`, `apps/web/src/lib/server/notifications/templates.ts`
  - Do: Add ~12 notification template keys to de.json, translate to en.json. Verify templates.ts aligns with these keys for localized body generation.
  - Verify: `cd apps/web/messages && for file in *.json; do echo -n "$file: " && jq 'keys | length' "$file"; done` — both match
  - Done when: Web locale files have all notification keys, server-side templates use localized strings

## Files Likely Touched

- `packages/db/src/schema/notifications.ts`
- `packages/db/src/schema/customers.ts`
- `packages/db/src/schema/index.ts`
- `packages/db/src/schema/relations.ts`
- `packages/db/src/__tests__/notification-layer.test.ts`
- `packages/db/src/__tests__/pg-boss-integration.test.ts`
- `apps/web/src/hooks.server.ts`
- `apps/web/src/lib/server/notifications/index.ts`
- `apps/web/src/lib/server/notifications/push.ts`
- `apps/web/src/lib/server/notifications/sms.ts`
- `apps/web/src/lib/server/notifications/templates.ts`
- `apps/web/src/lib/server/jobs/boss.ts`
- `apps/web/src/lib/server/jobs/handlers.ts`
- `apps/web/src/lib/server/ai/tools.ts`
- `apps/web/src/routes/api/push/register/+server.ts`
- `apps/mobile/src/lib/push.ts`
- `apps/mobile/src/routes/+layout.svelte`
- `apps/mobile/package.json`
- `apps/mobile/ios/App/App/AppDelegate.swift`
- `apps/mobile/ios/App/CapApp-SPM/Package.swift`
- `apps/mobile/messages/de.json`, `en.json`, `es.json`, `fr.json`, `it.json`
- `apps/web/messages/de.json`, `en.json`
