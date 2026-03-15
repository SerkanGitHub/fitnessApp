---
estimated_steps: 4
estimated_files: 2
---

# T03: Wire notification triggers into appointment lifecycle and AI tools

**Slice:** S01 — Push & SMS Notifications with Scheduled Reminders
**Milestone:** M003

## Description

Connect the notification service layer (T02) to the real booking flow. When a customer creates, reschedules, or cancels an appointment via the AI chat, fire-and-forget notification triggers dispatch push, SMS, and schedule/cancel reminders. This is the critical wiring that makes notifications actually fire in production — without it, the notification service exists but never gets called.

## Steps

1. In `apps/web/src/lib/server/ai/tools.ts`, update `handleCreateAppointment()`: after the successful `createAppointment()` call and staff/service enrichment, load the customer from DB using `customerId` (if authenticated). Fire-and-forget call: `Promise.resolve().then(async () => { await notifyBookingConfirmation(db, tenantId, appointment, customer, staffMember, service); await notifyStaffNewBooking(db, tenantId, appointment, staffMember, service, customer); await scheduleReminders(db, tenantId, appointment, customer); }).catch(err => console.error('[notifications] trigger error:', err))`. Notification failure must never affect the booking response (D084). If no customer (anonymous booking), skip push/SMS but still create staff notification.

2. In `handleRescheduleAppointment()`: after successful reschedule, fire-and-forget: cancel reminders for old appointment ID (`args.appointmentId`), then send reschedule confirmation notification and schedule new reminders for the new appointment. Load customer for locale and pushToken.

3. In `handleCancelAppointment()`: after successful cancellation, fire-and-forget: cancel reminders for the appointment, send cancellation notification to customer. Load customer for locale and pushToken.

4. Test the full flow manually: create an appointment via chat → check `notifications` table for booking_confirmation (push + sms) + new_booking_staff (in_app) records + two pending reminder records. Reschedule → old reminders cancelled, new ones created, reschedule notification sent. Cancel → reminders cancelled, cancellation notification sent. Console shows `[notifications] DEV BYPASS` logs.

## Must-Haves

- [ ] `handleCreateAppointment` triggers booking confirmation (push + SMS), staff notification (in_app), and schedules 24h + 1h reminders
- [ ] `handleRescheduleAppointment` cancels old reminders, sends reschedule notification, schedules new reminders
- [ ] `handleCancelAppointment` cancels reminders and sends cancellation notification
- [ ] All notification triggers are fire-and-forget — booking operations succeed regardless of notification outcome (D084)
- [ ] Customer loaded from DB to get locale and pushToken for notification dispatch

## Verification

- Manual: Create appointment via chat → `SELECT * FROM notifications WHERE appointment_id = '<id>'` shows 4+ records (push confirm, sms confirm, staff in_app, 24h reminder pending, 1h reminder pending)
- Manual: Reschedule → old reminders status = `cancelled`, new reminders created for new appointment
- Manual: Cancel → reminders status = `cancelled`, cancellation notification created
- Console shows `[notifications] DEV BYPASS` log lines for each push/SMS dispatch
- `pnpm test --filter @repo/db` — all 203 tests pass (no regressions)

## Observability Impact

- Signals added/changed: `[notifications] trigger error: ...` logged when any notification trigger fails. Each booking action now produces observable notification records in DB.
- How a future agent inspects this: Query `notifications` table by `appointment_id` to see every notification for a booking lifecycle event. Status field shows delivery outcome.
- Failure state exposed: Notification trigger errors caught and logged but don't affect appointment operation. Failed individual notifications have `status: 'failed'` with `failureReason`.

## Inputs

- `apps/web/src/lib/server/ai/tools.ts` — existing tool executor with handleCreateAppointment, handleRescheduleAppointment, handleCancelAppointment
- `apps/web/src/lib/server/notifications/index.ts` — notification service from T02
- `packages/db/src/schema/customers.ts` — customer table with pushToken and locale

## Expected Output

- `apps/web/src/lib/server/ai/tools.ts` — updated with notification triggers in all three appointment handlers
- Notification records created in DB for every appointment lifecycle event
- Dev-mode console logs confirming notification dispatch
