---
id: S01
parent: M003
milestone: M003
provides:
  - notifications table with full lifecycle tracking (pending → sent/failed/cancelled), 3 indexes, FK relations to tenants/customers/staff/appointments
  - pushToken column on customers table for FCM token storage (separate from deviceToken)
  - pg-boss singleton lifecycle (getBoss/startBoss/stopBoss) with HMR-safe module-level guard, started in hooks.server.ts handleInit
  - Firebase Admin SDK push wrapper (sendPush) with dev-mode bypass and stale-token detection
  - Twilio Programmable SMS wrapper (sendSms) with dev-mode bypass, separate from OTP module (D088)
  - Localized notification body templates for 6 types × 2 locales (de, en) with parameter interpolation
  - Notification orchestration layer — notifyBookingConfirmation, notifyStaffNewBooking, notifyReschedule, notifyCancellation, scheduleReminders, cancelReminders
  - pg-boss job handlers for appointment-reminder-24h and appointment-reminder-1h queues with deduplication via singleton keys
  - Fire-and-forget notification triggers wired into AI tool handlers for create/reschedule/cancel appointments (D084)
  - POST /api/push/register endpoint for mobile push token registration with device-token auth
  - Capacitor push notification module with permissions, registration, token forwarding, foreground/tap handling
  - Native iOS Firebase setup — AppDelegate with FirebaseApp.configure() and APNs token forwarding, firebase-ios-sdk via SPM
  - 12 notification i18n keys in all 5 mobile locales (de, en, es, fr, it) — 45→57 keys
  - 12 notification i18n keys in both web locales (de, en) — 159→171 keys
requires:
  - slice: M002/S02
    provides: customer identity (customerId, phone, deviceToken, locale), customer auth via x-device-token header
  - slice: M002/S01
    provides: appointment service layer (create/reschedule/cancel), AI tool executor, chat streaming protocol
  - slice: M002/S02
    provides: Twilio credentials and raw-fetch wrapper pattern (D066, D071)
affects:
  - S02 — uses notification service for payment confirmation push+SMS, pg-boss for potential job scheduling
  - S03 — uses notification service for no-show escalation notifications
  - S04 — uses push token storage, adds Android push setup
key_files:
  - packages/db/src/schema/notifications.ts
  - packages/db/src/__tests__/notification-layer.test.ts
  - packages/db/src/__tests__/pg-boss-integration.test.ts
  - apps/web/src/lib/server/notifications/index.ts
  - apps/web/src/lib/server/notifications/push.ts
  - apps/web/src/lib/server/notifications/sms.ts
  - apps/web/src/lib/server/notifications/templates.ts
  - apps/web/src/lib/server/jobs/boss.ts
  - apps/web/src/lib/server/jobs/handlers.ts
  - apps/web/src/lib/server/ai/tools.ts
  - apps/web/src/routes/api/push/register/+server.ts
  - apps/mobile/src/lib/push.ts
  - apps/mobile/src/routes/+layout.svelte
  - apps/mobile/ios/App/App/AppDelegate.swift
  - apps/mobile/ios/App/CapApp-SPM/Package.swift
key_decisions:
  - "D088: SMS module separate from OTP module — sms.ts under notifications/, not twilio.ts"
  - "D093: pg-boss v12 API: named export { PgBoss }, createQueue() before send(), fetch() returns array, cancel(queue, id)"
  - "D094: Firebase SDK in Package.swift requires post-sync re-addition since cap sync regenerates it"
patterns_established:
  - "pg-boss singleton via getBoss()/startBoss()/stopBoss() with HMR-safe module-level variable"
  - "handleInit hook in hooks.server.ts with once-guard for runtime service initialization"
  - "Fire-and-forget notification dispatch via Promise.resolve().then(async () => {...}).catch()"
  - "Dev bypass pattern: check NODE_ENV !== 'production' before external calls, log with [notifications] prefix"
  - "Localized templates as simple string interpolation map keyed by (type, locale) — separate from Paraglide"
  - "Push token registration called in two layout paths: top-level script (app restart) + handleAuthenticated callback (fresh OTP)"
  - "Capacitor plugin listeners stored in array for batch cleanup"
  - "AppDelegate forwards APNs token to both Firebase Messaging AND Capacitor proxy (dual forwarding)"
observability_surfaces:
  - "[pg-boss] Started / Stopped / Error console logs for lifecycle events"
  - "[pg-boss] Handlers registered — confirms reminder handlers attached after start"
  - "[notifications] DEV BYPASS: push — title=... to ***<last4> — dev-mode push bypass"
  - "[notifications] DEV BYPASS: SMS to ***<last4> — dev-mode SMS bypass"
  - "[notifications] Created booking confirmation / staff notification / reschedule / cancellation logs per appointment"
  - "[notifications] Scheduled reminder <type> for appointment <id> at <time>"
  - "[notifications] Cancelled <n> reminders for appointment <id>"
  - "[notifications] trigger error: ... — fire-and-forget failure (booking still succeeds)"
  - "[push] Registered push token for customer ***1234 — server-side token persist"
  - "[push] Skipping push init — not a native platform — client-side web bail-out"
  - "notifications table queryable by tenantId, appointmentId, customerId, status"
  - "pgboss.job table for scheduled job inspection"
drill_down_paths:
  - .gsd/milestones/M003/slices/S01/tasks/T01-SUMMARY.md
  - .gsd/milestones/M003/slices/S01/tasks/T02-SUMMARY.md
  - .gsd/milestones/M003/slices/S01/tasks/T03-SUMMARY.md
  - .gsd/milestones/M003/slices/S01/tasks/T04-SUMMARY.md
  - .gsd/milestones/M003/slices/S01/tasks/T05-SUMMARY.md
  - .gsd/milestones/M003/slices/S01/tasks/T06-SUMMARY.md
  - .gsd/milestones/M003/slices/S01/tasks/T07-SUMMARY.md
duration: ~2h
verification_result: passed
completed_at: 2026-03-14
---

# S01: Push & SMS Notifications with Scheduled Reminders

**Complete notification infrastructure — push via FCM, SMS via Twilio, scheduled reminders via pg-boss — wired into the appointment lifecycle with fire-and-forget dispatch, native iOS Firebase integration, and full i18n coverage across 7 locale files.**

## What Happened

**T01 — Foundation (schema + pg-boss + tests):** Created `notifications` table with all columns (id, tenantId, customerId, staffId, appointmentId, type, channel, status, body, failureReason, scheduledAt, sentAt, pgBossJobId, createdAt) and 3 indexes. Added `pushToken` column to customers table. Built pg-boss singleton lifecycle (`getBoss`/`startBoss`/`stopBoss`) with `max:5` connection pool and wired it into `hooks.server.ts` via a `handleInit` hook with once-guard. Installed `pg-boss` and `firebase-admin` as dependencies. Wrote 21 tests — 14 for notification CRUD/status transitions/pushToken operations and 7 for pg-boss lifecycle/scheduling/cancellation.

**T02 — Notification service layer:** Built four service modules. `push.ts`: Firebase Admin SDK wrapper with lazy init from `FIREBASE_SERVICE_ACCOUNT_KEY` env var, dev-mode bypass, and stale-token detection. `sms.ts`: Twilio Programmable SMS using the same raw-fetch pattern as the OTP module (D088 — separate from `twilio.ts`). `templates.ts`: localized notification body generation for 6 types (booking_confirmation, reminder_24h, reminder_1h, cancellation, reschedule, new_booking_staff) × 2 locales (de, en). `index.ts`: orchestration layer with `notifyBookingConfirmation()`, `notifyStaffNewBooking()`, `scheduleReminders()`, `cancelReminders()`. Created pg-boss job handlers for reminder-24h and reminder-1h queues with deduplication via singleton keys.

**T03 — Appointment lifecycle wiring:** Wired fire-and-forget notification triggers into all three AI tool handlers. `handleCreateAppointment` → booking confirmation (push+SMS) + staff notification (in_app) + schedule 24h/1h reminders. `handleRescheduleAppointment` → cancel old reminders + reschedule notification + schedule new reminders. `handleCancelAppointment` → cancel reminders + cancellation notification. Added `notifyReschedule()` and `notifyCancellation()` to the orchestration layer. Customer loaded from DB at trigger site for locale and pushToken.

**T04 — Push token registration:** Created `POST /api/push/register` endpoint that validates device-token auth, parses `{ token: string }` body, and upserts `pushToken` on the customer row. Built Capacitor push module (`push.ts`) with permissions, registration, token forwarding via `mobileFetch`, and foreground/tap handling. Wired `initPushNotifications()` into mobile layout at two paths: app restart (already authenticated) and post-OTP login (D082).

**T05 — Native iOS Firebase:** Added `firebase-ios-sdk` (from: "11.8.0") to `CapApp-SPM/Package.swift` with `FirebaseCore` + `FirebaseMessaging` products. Modified `AppDelegate.swift` to call `FirebaseApp.configure()`, forward APNs tokens to both `Messaging.messaging().apnsToken` and Capacitor's NotificationCenter proxy. Documented that `cap sync` overwrites Package.swift — Firebase entries must be re-added after sync or managed via Xcode Package Dependencies UI (D094).

**T06 — Mobile i18n:** Added 12 notification keys to all 5 mobile locale files (de, en, es, fr, it), going from 45 → 57 keys each. Covers push permission UI, booking confirmation, 24h/1h reminders, cancellation, and reschedule — all with proper Umlaute and accent marks.

**T07 — Web i18n:** Added 12 notification keys to both web locale files (de, en), going from 159 → 171 keys each. Verified that all template strings in `templates.ts` exactly match the locale file values.

## Verification

- **`pnpm test --filter @repo/db`** — 203 tests pass (182 existing + 14 notification-layer + 7 pg-boss-integration), 0 failures
- **`notification-layer.test.ts`** — 14 tests: notification CRUD, queries by appointment/customer/status, status transitions (pending→sent/failed/cancelled), customer pushToken operations
- **`pg-boss-integration.test.ts`** — 7 tests: lifecycle start/stop, idempotent start, job scheduling and retrieval, sendAfter scheduling, queue creation requirement, job cancellation, job handler completion
- **Mobile i18n** — all 5 locale files at 57 keys, key set diffs show zero differences
- **Web i18n** — both locale files at 171 keys, key set diff shows zero differences
- **Template alignment** — all 12 `templates.ts` hardcoded strings match locale file values
- **TypeScript compilation** — 0 errors in new files (pre-existing errors in unrelated files unchanged)
- **All key files exist** — verified via `ls -la` across all 11 primary deliverables

## Requirements Advanced

- **R012 (Push Notifications)** — Server-side push delivery infrastructure complete: Firebase Admin SDK wrapper, push token storage/registration, dev-mode bypass. Token lifecycle management (rotation, stale detection) implemented. Awaits real-device verification with Firebase project configured.
- **R013 (SMS Notifications)** — Twilio Programmable SMS wrapper with dev-mode bypass. SMS dispatched for booking confirmation, reminders, reschedule, and cancellation. Awaits production Twilio credentials for real SMS delivery.
- **R025 (Automated Appointment Reminders)** — pg-boss job scheduler integrated. 24h and 1h reminders scheduled with absolute timestamps on booking creation. Reminders cancelled on appointment cancel/reschedule. Deduplication via singleton keys. Past reminders skipped.
- **R026 (Stylist Notification of New/Changed Bookings)** — In-app notification record created for staff on new bookings. Notification stored in `notifications` table with `channel: 'in_app'` and `type: 'new_booking_staff'`.

## Requirements Validated

None — all four requirements advanced are integration-level. Full validation requires real-device push delivery (R012), production SMS delivery (R013), and pg-boss job execution over time (R025). These are UAT-gated.

## New Requirements Surfaced

None.

## Requirements Invalidated or Re-scoped

None.

## Deviations

- **pg-boss v12 API changes (D093):** Named export `{ PgBoss }` instead of default, `createQueue()` required before `send()`, `fetch()` returns array, `cancel(queue, id)`. All code adapted accordingly.
- **cap sync overwrites Package.swift (D094):** Firebase entries must be re-added after every `npx cap sync ios`. Alternative: use Xcode Package Dependencies UI.
- **notifyReschedule() and notifyCancellation() added to service layer:** Not explicitly in T02 plan but necessary for T03 wiring. Clean additions following the same pattern as `notifyBookingConfirmation()`.
- **Xcode build not verified:** Environment has Command Line Tools only, no Xcode.app. Swift code is syntactically correct and uses verified Capacitor 8 notification names.

## Known Limitations

- **No real push delivery without Firebase project:** Push notifications require manual Firebase project creation, APNs key upload, and GoogleService-Info.plist placement. Dev-mode bypass covers development.
- **cap sync overwrites Firebase SPM entries:** Developer must re-add Firebase to Package.swift after each `npx cap sync ios`, or use Xcode Package Dependencies UI for persistence.
- **Notification templates are hardcoded, not Paraglide-powered:** Server-side notification generation uses simple string interpolation in templates.ts, not Paraglide runtime. Locale files are aligned but not dynamically consumed (D091).
- **Only de and en notification templates:** templates.ts supports 2 locales. Other locales (es, fr, it) fall back to `de`. Mobile i18n keys exist for all 5 locales but are for client-side UI, not server-side notification bodies.
- **Xcode simulator build not verified in CI:** Requires manual confirmation on a machine with Xcode installed.

## Follow-ups

- S02 will use notification service for payment confirmation push+SMS
- S03 will use notification service for no-show escalation notifications
- S04 will add Android push setup (google-services.json, notification channels) and verify iOS build in Xcode
- Future: extend templates.ts to support es/fr/it locales for server-side notification bodies

## Files Created/Modified

- `packages/db/src/schema/notifications.ts` — notifications table with all columns and indexes
- `packages/db/src/schema/customers.ts` — added pushToken column
- `packages/db/src/schema/index.ts` — re-exports notifications and notificationsRelations
- `packages/db/src/schema/relations.ts` — added notificationsRelations + reverse relations
- `packages/db/src/__tests__/setup.ts` — added notifications to TRUNCATE list
- `packages/db/src/__tests__/notification-layer.test.ts` — 14 notification CRUD tests
- `packages/db/src/__tests__/pg-boss-integration.test.ts` — 7 pg-boss lifecycle tests
- `apps/web/src/lib/server/jobs/boss.ts` — pg-boss singleton lifecycle with handler registration
- `apps/web/src/lib/server/jobs/handlers.ts` — pg-boss job handlers for reminder queues
- `apps/web/src/lib/server/notifications/index.ts` — notification orchestration layer (6 functions)
- `apps/web/src/lib/server/notifications/push.ts` — Firebase Admin SDK push wrapper
- `apps/web/src/lib/server/notifications/sms.ts` — Twilio Programmable SMS wrapper
- `apps/web/src/lib/server/notifications/templates.ts` — localized notification body templates
- `apps/web/src/lib/server/ai/tools.ts` — added fire-and-forget notification triggers to 3 handlers
- `apps/web/src/hooks.server.ts` — added handleInit hook with pg-boss startup
- `apps/web/src/routes/api/push/register/+server.ts` — push token registration endpoint
- `apps/web/package.json` — added pg-boss, firebase-admin dependencies
- `packages/db/package.json` — added pg-boss as devDependency
- `apps/mobile/src/lib/push.ts` — Capacitor push notification module
- `apps/mobile/src/routes/+layout.svelte` — push init in both auth paths
- `apps/mobile/package.json` — added @capacitor/push-notifications
- `apps/mobile/ios/App/App/AppDelegate.swift` — Firebase init + APNs token forwarding
- `apps/mobile/ios/App/CapApp-SPM/Package.swift` — firebase-ios-sdk SPM dependency
- `apps/mobile/messages/de.json` — 12 notification keys added (45→57)
- `apps/mobile/messages/en.json` — 12 notification keys added (45→57)
- `apps/mobile/messages/es.json` — 12 notification keys added (45→57)
- `apps/mobile/messages/fr.json` — 12 notification keys added (45→57)
- `apps/mobile/messages/it.json` — 12 notification keys added (45→57)
- `apps/web/messages/de.json` — 12 notification keys added (159→171)
- `apps/web/messages/en.json` — 12 notification keys added (159→171)

## Forward Intelligence

### What the next slice should know
- Notification service is at `apps/web/src/lib/server/notifications/index.ts` — import `notifyBookingConfirmation`, `notifyStaffNewBooking`, `notifyReschedule`, `notifyCancellation`, `scheduleReminders`, `cancelReminders`. All are fire-and-forget safe.
- pg-boss is accessible via `getBoss()` from `apps/web/src/lib/server/jobs/boss.ts`. It starts automatically on first request via hooks.server.ts. No manual start needed in route handlers.
- Push token is on `customers.pushToken` (text, nullable). Device token auth is on `customers.deviceToken` (uuid). These are separate columns (D082).
- The notification service creates DB records in the `notifications` table AND dispatches delivery. S02 can call the same functions for payment confirmation notifications.

### What's fragile
- **Package.swift Firebase entries** — `npx cap sync ios` will overwrite them. Anyone running cap sync must re-add Firebase or use Xcode Package Dependencies UI. This is documented in D094 but easy to forget.
- **templates.ts locale coverage** — only `de` and `en`. Adding a new notification type requires updating templates.ts, plus all 7 locale files (5 mobile + 2 web). Missing a locale file won't crash but will fall back to German.

### Authoritative diagnostics
- `SELECT * FROM notifications WHERE appointment_id = '<id>' ORDER BY created_at` — shows complete notification lifecycle for any appointment
- `SELECT * FROM pgboss.job WHERE state = 'created' ORDER BY createdon DESC` — shows pending scheduled reminders
- Console logs with `[notifications]` prefix — all notification dispatch/schedule/cancel events with tenantId and appointmentId
- Console logs with `[pg-boss]` prefix — lifecycle events (Started, Stopped, Error, Handlers registered)

### What assumptions changed
- pg-boss v12 API differs from earlier documentation — named export, createQueue requirement, array-based fetch/work callbacks. D093 captures the correct API.
- Twilio Programmable SMS was placed in a separate module from OTP (D088), not added to existing twilio.ts as the boundary map suggested.
