---
estimated_steps: 5
estimated_files: 3
---

# T03: Reschedule and cancel appointment actions

**Slice:** S06 — Admin Dashboard — Appointments & Calendar
**Milestone:** M001

## Description

Complete the appointment lifecycle by adding reschedule and cancel actions to each appointment card in the day detail panel. Reschedule opens a dialog with a `RescheduleForm.svelte` component that lets the admin pick a new date and available slot. Cancel opens an AlertDialog for confirmation, then calls `DELETE /api/appointments/[id]`. Both actions refresh the calendar data and show toast notifications.

## Steps

1. **Create `RescheduleForm.svelte` component**: In `apps/web/src/lib/components/admin/`, create the reschedule form. Props: `tenantId`, `appointment` (the appointment being rescheduled with its service/staff info), `serviceDuration` (minutes, for computing endTime), `onSuccess` callback. Use `superForm(defaults(..., zod4Client(rescheduleAppointmentSchema)), { SPA: true, validators: zod4Client(rescheduleAppointmentSchema), onUpdate })`.
   - Show current appointment info at the top (service name, staff name, current date/time) as read-only context.
   - Date picker (Calendar or date input) for the new date, defaulting to the appointment's current date.
   - When date is selected, fetch `GET /api/availability?date=YYYY-MM-DD&serviceId=UUID&staffId=UUID` to get available slots for the same staff member and service.
   - Slot select: show available times as selectable options. Pre-compute endTime from selected startTime + service duration.
   - On submit: POST to `/api/appointments/[id]/reschedule` with `{ startTime, endTime, staffId? }`. Handle 409 (conflict) and 404 (not found) as toast errors.

2. **Add reschedule dialog to appointment cards**: In `+page.svelte`, add a reschedule button (CalendarClockIcon or similar) to each non-cancelled/non-completed appointment card. Clicking opens a `Dialog` containing the `RescheduleForm` pre-populated with the appointment data. On success, close dialog and refetch data via `invalidateAll()`.

3. **Add cancel action with AlertDialog**: Add a cancel button (XIcon or TrashIcon) to each non-cancelled appointment card. Clicking opens an `AlertDialog` (matching S05 deactivation pattern) asking for confirmation. On confirm, call `adminFetch('DELETE /api/appointments/[id]', tenantId)`. On success, show success toast and refetch data. On error (404), show error toast.

4. **Conditional action visibility**: Only show reschedule/cancel buttons for appointments with actionable statuses (`scheduled`, `confirmed`, `in_progress`). Hide for `cancelled`, `completed`, `no_show`. Cancelled appointments should have a muted/strikethrough visual treatment in the day view.

5. **Verify**: `pnpm --filter web build` passes. Reschedule an appointment — old slot freed, new slot shows in day detail. Cancel an appointment — status updates, action buttons hidden, visual treatment changes.

## Must-Haves

- [ ] `RescheduleForm.svelte` extracted as separate component (project convention)
- [ ] Reschedule shows current appointment context + new date/slot picker
- [ ] Reschedule uses availability API for slot selection
- [ ] Reschedule endTime computed from startTime + service duration
- [ ] Cancel uses AlertDialog confirmation pattern
- [ ] Both actions call correct API endpoints (POST reschedule, DELETE cancel)
- [ ] 409/404 errors surfaced as toast messages
- [ ] Data refreshes after both actions
- [ ] Action buttons hidden for cancelled/completed/no_show appointments
- [ ] Cancelled appointments have muted visual treatment

## Verification

- `pnpm --filter web build` — passes without errors
- Reschedule flow: click reschedule → pick new date → select slot → submit → appointment moves to new time in day view
- Cancel flow: click cancel → confirm in AlertDialog → appointment shows as cancelled with muted styling, action buttons gone
- Error handling: attempt to reschedule to a conflicting slot → toast error

## Observability Impact

- Signals added/changed: `POST /api/appointments/[id]/reschedule` and `DELETE /api/appointments/[id]` visible in network tab with full request/response
- How a future agent inspects this: Network tab shows the reschedule payload and cancel request; toasts show exact error strings; appointment status in day view reflects current state
- Failure state exposed: 409 conflict error on reschedule includes diagnostic context; 404 on cancel indicates stale data (appointment already removed or status changed)

## Inputs

- `apps/web/src/lib/components/admin/ServiceForm.svelte` — superforms pattern reference
- `apps/web/src/routes/admin/services/+page.svelte` — AlertDialog deactivation pattern reference
- `apps/web/src/lib/validation/schemas.ts` — `rescheduleAppointmentSchema`
- `apps/web/src/routes/admin/appointments/+page.svelte` — page with day detail cards (from T01, T02)
- `POST /api/appointments/[id]/reschedule` — reschedule endpoint
- `DELETE /api/appointments/[id]` — cancel endpoint

## Expected Output

- `apps/web/src/lib/components/admin/RescheduleForm.svelte` — new reschedule form with date/slot selection
- `apps/web/src/routes/admin/appointments/+page.svelte` — updated with reschedule dialog, cancel AlertDialog, conditional action visibility, cancelled appointment styling
