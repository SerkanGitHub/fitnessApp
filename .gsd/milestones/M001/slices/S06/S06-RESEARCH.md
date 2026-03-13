# S06: Admin Dashboard — Appointments & Calendar — Research

**Date:** 2026-03-12

## Summary

S06 wires the scheduling engine (S04) and appointment CRUD APIs into the admin dashboard (S05) to deliver a calendar view with appointment management. The core challenge is building a calendar UI that shows real appointment data with day-level indicators, a day-detail view listing appointments with staff/service context, and forms for creating, rescheduling, and canceling appointments — all following the established S05 patterns.

All backend APIs are complete and proven: `GET /api/availability`, `GET /api/appointments`, `POST /api/appointments`, `DELETE /api/appointments/[id]`, and `POST /api/appointments/[id]/reschedule`. The shadcn-svelte `Calendar` component (bits-ui) is available with `@internationalized/date` as a transitive dependency. The admin layout shell, navigation, fetch wrapper, and component patterns are all established from S05.

The main technical risks are: (1) bridging between `@internationalized/date` `DateValue` types used by the Calendar component and the ISO-8601 date strings used by the API, (2) the appointment creation form needing service/staff selection that feeds into availability queries before slot selection, and (3) making the calendar responsive for mobile use (R018).

## Recommendation

Build a calendar page at `/admin/appointments` with three layers:

1. **Month calendar** — shadcn-svelte `Calendar` component with custom `day` snippet showing appointment count indicators per day. Uses `weekStartsOn: 1` for European Monday-first display (matches D044 convention). Fetches appointments for the visible month range.

2. **Day detail panel** — When a day is selected, show a list of that day's appointments in a card/panel below (or beside on desktop) the calendar. Each appointment shows time, service name, staff name, customer name, status badge, and action buttons (reschedule, cancel).

3. **Appointment forms** — Create/reschedule forms in dialogs (matching S05 pattern). Create form has service select → staff select (filtered by capability) → date picker → available slot select → customer info. Reschedule form shows new date picker → available slot select. Both use `sveltekit-superforms` in SPA mode.

Add a "Termine" (Appointments) nav item to the admin sidebar. Follow the same `+page.ts` with `ssr: false` and `adminFetchJSON` pattern established in S05.

## Don't Hand-Roll

| Problem | Existing Solution | Why Use It |
|---------|------------------|------------|
| Calendar month grid | shadcn-svelte `Calendar` (bits-ui) | Already in `packages/ui`, renders month grid with day selection, prev/next navigation, locale support |
| Date math (CalendarDate, today) | `@internationalized/date` | Already a transitive dep of bits-ui; `CalendarDate`, `today()`, `getLocalTimeZone()` handle date creation without timezone bugs |
| Form validation | `sveltekit-superforms` SPA mode + `zod4Client` | Established pattern in all S05 forms; `createAppointmentSchema` and `rescheduleAppointmentSchema` already exist |
| Toast notifications | `svelte-sonner` | Already mounted in admin layout, all S05 forms use it |
| Status badges | shadcn-svelte `Badge` | Already used in services/staff pages for active/inactive |
| Select dropdowns | shadcn-svelte `Select` | Available in packages/ui; staff/service selection |

## Existing Code and Patterns

### APIs (consume as-is)

- `apps/web/src/routes/api/appointments/+server.ts` — `GET` with `?from=&to=&staffId=&status=` filters, `POST` for creation. Returns `{ data: [...] }` envelope.
- `apps/web/src/routes/api/appointments/[id]/+server.ts` — `DELETE` for cancellation. Returns `{ data: appointment }`.
- `apps/web/src/routes/api/appointments/[id]/reschedule/+server.ts` — `POST` with `{ startTime, endTime, staffId? }`. Returns `{ data: appointment }`.
- `apps/web/src/routes/api/availability/+server.ts` — `GET ?date=YYYY-MM-DD&serviceId=&staffId=`. Returns `{ data: slots[] }` with `{ staffId, startTime, endTime }`.
- `apps/web/src/routes/api/services/+server.ts` — `GET` returns all active services.
- `apps/web/src/routes/api/staff/+server.ts` — `GET` returns all active staff.

### Validation Schemas (reuse)

- `apps/web/src/lib/validation/schemas.ts` — `createAppointmentSchema`, `rescheduleAppointmentSchema`, `availabilityQuerySchema` already defined.

### Admin Patterns (follow exactly)

- `apps/web/src/lib/admin/api.ts` — `adminFetchJSON<T>(path, tenantId, opts?)` for typed API calls. All data fetching goes through this.
- `apps/web/src/routes/admin/services/+page.ts` — Pattern: `ssr: false`, `parent()` for `tenantId`, `adminFetchJSON` for data, typed interfaces exported.
- `apps/web/src/lib/components/admin/ServiceForm.svelte` — Form pattern: `superForm(defaults(..., zod4Client(schema)), { SPA: true, validators: zod4Client(schema), onUpdate })`. Uses `Form.Field` → `Form.Control` → `Form.Label` + input → `Form.FieldErrors`.
- `apps/web/src/routes/admin/services/+page.svelte` — List pattern: page header with title + create button, table with rows, dialogs for create/edit, AlertDialog for destructive actions.
- `apps/web/src/lib/components/admin/EmptyState.svelte` — Shared empty state with icon, title, description, optional CTA.

### Calendar Component

- `packages/ui/src/components/ui/calendar/calendar.svelte` — shadcn-svelte Calendar wrapping bits-ui `Calendar`. Accepts `value` (bindable `DateValue`), `locale`, `weekStartsOn`, and a `day` snippet for custom day rendering. The `day` snippet receives `{ day: DateValue; outsideMonth: boolean }`.
- `@internationalized/date` — Available at `node_modules/.pnpm/@internationalized+date@3.12.0`. Use `CalendarDate`, `today(getLocalTimeZone())`, `DateFormatter`, `getLocalTimeZone()`. Convert between `CalendarDate` and JS `Date`/ISO strings.

### Navigation Integration

- `apps/web/src/routes/admin/+layout.svelte` — Sidebar nav items array. Add appointments entry here with `CalendarIcon` from `@lucide/svelte`.

## Constraints

- **`@internationalized/date` is a peer dep, not a direct dep** — bits-ui Calendar uses `DateValue` types from `@internationalized/date`. The package is resolved in the pnpm store but may need to be added as a direct dependency of `apps/web` (or `packages/ui`) for imports in page code. Check if it resolves from bits-ui's hoisted deps first; if not, `pnpm --filter web add @internationalized/date`.
- **UTC date convention (D028)** — All date strings are `YYYY-MM-DD` in UTC. The scheduling engine uses UTC (`new Date(date).getUTCDay()`). When converting `CalendarDate` to API date params, use `calendarDate.toString()` which produces `YYYY-MM-DD` without timezone issues.
- **Time strings are HH:MM:SS for API (D035)** — The availability API returns ISO-8601 datetime strings for `startTime`/`endTime`. Display should format to local `HH:MM`.
- **Appointment status enum** — `scheduled`, `confirmed`, `in_progress`, `completed`, `cancelled`, `no_show`. Only `cancelled` and `no_show` are non-blocking for scheduling (D032). The calendar should display all non-cancelled appointments, with visual status indicators.
- **Base locale is `de` per AGENTS.md** — All new i18n keys must be added to `de.json` first (source of truth), then `en.json`. Currently 110 keys in each. The `project.inlang/settings.json` shows `baseLocale: "en"` but AGENTS.md overrides with `de` as source of truth for key authoring.
- **Form components must be extracted** — Per project conventions, forms go in `$lib/components/admin/` as separate `.svelte` files (e.g., `AppointmentForm.svelte`, `RescheduleForm.svelte`).
- **Icons from `@lucide/svelte`** — Use `CalendarIcon` or `CalendarDaysIcon` for nav, status-specific icons for appointment states.
- **weekStartsOn: 1** — European convention (Monday first), matching D044's `dayOrder = [1,2,3,4,5,6,0]` pattern used in ShiftEditor.

## Common Pitfalls

- **CalendarDate ↔ Date conversion** — `CalendarDate` from `@internationalized/date` is NOT a JS `Date`. To get an ISO date string: `calendarDate.toString()` → `"2026-03-15"`. To create from string: `new CalendarDate(year, month, day)` or `parseDate("2026-03-15")`. Do NOT use `new Date()` for this — it introduces timezone drift.
- **Fetching appointments for calendar range** — Must fetch the full visible month range (may include days from previous/next month). Use the first visible day and last visible day as `from`/`to` params. The `Calendar` component's `placeholder` tracks the currently displayed month.
- **Availability query requires a date** — The `GET /api/availability` endpoint requires a `date` param. Slot selection in the create form must first have a date selected before fetching slots. This creates a sequential UX: pick service → pick staff (optional) → pick date → load slots → pick slot.
- **Appointment creation needs computed endTime** — The API requires both `startTime` and `endTime`. The endTime must be computed from `startTime + serviceDuration`. Fetch service duration when service is selected, then compute `endTime` from the selected slot's start time.
- **Buffer minutes default** — The seed data has buffer minutes on some appointments. The create form should either default to 0 or let admin set it. Keep it optional with a sensible default (e.g., service's buffer or 0).
- **Slot times are UTC** — The availability API returns `startTime`/`endTime` as ISO-8601 UTC timestamps. Display must convert to local time for the admin. Use `toLocaleTimeString()` or `Intl.DateTimeFormat` with the appropriate locale.

## Open Risks

- **`@internationalized/date` import resolution** — Needs verification that `apps/web` can import from `@internationalized/date` without adding it as a direct dependency. If not, it's a one-line pnpm add.
- **Calendar performance with many appointments** — Fetching all appointments for a month range and computing per-day counts is O(n). For a typical salon (~10-20 appointments/day × 30 days = 300-600 rows), this is fine. No pagination needed for M001.
- **Walk-in visual distinction** — The slice description mentions "see walk-in slot availability." Need to decide how to show walk-ins differently from regular appointments on the calendar/day view. A simple `Badge variant="outline"` with "Walk-in" text should suffice.
- **Reschedule UX complexity** — Rescheduling requires picking a new date + slot. This is essentially the same flow as creating but pre-populated with existing appointment data. Consider reusing the same slot-selection component.
- **No appointment GET-by-ID endpoint** — The current API has `GET /api/appointments` (list) but no `GET /api/appointments/[id]` (single). For reschedule, we can use the data already loaded in the day view. If needed, add a GET handler to the existing `[id]/+server.ts`.

## Skills Discovered

| Technology | Skill | Status |
|------------|-------|--------|
| SvelteKit | `spences10/svelte-skills-kit@sveltekit-structure` (268 installs) | available — not installed |
| shadcn-ui | `bobmatnyc/claude-mpm-skills@shadcn-ui` (224 installs) | available — not installed |
| Frontend design | `frontend-design` | installed (in `<available_skills>`) |

The installed `frontend-design` skill is available for UI polish if needed. The SvelteKit and shadcn-ui skills are available but the project already has well-established patterns from S05; they're unlikely to add value given the existing codebase conventions.

## Sources

- Bits UI Calendar API docs (source: [bits-ui.com/docs/components/calendar](https://www.bits-ui.com/docs/components/calendar)) — Calendar.Root props including `weekStartsOn`, `day` snippet, `value`/`placeholder` binding, `locale`, `isDateDisabled`/`isDateUnavailable` functions
- S04 task summaries — scheduling engine (`getAvailableSlots`), appointment CRUD with advisory locks, API route contracts
- S05 task summaries — admin layout patterns, form patterns with superforms SPA mode, fetch wrapper, i18n key conventions
- Existing codebase exploration — all API endpoints, validation schemas, admin components, calendar component source
