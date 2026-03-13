---
estimated_steps: 6
estimated_files: 7
---

# T02: Notification service layer — push, SMS, and scheduling functions

**Slice:** S01 — Push & SMS Notifications with Scheduled Reminders
**Milestone:** M003

## Description

Build the core notification service layer that all downstream consumers depend on. This includes Firebase Admin SDK push delivery (with dev bypass), Twilio Programmable SMS (extending the existing wrapper), localized notification body templates, reminder scheduling via pg-boss `sendAfter()`, and the orchestration functions that create notification records and dispatch delivery.

## Steps

1. Create `apps/web/src/lib/server/notifications/push.ts` — Firebase Admin SDK wrapper. Lazy `initFirebase()` using `FIREBASE_SERVICE_ACCOUNT_KEY` env var (JSON string). `sendPush(token, title, body, data?)` calls `admin.messaging().send()`. Dev-mode bypass (D083): when `NODE_ENV !== 'production'`, log `[notifications] DEV BYPASS: push — title="..." to ***<last4>` and return `{ success: true, bypassed: true }`. Production: handle `messaging/registration-token-not-registered` and `messaging/invalid-registration-token` errors by returning `{ success: false, staleToken: true }`. All other errors return `{ success: false, error: message }`.
2. Create `apps/web/src/lib/server/notifications/sms.ts` — new `sendSms(phone, body)` function following the exact Twilio raw-fetch pattern from `twilio.ts` (Basic auth, 5s AbortController timeout, dev bypass). Endpoint: `POST https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`. Form-encoded body: `To`, `From` (`TWILIO_FROM_NUMBER`), `Body`. Dev mode logs `[notifications] DEV BYPASS: SMS to ***<last4> — "<body>"`. Do NOT modify the existing `twilio.ts` — keep OTP and SMS as separate modules that share credentials.
3. Create `apps/web/src/lib/server/notifications/templates.ts` — notification body generation. `getNotificationBody(type, locale, params)` returns `{ title: string, body: string }`. Types: `booking_confirmation`, `reminder_24h`, `reminder_1h`, `cancellation`, `reschedule`, `new_booking_staff`. Params: `{ serviceName, staffName, customerName, date, time }`. Locale fallback: customer locale → `de`. Templates are simple string interpolation using a templates map keyed by `${type}_${locale}` with de fallback.
4. Create `apps/web/src/lib/server/notifications/index.ts` — orchestration layer. Functions: (a) `notifyBookingConfirmation(db, tenantId, appointment, customer, staffMember, service)` — creates push + SMS notification records for customer with status `pending`, dispatches push and SMS (fire-and-forget), updates status to `sent` or `failed`. (b) `notifyStaffNewBooking(db, tenantId, appointment, staffMember, service, customer)` — creates in_app notification record for staff (R026). (c) `scheduleReminders(db, tenantId, appointment, customer)` — computes 24h and 1h reminder times from `appointment.startTime`. Skips reminders where time <= now. Calls `getBoss().send('appointment-reminder-24h', payload, { sendAfter: reminderTime, singletonKey: 'appt-${id}-24h' })`. Stores pgBossJobId on the notification record. (d) `cancelReminders(db, tenantId, appointmentId)` — queries notification records for this appointment with status `pending` and a pgBossJobId. Calls `getBoss().cancel(jobId)` for each. Updates status to `cancelled`.
5. Create `apps/web/src/lib/server/jobs/handlers.ts` — pg-boss job handlers. `registerHandlers(boss)` registers workers for `appointment-reminder-24h` and `appointment-reminder-1h` queues. Each handler: loads appointment from DB (check not cancelled/no_show), loads customer, generates localized notification body, dispatches push + SMS, creates/updates notification records. Uses `[pg-boss]` log prefix.
6. Update `apps/web/src/lib/server/jobs/boss.ts` to call `registerHandlers(boss)` after `boss.start()` resolves.

## Must-Haves

- [ ] `sendPush()` with dev-mode bypass and stale-token detection
- [ ] `sendSms()` with dev-mode bypass following existing Twilio pattern
- [ ] Localized notification body templates for all 6 notification types
- [ ] `notifyBookingConfirmation()` creates push + SMS records and dispatches
- [ ] `notifyStaffNewBooking()` creates in_app record for staff (R026)
- [ ] `scheduleReminders()` schedules 24h and 1h reminders via pg-boss sendAfter
- [ ] `cancelReminders()` cancels pending pg-boss jobs and updates notification status
- [ ] Past reminders (time <= now) are skipped, not scheduled
- [ ] Job handlers registered and dispatch notifications on execution
- [ ] All notification functions are fire-and-forget safe (never throw to caller)

## Verification

- `pnpm test --filter @repo/db` — notification-layer tests pass (record creation, scheduling logic, cancellation, past-reminder skip)
- Dev server starts, pg-boss handlers registered (console: `[pg-boss] Registered handler: appointment-reminder-24h`)
- Manually calling `notifyBookingConfirmation()` with test data creates notification records in DB and logs dev bypass messages

## Observability Impact

- Signals added/changed: `[notifications]` prefixed logs for every push/SMS send (success, failure, bypass). `[pg-boss]` logs for handler registration and job execution. Notification records in DB with status transitions (pending → sent/failed).
- How a future agent inspects this: Query `notifications` table by appointmentId to see full notification history. Check `failureReason` column for failed notifications. Check pgboss.job table for scheduled reminders.
- Failure state exposed: Failed notifications have `status: 'failed'` and `failureReason` populated. Stale push tokens trigger `staleToken: true` return. All errors logged with `[notifications]` prefix including masked phone/token.

## Inputs

- `packages/db/src/schema/notifications.ts` — notification table from T01
- `apps/web/src/lib/server/jobs/boss.ts` — pg-boss instance from T01
- `apps/web/src/lib/server/auth/twilio.ts` — existing Twilio pattern to follow (not modify)
- `packages/db/src/client.ts` — `getDb()` for handler DB access

## Expected Output

- `apps/web/src/lib/server/notifications/push.ts` — Firebase push wrapper with dev bypass
- `apps/web/src/lib/server/notifications/sms.ts` — Twilio SMS wrapper with dev bypass
- `apps/web/src/lib/server/notifications/templates.ts` — localized notification body generation
- `apps/web/src/lib/server/notifications/index.ts` — orchestration layer (confirm, staff notify, schedule, cancel)
- `apps/web/src/lib/server/jobs/handlers.ts` — pg-boss reminder job handlers
- `apps/web/src/lib/server/jobs/boss.ts` — updated with handler registration
