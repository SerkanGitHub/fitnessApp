# S06: Admin Dashboard — Appointments & Calendar

**Goal:** Admin can view appointments on a calendar, create new appointments, reschedule and cancel existing ones, and see walk-in slot availability — all through the web dashboard.
**Demo:** Navigate to `/admin/appointments`, see a month calendar with per-day appointment count indicators. Click a day to see that day's appointments listed with service, staff, customer, status, and walk-in badge. Create a new appointment via dialog (service → staff → date → slot → customer info). Reschedule an existing appointment to a new slot. Cancel an appointment. All changes reflect immediately in the calendar and day view.

## Must-Haves

- Calendar page at `/admin/appointments` with month view using shadcn-svelte Calendar component (Monday-first per D044)
- Per-day appointment count indicators on calendar day cells
- Day detail panel showing appointments for the selected day (time, service, staff, customer, status badge, walk-in badge)
- Create appointment dialog with sequential flow: service → staff (filtered by capability) → date → available slots → customer info
- Reschedule appointment dialog with new date → available slot selection
- Cancel appointment with confirmation dialog (AlertDialog pattern from S05)
- "Termine" nav item in admin sidebar with CalendarDaysIcon
- All display strings use paraglide i18n (de.json source of truth, en.json synchronized)
- Mobile-responsive layout (R018)
- Forms extracted as separate components: `AppointmentForm.svelte`, `RescheduleForm.svelte`
- `@internationalized/date` added as direct dependency of `apps/web` for CalendarDate ↔ ISO-string conversion

## Proof Level

- This slice proves: integration (real UI wired to real API endpoints against real PostgreSQL)
- Real runtime required: yes (dev server + seeded database for manual verification)
- Human/UAT required: yes (final visual/UX verification via browser)

## Verification

- `pnpm --filter web build` — builds without errors (proves all imports, types, and i18n keys resolve)
- Manual: navigate to `/admin/appointments`, calendar renders with day indicators for seed appointment data
- Manual: click a day with appointments → day detail panel shows appointment cards with service name, staff name, time, status badge
- Manual: create a new appointment via dialog (select service → staff → date → slot → customer info → submit → appears in day view)
- Manual: reschedule an existing appointment → old slot freed, new slot occupied
- Manual: cancel an appointment → status changes to cancelled, visual indicator updates
- Manual: mobile viewport (390px) — calendar and day view usable, sidebar as sheet overlay
- i18n: `jq 'keys | length' apps/web/messages/de.json` equals `jq 'keys | length' apps/web/messages/en.json` (key count matches)
- At least one failure-path check: create appointment for an already-occupied slot → 409 conflict surfaced as toast error

## Observability / Diagnostics

- Runtime signals: API error responses (`{ error: string }`) surfaced as toast notifications via svelte-sonner; HTTP status codes (409 conflict, 404 not found) indicate specific failure modes
- Inspection surfaces: Network tab shows all `/api/appointments`, `/api/availability`, `/api/services`, `/api/staff` requests with request/response payloads; calendar day counts are derived from fetched data (inspectable in component state)
- Failure visibility: Toast messages surface the exact API error string; 409 conflict includes staffId + date in message (from S04); form validation errors shown inline via superforms/formsnap
- Redaction constraints: Customer phone numbers displayed in UI but never logged to console; no secrets in API payloads

## Integration Closure

- Upstream surfaces consumed:
  - `GET /api/appointments?from=&to=` — list appointments for calendar range
  - `POST /api/appointments` — create appointment
  - `DELETE /api/appointments/[id]` — cancel appointment
  - `POST /api/appointments/[id]/reschedule` — reschedule appointment
  - `GET /api/availability?date=&serviceId=&staffId=` — fetch available slots
  - `GET /api/services` — service list for form select
  - `GET /api/staff` — staff list for form select
  - `$lib/admin/api.ts` — `adminFetchJSON`, `adminFetch` wrappers
  - `$lib/validation/schemas.ts` — `createAppointmentSchema`, `rescheduleAppointmentSchema`
  - `@repo/ui/components/ui/calendar` — shadcn-svelte Calendar component
  - Admin layout shell, sidebar nav, Dialog/AlertDialog/Badge/Table/Button patterns from S05
- New wiring introduced in this slice: Calendar page route + data fetching, appointment form components with availability queries, sidebar nav entry for appointments
- What remains before the milestone is truly usable end-to-end: nothing — S06 is the final slice; completing it satisfies the milestone definition of done (service → stylist → shifts/hours → availability → book → see on calendar → reschedule → cancel all through admin UI)

## Tasks

- [x] **T01: Appointments page scaffold, nav integration, and day-detail data loading** `est:1h`
  - Why: Establishes the `/admin/appointments` route with calendar component, day selection, and data fetching — the foundation all other tasks build on. Also adds the sidebar nav entry.
  - Files: `apps/web/src/routes/admin/appointments/+page.ts`, `apps/web/src/routes/admin/appointments/+page.svelte`, `apps/web/src/routes/admin/+layout.svelte`, `apps/web/package.json`
  - Do: Add `@internationalized/date` as direct dep. Create `+page.ts` with `ssr: false` that fetches appointments for the current month range and services/staff for display names. Create `+page.svelte` with shadcn-svelte Calendar (weekStartsOn: 1, locale: de-DE), custom `day` snippet showing appointment count dots, and a day-detail panel below showing appointments for the selected day as cards with time, service, staff, customer, status badge, walk-in badge. Add "Termine" nav item with CalendarDaysIcon to sidebar. Handle month navigation by refetching appointments for the new visible range.
  - Verify: `pnpm --filter web build` passes. Navigate to `/admin/appointments` — calendar renders, seed appointments show count indicators, clicking a day shows appointment details.
  - Done when: Calendar page displays real appointment data from API with day indicators and a working day-detail panel.

- [x] **T02: Create appointment form with sequential service → staff → slot selection** `est:1.5h`
  - Why: The appointment creation flow requires a multi-step form (service → staff → date → slot → customer info) with dynamic availability queries. This is the most complex form in the admin dashboard.
  - Files: `apps/web/src/lib/components/admin/AppointmentForm.svelte`, `apps/web/src/routes/admin/appointments/+page.svelte`
  - Do: Create `AppointmentForm.svelte` using superforms SPA mode with `createAppointmentSchema` + `zod4Client`. Service select loads from passed services prop. Staff select filters by capability for the chosen service (fetch `/api/staff?serviceId=`... or filter client-side from staff with capabilities). Date picker triggers availability fetch (`GET /api/availability?date=&serviceId=&staffId=`). Slot select shows available start times. Customer name + phone fields. On submit: compute endTime from startTime + service duration, POST to `/api/appointments`, show toast, close dialog, refresh data. Wire into `+page.svelte` with Dialog trigger "Neuer Termin" button in page header.
  - Verify: `pnpm --filter web build` passes. Create an appointment through the dialog — select service, staff, date, slot, enter customer info, submit. Appointment appears in day view. Attempt to book a conflicting slot — toast shows 409 error.
  - Done when: New appointments can be created through the form with real availability data, and conflicts are handled gracefully.

- [x] **T03: Reschedule and cancel appointment actions** `est:1h`
  - Why: Completes the appointment lifecycle. Reschedule requires a new date/slot selection form. Cancel requires a confirmation dialog. Both must refresh the calendar data after success.
  - Files: `apps/web/src/lib/components/admin/RescheduleForm.svelte`, `apps/web/src/routes/admin/appointments/+page.svelte`
  - Do: Create `RescheduleForm.svelte` using superforms SPA mode with `rescheduleAppointmentSchema` + `zod4Client`. Shows current appointment info (service, staff, time). Date picker + slot select (same availability pattern as create). On submit: POST to `/api/appointments/[id]/reschedule` with new startTime, endTime (computed from service duration). Add reschedule button per appointment card in day view that opens Dialog with RescheduleForm. Add cancel button per appointment card that opens AlertDialog with confirmation. Cancel calls `DELETE /api/appointments/[id]`. Both actions refresh calendar data and show toast. Only non-cancelled appointments show action buttons.
  - Verify: `pnpm --filter web build` passes. Reschedule an appointment to a new slot — old time freed, new time occupied. Cancel an appointment — status changes, actions hidden.
  - Done when: Full appointment lifecycle (create → view → reschedule → cancel) works through the UI.

- [x] **T04: i18n keys (de.json + en.json) and mobile responsiveness polish** `est:45m`
  - Why: All display strings must use paraglide i18n per project conventions. Mobile responsiveness (R018) must be verified and polished. This task adds all i18n keys used by T01-T03 and ensures the calendar/day-view/forms are usable on mobile.
  - Files: `apps/web/messages/de.json`, `apps/web/messages/en.json`, `apps/web/src/routes/admin/appointments/+page.svelte`, `apps/web/src/lib/components/admin/AppointmentForm.svelte`, `apps/web/src/lib/components/admin/RescheduleForm.svelte`
  - Do: Add all appointment-related i18n keys to de.json (source of truth) and en.json. Replace any remaining hardcoded strings in T01-T03 files with `m.key()` calls. Ensure calendar fits mobile viewport (responsive width). Day detail cards stack vertically. Dialogs use responsive max-width. Verify key counts match between de.json and en.json. Run `pnpm --filter web build` to confirm all keys resolve.
  - Verify: `pnpm --filter web build` passes. `jq 'keys | length'` de.json equals en.json. Mobile viewport (390px): calendar renders, day view scrolls, dialogs usable. No hardcoded display strings in appointment components.
  - Done when: All strings are i18n-ized, key counts match, and mobile layout is polished.

## Files Likely Touched

- `apps/web/package.json` — add `@internationalized/date` direct dependency
- `apps/web/src/routes/admin/+layout.svelte` — add "Termine" nav item
- `apps/web/src/routes/admin/appointments/+page.ts` — page load with appointment/service/staff data
- `apps/web/src/routes/admin/appointments/+page.svelte` — calendar, day detail, create/reschedule/cancel dialogs
- `apps/web/src/lib/components/admin/AppointmentForm.svelte` — create appointment form
- `apps/web/src/lib/components/admin/RescheduleForm.svelte` — reschedule appointment form
- `apps/web/messages/de.json` — new i18n keys (source of truth)
- `apps/web/messages/en.json` — translated i18n keys
