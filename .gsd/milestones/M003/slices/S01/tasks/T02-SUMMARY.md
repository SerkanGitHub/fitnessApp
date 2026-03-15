---
id: T02
parent: S01
milestone: M003
provides:
  - sendPush() with Firebase Admin SDK and dev-mode bypass
  - sendSms() with Twilio Programmable SMS and dev-mode bypass
  - Localized notification body templates (de + en) for 6 notification types
  - notifyBookingConfirmation() — push + SMS dispatch with record creation
  - notifyStaffNewBooking() — in_app notification for staff (R026)
  - scheduleReminders() — 24h + 1h reminders via pg-boss sendAfter with deduplication
  - cancelReminders() — cancel pending pg-boss jobs and update notification status
  - pg-boss job handlers registered for appointment-reminder-24h and appointment-reminder-1h queues
key_files:
  - apps/web/src/lib/server/notifications/push.ts
  - apps/web/src/lib/server/notifications/sms.ts
  - apps/web/src/lib/server/notifications/templates.ts
  - apps/web/src/lib/server/notifications/index.ts
  - apps/web/src/lib/server/jobs/handlers.ts
  - apps/web/src/lib/server/jobs/boss.ts
key_decisions:
  - "D088: SMS module separate from OTP module — sms.ts under notifications/, not added to twilio.ts"
patterns_established:
  - "Fire-and-forget notification dispatch with async status updates on notification records"
  - "pg-boss v12 work() callback receives Job[] array, iterate with for-of loop"
  - "Localized templates as simple string interpolation map keyed by (type, locale)"
  - "Dev bypass pattern: check NODE_ENV !== 'production' before external calls, log with [notifications] prefix"
observability_surfaces:
  - "[notifications] DEV BYPASS: push — title=\"...\" to ***<last4>"
  - "[notifications] DEV BYPASS: SMS to ***<last4> — \"<truncated body>\""
  - "[notifications] Created booking confirmation (push+SMS) for appointment <id>"
  - "[notifications] Created staff notification for appointment <id>"
  - "[notifications] Scheduled reminder <type> for appointment <id> at <time>"
  - "[notifications] Skipped reminder <type> — time is in the past"
  - "[notifications] Cancelled <n> reminders for appointment <id>"
  - "[pg-boss] Handlers registered"
  - "Notification records in DB with status transitions (pending → sent/failed/cancelled)"
duration: 20m
verification_result: passed
blocker_discovered: false
completed_at: 2026-03-14
---

# T02: Notification service layer — push, SMS, and scheduling functions

**Built complete notification service layer with Firebase push, Twilio SMS, localized templates, pg-boss reminder scheduling, and orchestration functions — all with dev-mode bypass and fire-and-forget safety.**

## What Happened

1. Created `push.ts` — Firebase Admin SDK wrapper with lazy `initFirebase()` from `FIREBASE_SERVICE_ACCOUNT_KEY` env var. `sendPush()` handles dev bypass (D083), stale token detection (`messaging/registration-token-not-registered`, `messaging/invalid-registration-token`), and masks tokens in logs. Returns typed `PushResult` with `success`, `bypassed`, `staleToken`, `error` fields.

2. Created `sms.ts` — Twilio Programmable SMS following the exact raw-fetch pattern from `twilio.ts` (Basic auth, 5s AbortController timeout, form-encoded body). Endpoint: `POST .../Messages.json`. Dev bypass logs masked phone and truncated body. Separate from OTP module per D088.

3. Created `templates.ts` — notification body generation via simple string interpolation. Supports all 6 types: `booking_confirmation`, `reminder_24h`, `reminder_1h`, `cancellation`, `reschedule`, `new_booking_staff`. Full de + en locale coverage. Unknown locales fall back to `de`. Returns `{ title, body }`.

4. Created `index.ts` — orchestration layer with 4 exported functions:
   - `notifyBookingConfirmation()`: Creates push + SMS notification records, dispatches via sendPush/sendSms fire-and-forget, updates status async.
   - `notifyStaffNewBooking()`: Creates in_app notification record for staff (R026), immediately marked as `sent`.
   - `scheduleReminders()`: Computes 24h and 1h times from appointment.startTime, skips past reminders, creates notification records, schedules pg-boss jobs with `sendAfter` and singleton key deduplication (`appt-{id}-24h`/`appt-{id}-1h`).
   - `cancelReminders()`: Finds pending reminders with pgBossJobId, cancels pg-boss jobs, updates all pending to `cancelled`.

5. Created `handlers.ts` — pg-boss job handlers for `appointment-reminder-24h` and `appointment-reminder-1h` queues. Each handler loads appointment (skips cancelled/no_show), loads customer/staff/service, generates localized body, dispatches push + SMS, updates notification records. Creates queues first per D093. Uses `boss.work()` with array callback pattern (pg-boss v12).

6. Updated `boss.ts` — imports and calls `registerHandlers(boss)` after `boss.start()` resolves. Logs `[pg-boss] Handlers registered`.

## Verification

- **TypeScript compilation**: `npx tsc --noEmit -p apps/web/tsconfig.json` — 0 errors in new files (3 pre-existing errors in unrelated files: hooks.ts, appointments/index.ts, tenant.ts)
- **Existing tests**: `pnpm test --filter @repo/db` — **203 tests pass**, 0 failures (no regressions)
- **Code review**: All functions catch errors internally and never throw to callers (fire-and-forget safe). Dev bypass returns before any external calls. Phone/token masking in all log statements.

### Slice-level verification (T02 — intermediate task):
- [x] `pnpm test --filter @repo/db` — 203 tests pass (no regressions)
- [x] `notification-layer.test.ts` — 14 tests pass
- [x] `pg-boss-integration.test.ts` — 7 tests pass
- [ ] Manual: `POST /api/push/register` — endpoint not yet created (T04)
- [ ] Manual: Appointment chat triggers notifications — not yet wired (T03)
- [ ] Manual: Dev-mode bypass logs — can be tested once T03 wires triggers
- [ ] Manual: Reschedule/cancel flow — not yet wired (T03)

## Diagnostics

- **Push dev bypass**: In non-production, sendPush logs `[notifications] DEV BYPASS: push — title="..." to ***<last4>` and returns `{ success: true, bypassed: true }`.
- **SMS dev bypass**: In non-production, sendSms logs `[notifications] DEV BYPASS: SMS to ***<last4> — "<body>"` and returns `{ success: true, bypassed: true }`.
- **Notification records**: `SELECT * FROM notifications WHERE appointment_id = '...' ORDER BY created_at` shows all notifications for an appointment with status progression.
- **Scheduled reminders**: `SELECT * FROM notifications WHERE type IN ('reminder_24h', 'reminder_1h') AND status = 'pending'` shows pending reminders with `pg_boss_job_id` and `scheduled_at`.
- **Handler registration**: Console log `[pg-boss] Handlers registered` confirms handlers attached after pg-boss start.

## Deviations

- **pg-boss v12 work() array callback**: The task plan specified `async (job) => {...}` but pg-boss v12 passes an array of jobs to the work callback. Changed to `async (jobs) => { for (const job of jobs) {...} }`. Consistent with D093.

## Known Issues

None.

## Files Created/Modified

- `apps/web/src/lib/server/notifications/push.ts` — Firebase Admin SDK push wrapper with dev bypass and stale-token detection
- `apps/web/src/lib/server/notifications/sms.ts` — Twilio Programmable SMS wrapper with dev bypass following raw-fetch pattern
- `apps/web/src/lib/server/notifications/templates.ts` — Localized notification body generation for 6 types (de + en)
- `apps/web/src/lib/server/notifications/index.ts` — Orchestration layer: notifyBookingConfirmation, notifyStaffNewBooking, scheduleReminders, cancelReminders
- `apps/web/src/lib/server/jobs/handlers.ts` — pg-boss job handlers for reminder-24h and reminder-1h queues
- `apps/web/src/lib/server/jobs/boss.ts` — Updated to import and call registerHandlers after start
