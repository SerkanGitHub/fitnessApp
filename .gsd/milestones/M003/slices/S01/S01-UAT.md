# S01: Push & SMS Notifications with Scheduled Reminders — UAT

**Milestone:** M003
**Written:** 2026-03-14

## UAT Type

- UAT mode: mixed (artifact-driven + live-runtime)
- Why this mode is sufficient: Notification infrastructure has both testable DB artifacts (notification records, pg-boss jobs) and runtime behavior (dev bypass logs, push token registration, reminder scheduling). Full push delivery requires a real device with Firebase configured (human-experience), but the integration layer is verifiable via DB state and console output.

## Preconditions

1. PostgreSQL running with schema synced (`pnpm --filter @repo/db db:push`)
2. Dev server running (`pnpm --filter web dev`)
3. Seed data loaded (salon-bella tenant, 3 staff, 3 services, at least 1 customer with phone and deviceToken)
4. Mobile app built and running in iOS simulator or browser (`pnpm --filter mobile dev`)
5. Customer authenticated via OTP (device token stored)
6. `NODE_ENV` is NOT `production` (dev-mode bypass active for push and SMS)

## Smoke Test

1. Open the mobile app chat
2. Book an appointment via natural language (e.g., "Ich möchte morgen um 10 Uhr einen Haarschnitt bei Maria")
3. Query the notifications table: `SELECT type, channel, status FROM notifications WHERE tenant_id = '<tenant-id>' ORDER BY created_at DESC LIMIT 10`
4. **Expected:** At least 4 rows — `booking_confirmation`/`push`, `booking_confirmation`/`sms`, `new_booking_staff`/`in_app`, and 1-2 reminder rows (`reminder_24h` and/or `reminder_1h` depending on appointment time)

## Test Cases

### 1. Booking confirmation creates push + SMS + staff notification records

1. Authenticate as a customer in the mobile app
2. Book an appointment via chat: "Ich hätte gerne einen Haarschnitt morgen um 14 Uhr"
3. Wait for the AI to confirm the booking
4. Query: `SELECT type, channel, status, body FROM notifications WHERE appointment_id = '<new-appointment-id>' ORDER BY created_at`
5. **Expected:**
   - Row 1: `type=booking_confirmation`, `channel=push`, `status=sent` (or `pending` if pushToken is null), body contains service name, staff name, date, time
   - Row 2: `type=booking_confirmation`, `channel=sms`, `status=sent`, body contains same details
   - Row 3: `type=new_booking_staff`, `channel=in_app`, `status=sent`, body contains customer name and service
6. Check dev server console for `[notifications] DEV BYPASS: push` and `[notifications] DEV BYPASS: SMS` log lines

### 2. Reminders are scheduled for future appointments

1. Book an appointment at least 25 hours in the future via chat
2. Query: `SELECT type, channel, status, scheduled_at, pg_boss_job_id FROM notifications WHERE appointment_id = '<id>' AND type LIKE 'reminder_%' ORDER BY scheduled_at`
3. **Expected:**
   - Row 1: `type=reminder_24h`, `status=pending`, `scheduled_at` = appointment start minus 24 hours, `pg_boss_job_id` is not null
   - Row 2: `type=reminder_1h`, `status=pending`, `scheduled_at` = appointment start minus 1 hour, `pg_boss_job_id` is not null
4. Query pg-boss: `SELECT id, name, state, startafter, singletonkey FROM pgboss.job WHERE singletonkey LIKE 'appt-<id>%' ORDER BY startafter`
5. **Expected:** 2 jobs with state `created`, correct `startafter` timestamps, singleton keys `appt-<id>-24h` and `appt-<id>-1h`

### 3. Reschedule cancels old reminders and creates new ones

1. Book an appointment 48 hours from now via chat
2. Note the appointment ID and verify 2 reminder records exist (from test case 2)
3. Reschedule via chat: "Kannst du meinen Termin auf übermorgen um 15 Uhr verschieben?"
4. Query: `SELECT type, status, scheduled_at FROM notifications WHERE appointment_id = '<id>' AND type LIKE 'reminder_%' ORDER BY created_at`
5. **Expected:**
   - Old reminders: `status=cancelled`
   - New reminders: `status=pending` with updated `scheduled_at` matching new appointment time
6. Query: `SELECT type, channel, status FROM notifications WHERE appointment_id = '<id>' AND type = 'reschedule' ORDER BY created_at DESC LIMIT 1`
7. **Expected:** `type=reschedule`, `channel=push` (and/or `sms`), `status=sent`
8. Check console for `[notifications] Cancelled <n> reminders for appointment <id>`

### 4. Cancel appointment cancels reminders and sends cancellation notification

1. Book an appointment via chat
2. Cancel via chat: "Bitte storniere meinen nächsten Termin"
3. Query: `SELECT type, status FROM notifications WHERE appointment_id = '<id>' ORDER BY created_at`
4. **Expected:**
   - All `reminder_%` rows: `status=cancelled`
   - New `cancellation` row: `status=sent`
5. Check console for `[notifications] Cancelled <n> reminders for appointment <id>` and `[notifications] Created cancellation notification`

### 5. Push token registration endpoint

1. Get a valid device token from an authenticated customer
2. `curl -X POST http://localhost:5174/api/push/register -H 'x-tenant-id: <tenant-id>' -H 'x-device-token: <device-token>' -H 'Content-Type: application/json' -d '{"token":"test-fcm-token-abc123"}'`
3. **Expected:** Response `{ "data": { "registered": true } }` with status 200
4. Query: `SELECT push_token FROM customers WHERE device_token = '<device-token>'`
5. **Expected:** `push_token = 'test-fcm-token-abc123'`
6. Check server console for `[push] Registered push token for customer ***<last4>`

### 6. Push token registration rejects invalid requests

1. Missing device token: `curl -X POST http://localhost:5174/api/push/register -H 'x-tenant-id: <tenant-id>' -H 'Content-Type: application/json' -d '{"token":"abc"}'`
   - **Expected:** 401 with `{ "error": "..." }`
2. Missing body token: `curl -X POST http://localhost:5174/api/push/register -H 'x-tenant-id: <tenant-id>' -H 'x-device-token: <valid-token>' -H 'Content-Type: application/json' -d '{}'`
   - **Expected:** 400 with `{ "error": "..." }`
3. Invalid device token (not UUID): `curl -X POST http://localhost:5174/api/push/register -H 'x-tenant-id: <tenant-id>' -H 'x-device-token: not-a-uuid' -H 'Content-Type: application/json' -d '{"token":"abc"}'`
   - **Expected:** 401 with `{ "error": "..." }`

### 7. pg-boss starts on first request

1. Restart the dev server (`pnpm --filter web dev`)
2. Make any request to the server (e.g., `curl http://localhost:5174/api/tenants/by-slug/salon-bella`)
3. **Expected:** Console shows `[pg-boss] Started` and `[pg-boss] Handlers registered` on first request only
4. Make a second request
5. **Expected:** No additional pg-boss startup logs (once-guard prevents re-initialization)

### 8. Notification body is localized based on customer locale

1. Set a customer's locale to `en`: `UPDATE customers SET locale = 'en' WHERE id = '<customer-id>'`
2. Book an appointment via chat
3. Query: `SELECT body FROM notifications WHERE appointment_id = '<id>' AND type = 'booking_confirmation' AND channel = 'push'`
4. **Expected:** Body text is in English (e.g., "Your appointment ... has been confirmed")
5. Set locale back to `de` and book again
6. **Expected:** Body text is in German (e.g., "Ihr Termin ... wurde bestätigt")

### 9. Mobile push module bails on web platform

1. Open the mobile app in a browser (not Capacitor/simulator)
2. Open browser console
3. **Expected:** Console shows `[push] Skipping push init — not a native platform`
4. No push permission dialog appears

## Edge Cases

### Past reminders are skipped

1. Book an appointment less than 1 hour from now via chat (if the scheduling engine allows)
2. Query: `SELECT type, status FROM notifications WHERE appointment_id = '<id>' AND type LIKE 'reminder_%'`
3. **Expected:** `reminder_1h` either not created or has a log `[notifications] Skipped reminder reminder_1h — time is in the past`. `reminder_24h` also skipped if appointment is <24h away.

### Booking without authenticated customer (anonymous)

1. If possible, trigger a booking flow without customer authentication
2. **Expected:** Staff notification (in_app) is still created. Customer push/SMS notifications are skipped gracefully (no error). Console may log that customer was not found.

### Notification failure does not block booking

1. The fire-and-forget pattern means notification errors never propagate to the booking response
2. Verify: If a notification function throws internally (e.g., bad DB state), the appointment creation still succeeds
3. **Expected:** Console shows `[notifications] trigger error: ...` but the chat response confirms the booking

### Push token overwrite on re-registration

1. Register push token "token-A" via `/api/push/register`
2. Register push token "token-B" via `/api/push/register` with the same device token
3. Query customer's push_token
4. **Expected:** `push_token = 'token-B'` (latest token wins, per D082)

## Failure Signals

- No rows in `notifications` table after booking → notification triggers not wired in tools.ts
- Reminder rows missing `pg_boss_job_id` → pg-boss scheduling failed
- `[pg-boss] Error: ...` in console → connection or startup failure
- Push/SMS notification status stuck at `pending` (not `sent`) → dev bypass not executing, or dispatch function erroring silently
- Missing `[notifications] DEV BYPASS` logs after booking → triggers not firing or wrong NODE_ENV
- `/api/push/register` returns 500 → schema mismatch or missing pushToken column
- Xcode build fails after `cap sync` → Firebase entries removed from Package.swift (D094)

## Requirements Proved By This UAT

- **R012 (Push Notifications)** — Test cases 1, 5, 7, 8 prove push notification infrastructure is operational: token registration, notification record creation, localized body generation, dev-mode bypass delivery
- **R013 (SMS Notifications)** — Test cases 1, 8 prove SMS notification infrastructure: record creation, localized body, dev-mode bypass
- **R025 (Automated Appointment Reminders)** — Test cases 2, 3, 4 prove reminder scheduling: 24h/1h reminders created with pg-boss jobs, correctly cancelled on reschedule/cancel, past reminders skipped
- **R026 (Stylist Notification of New/Changed Bookings)** — Test case 1 proves staff in_app notification created on new booking

## Not Proven By This UAT

- **Real push delivery to a physical device** — Requires Firebase project, APNs key, GoogleService-Info.plist, and a real iOS device. Dev-mode bypass is verified instead.
- **Real SMS delivery** — Requires production Twilio credentials. Dev-mode bypass is verified instead.
- **pg-boss reminder execution over time** — Reminders are scheduled but executing them requires waiting for the scheduled time. Job handler logic is tested via unit tests (pg-boss-integration.test.ts).
- **iOS Xcode build** — Requires Xcode.app (not just Command Line Tools). Firebase Swift integration is syntactically verified but not build-tested.
- **Android push** — Deferred to S04. Only iOS is set up in S01.

## Notes for Tester

- **Dev-mode bypass is intentional:** Push and SMS will show `DEV BYPASS` in console logs. This is correct behavior in development. Real delivery only happens with `NODE_ENV=production` and valid Firebase/Twilio credentials.
- **pg-boss creates its own tables:** First startup creates the `pgboss` schema with job tables. This is normal. Don't be alarmed by new tables appearing.
- **Appointment must be in the future for reminders:** Booking "jetzt" (now) or in the past won't create reminder records. Book at least 2 hours out to see both 1h and 24h reminders (or 25+ hours for both).
- **Push token registration requires a real customer:** The `/api/push/register` endpoint needs a valid `x-device-token` that matches an existing customer row. Use the device token from the authenticated session.
- **cap sync warning:** If you run `npx cap sync ios`, Firebase entries in Package.swift will be removed. Re-add them manually or use Xcode's Add Package Dependencies UI.
