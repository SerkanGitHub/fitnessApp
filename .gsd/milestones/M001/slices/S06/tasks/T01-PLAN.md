---
estimated_steps: 5
estimated_files: 5
---

# T01: Appointments page scaffold, nav integration, and day-detail data loading

**Slice:** S06 — Admin Dashboard — Appointments & Calendar
**Milestone:** M001

## Description

Create the `/admin/appointments` route with the shadcn-svelte Calendar component showing a month view with per-day appointment count indicators, a day-detail panel listing appointments for the selected day, and the "Termine" sidebar nav entry. This establishes the data-fetching and display foundation that T02 and T03 build upon.

The Calendar component uses `@internationalized/date` `DateValue` types, which must be bridged to the ISO-8601 date strings the API expects. Add `@internationalized/date` as a direct dependency of `apps/web` (it's a transitive dep of bits-ui but not importable directly — confirmed in research).

## Steps

1. **Add `@internationalized/date` dependency**: Run `pnpm --filter web add @internationalized/date`. This enables direct imports of `CalendarDate`, `today`, `getLocalTimeZone`, `parseDate` in page code.

2. **Add sidebar nav entry**: In `apps/web/src/routes/admin/+layout.svelte`, import `CalendarDaysIcon` from `@lucide/svelte` and add a nav item `{ href: '/admin/appointments', label: m.admin_nav_appointments(), icon: CalendarDaysIcon, exact: false }` after the hours entry. Add the i18n key `admin_nav_appointments` to both `de.json` ("Termine") and `en.json` ("Appointments").

3. **Create `+page.ts` data loader**: Create `apps/web/src/routes/admin/appointments/+page.ts` following the S05 pattern — `ssr: false`, `parent()` for `tenantId`, fetch appointments for the current month range using `adminFetchJSON('/api/appointments?from=YYYY-MM-DD&to=YYYY-MM-DD')`, also fetch services and staff for display-name lookup. Export typed interfaces (`AppointmentRow`, `ServiceRow`, `StaffRow`). Compute the from/to range as the first day of the current month to the last day (with a few days buffer for calendar visibility).

4. **Create `+page.svelte` with Calendar and day detail**: Build the page with:
   - Page header: "Termine" title + "Neuer Termin" create button (button wired in T02)
   - shadcn-svelte `Calendar` with `weekStartsOn={1}`, `locale="de-DE"`, bindable `value` (selected date) and `placeholder` (displayed month)
   - Custom `day` snippet: show the day number plus a small dot/badge when appointments exist for that day (lookup from a `Map<string, number>` of date → count built from the fetched appointments array)
   - Day detail panel below (or beside on desktop): when a day is selected, filter appointments for that date and render as cards showing formatted time (HH:MM), service name (looked up from services), staff name (looked up from staff), customer name, status Badge (color-coded: scheduled=default, confirmed=blue, in_progress=yellow, completed=green, cancelled=muted, no_show=red), walk-in Badge (outline) if `isWalkIn` is true
   - Empty state (using `EmptyState` component) when no appointments exist for the selected day
   - Month navigation: when the user navigates to a different month (Calendar `placeholder` changes), refetch appointments for the new month range using `$effect`

5. **Verify**: Run `pnpm --filter web build`. Start dev server, navigate to `/admin/appointments`, confirm calendar renders with seed data indicators, day selection shows appointment details.

## Must-Haves

- [ ] `@internationalized/date` added as direct dependency of `apps/web`
- [ ] "Termine" nav item visible in sidebar with CalendarDaysIcon
- [ ] Calendar renders with Monday-first week layout (`weekStartsOn: 1`)
- [ ] Days with appointments show visual count indicator
- [ ] Clicking a day shows filtered appointment list with service name, staff name, time, status, walk-in badge
- [ ] Month navigation refetches appointment data for the new range
- [ ] `AppointmentRow`, `ServiceRow`, `StaffRow` types exported from `+page.ts`

## Verification

- `pnpm --filter web build` — passes without errors
- Navigate to `/admin/appointments` — calendar visible with seed data
- Click a day with seed appointments — appointment cards appear in day detail panel
- Navigate to a different month — data refetches (no stale data)
- Sidebar shows "Termine" nav item that highlights when on the appointments page

## Observability Impact

- Signals added/changed: Appointment data fetched via `adminFetchJSON` — errors surface as thrown exceptions (caught by SvelteKit error boundary or toast in downstream tasks)
- How a future agent inspects this: Network tab shows `GET /api/appointments?from=...&to=...`, `GET /api/services`, `GET /api/staff` calls; calendar state inspectable via Svelte devtools or `$state` inspection
- Failure state exposed: If API returns error, the page will show an unhandled error (acceptable for T01 — error handling polished in T04)

## Inputs

- `apps/web/src/routes/admin/+layout.svelte` — existing sidebar nav structure to extend
- `apps/web/src/routes/admin/services/+page.ts` — pattern for `ssr: false` + `adminFetchJSON` data loading
- `@repo/ui/components/ui/calendar` — Calendar component with `day` snippet, `weekStartsOn`, `locale`, `value`, `placeholder` props
- `apps/web/src/routes/api/appointments/+server.ts` — `GET` endpoint with `from`/`to` query params
- `apps/web/src/lib/components/admin/EmptyState.svelte` — shared empty state component
- Seed data: "Salon Bella" tenant has 2 appointments in the database

## Expected Output

- `apps/web/package.json` — updated with `@internationalized/date` dependency
- `apps/web/src/routes/admin/+layout.svelte` — updated with appointments nav item
- `apps/web/src/routes/admin/appointments/+page.ts` — new page loader with typed interfaces
- `apps/web/src/routes/admin/appointments/+page.svelte` — new page with calendar + day detail
- `apps/web/messages/de.json` — new key `admin_nav_appointments`
- `apps/web/messages/en.json` — new key `admin_nav_appointments`
