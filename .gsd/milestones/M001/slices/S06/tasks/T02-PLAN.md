---
estimated_steps: 5
estimated_files: 3
---

# T02: Create appointment form with sequential service → staff → slot selection

**Slice:** S06 — Admin Dashboard — Appointments & Calendar
**Milestone:** M001

## Description

Build the `AppointmentForm.svelte` component for creating new appointments. This is the most complex form in the admin dashboard because it requires a multi-step sequential flow: select service → select staff (filtered by capability) → select date → fetch available slots → select slot → enter customer info → submit. The form uses `sveltekit-superforms` in SPA mode with `createAppointmentSchema` and `zod4Client`, following the exact pattern established in `ServiceForm.svelte`.

Key complexity: endTime must be computed from the selected slot's startTime plus the service duration. The availability API returns UTC ISO-8601 timestamps that must be displayed as local HH:MM times. Staff filtering by capability requires either a client-side filter (staff who have the selected service as a capability) or an API call.

## Steps

1. **Create `AppointmentForm.svelte` component**: In `apps/web/src/lib/components/admin/`, create the form component. Props: `tenantId`, `services` (ServiceRow[]), `staff` (StaffRow[]), `initialDate` (optional CalendarDate from the selected day), `onSuccess` callback. Use `superForm(defaults(..., zod4Client(createAppointmentSchema)), { SPA: true, validators: zod4Client(createAppointmentSchema), onUpdate })`.

2. **Implement sequential selection UI**:
   - **Service select**: shadcn-svelte `Select` component showing all active services with name + duration + price. On selection, store the service and its `durationMinutes`.
   - **Staff select**: Becomes enabled after service selection. Fetch staff capabilities via `adminFetchJSON('/api/staff?serviceId=...')` or filter from the passed staff list to show only staff who can perform the selected service. Use `Select` component. Include an "Any available" option that omits `staffId` from the availability query.
   - **Date picker**: A small Calendar component (or the same shadcn Calendar) for picking the appointment date. Default to `initialDate` if provided.
   - **Slot select**: When date + service (+ optionally staff) are selected, fetch `GET /api/availability?date=YYYY-MM-DD&serviceId=UUID&staffId=UUID`. Display available slots as a grid/list of time buttons (HH:MM format). On slot selection, populate the hidden `startTime`, compute `endTime` = startTime + serviceDuration, and populate `staffId` from the slot data.
   - **Customer info fields**: `customerName` (required text input), `customerPhone` (optional text input), `notes` (optional textarea).

3. **Implement form submission**: In the `onUpdate` handler: convert startTime + endTime to ISO-8601 strings, POST to `/api/appointments` via `adminFetchJSON`. Handle 409 (SlotConflictError) by showing toast error. On success, show success toast and call `onSuccess()`.

4. **Wire into appointments page**: In `+page.svelte`, add a `Dialog.Root` with trigger button "Neuer Termin" (PlusIcon) in the page header. Pass `tenantId`, `services`, `staff`, and the currently selected date to `AppointmentForm`. On success, close dialog and refetch appointments data via `invalidateAll()`.

5. **Verify**: `pnpm --filter web build` passes. Create an appointment through the full flow. Verify it appears in the day detail. Attempt to create a conflicting appointment — verify toast error appears.

## Must-Haves

- [ ] `AppointmentForm.svelte` extracted as separate component (project convention)
- [ ] Service select shows all active services with name, duration, price
- [ ] Staff select filters to capable staff for the chosen service
- [ ] Date selection triggers availability fetch from API
- [ ] Available slots displayed as selectable time options
- [ ] endTime auto-computed from startTime + service duration
- [ ] Customer name required, phone and notes optional
- [ ] Form submits via `POST /api/appointments` with correct payload
- [ ] 409 conflict error surfaced as toast message
- [ ] Dialog closes and data refreshes on successful creation

## Verification

- `pnpm --filter web build` — passes without errors
- Full creation flow: select service → select staff → pick date → pick slot → enter customer name → submit → appointment appears in calendar day view
- Conflict handling: attempt to book an already-occupied slot → toast error shown, form not closed
- Form resets when dialog is reopened after successful creation

## Observability Impact

- Signals added/changed: `POST /api/appointments` calls visible in network tab; 201 = success, 409 = conflict with descriptive message in toast
- How a future agent inspects this: Network tab shows the exact POST payload (staffId, serviceId, startTime, endTime, customerName); toast message shows exact error string on failure
- Failure state exposed: 409 conflict error message includes staffId and date for diagnostic correlation (from S04 API); validation errors shown inline via formsnap

## Inputs

- `apps/web/src/lib/components/admin/ServiceForm.svelte` — pattern for superforms SPA mode form component
- `apps/web/src/lib/validation/schemas.ts` — `createAppointmentSchema`
- `apps/web/src/routes/admin/appointments/+page.ts` — `ServiceRow`, `StaffRow` types (from T01)
- `apps/web/src/routes/admin/appointments/+page.svelte` — page to wire the dialog into (from T01)
- `GET /api/availability?date=&serviceId=&staffId=` — availability endpoint returning `{ data: slots[] }` with `{ staffId, startTime, endTime }`
- `POST /api/appointments` — creation endpoint

## Expected Output

- `apps/web/src/lib/components/admin/AppointmentForm.svelte` — new multi-step appointment creation form
- `apps/web/src/routes/admin/appointments/+page.svelte` — updated with create dialog integration
