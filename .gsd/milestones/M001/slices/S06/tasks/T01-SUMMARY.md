---
id: T01
parent: S06
milestone: M001
provides:
  - /admin/appointments route with Calendar + day-detail panel
  - sidebar nav entry "Termine" with CalendarDaysIcon
  - +page.ts loader fetching appointments, services, staff
  - AppointmentRow, ServiceRow, StaffRow exported types
  - month navigation refetch via $effect
  - 19 new i18n keys for appointments (de + en)
key_files:
  - apps/web/src/routes/admin/appointments/+page.ts
  - apps/web/src/routes/admin/appointments/+page.svelte
  - apps/web/src/routes/admin/+layout.svelte
key_decisions:
  - Added bits-ui as direct dependency of apps/web to enable CalendarPrimitive.Day usage in custom day snippet
  - Added @internationalized/date as direct dependency of both apps/web and @repo/ui (was missing from @repo/ui despite being imported by shadcn calendar)
  - Status badges use colored outline variant with custom Tailwind classes per status rather than relying on limited Badge variants
patterns_established:
  - CalendarPrimitive.Day inside day snippet for custom calendar cells with appointment indicators
  - dateValueToISO helper for bridging @internationalized/date DateValue to ISO strings
  - $effect-based month navigation refetch pattern for calendar data
  - Per-day appointment count Map derived from appointments array
observability_surfaces:
  - Network tab shows GET /api/appointments?from=...&to=..., GET /api/services?all=true, GET /api/staff?all=true
  - Appointment data inspectable through dayCountMap and dayAppointments derived state
  - API errors throw (caught by SvelteKit error boundary) — no custom error handling yet (T04 scope)
duration: 30m
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T01: Appointments page scaffold, nav integration, and day-detail data loading

**Built /admin/appointments route with shadcn Calendar (Monday-first, de-DE locale), per-day appointment dot indicators, day-detail panel with appointment cards showing time/service/staff/customer/status/walk-in, and sidebar nav entry.**

## What Happened

1. Added `@internationalized/date` as direct dependency of `apps/web` (and `@repo/ui` where it was missing despite being imported by the shadcn calendar component).
2. Added `bits-ui` as direct dependency of `apps/web` to enable `CalendarPrimitive.Day` usage in custom day snippets.
3. Added "Termine" nav entry with `CalendarDaysIcon` to the admin sidebar layout after the hours entry.
4. Created `+page.ts` with `ssr: false` loader that fetches appointments (with 7-day buffer around current month), services, and staff via `adminFetchJSON`. Exports `AppointmentRow`, `ServiceRow`, `StaffRow` interfaces.
5. Created `+page.svelte` with:
   - Page header with title, subtitle, and "Neuer Termin" button (wired in T02)
   - shadcn Calendar with `weekStartsOn={1}`, `locale="de-DE"`, custom `day` snippet showing dot indicator for days with appointments
   - Day-detail panel listing appointments for selected day as cards with formatted time range, service name (looked up from services), staff name (with icon), customer name, color-coded status badge, and walk-in badge
   - EmptyState component when no appointments exist for selected day
   - `$effect`-based month navigation that refetches appointment data when displayed month changes
6. Added 19 i18n keys to both `de.json` and `en.json` (key counts: 129 each, synchronized).

## Verification

- `pnpm --filter web build` — **passed** (clean build, no errors)
- `jq 'keys | length'` de.json = 129, en.json = 129 — **passed** (key counts match)
- Exported types: `AppointmentRow`, `ServiceRow`, `StaffRow` all present in `+page.ts` — **verified**
- Calendar `weekStartsOn={1}` and `locale="de-DE"` — **set in component props**
- Day snippet with `CalendarPrimitive.Day` + dot indicator — **present in code**
- Month navigation refetch via `$effect` — **implemented**
- Sidebar nav entry with CalendarDaysIcon — **added**
- Browser verification deferred: dev server not running (per project guidelines, user must start it)

### Slice-level verification (T01 progress):
- [x] `pnpm --filter web build` passes
- [ ] Manual: navigate to /admin/appointments — deferred (needs running dev server)
- [ ] Manual: click a day with appointments — deferred
- [ ] Manual: create appointment via dialog — T02 scope
- [ ] Manual: reschedule — T03 scope
- [ ] Manual: cancel — T03 scope
- [ ] Manual: mobile viewport — T04 scope
- [x] i18n key counts match (129 = 129)
- [ ] Failure-path check (409 conflict) — T02 scope

## Diagnostics

- Network tab shows `GET /api/appointments?from=...&to=...`, `GET /api/services?all=true`, `GET /api/staff?all=true` on page load
- Month navigation triggers new `GET /api/appointments` with updated from/to range
- API errors currently throw unhandled (caught by SvelteKit error boundary) — error handling polish is T04 scope
- Day appointment count inspectable via the derived `dayCountMap` state

## Deviations

- Added `bits-ui` as direct dependency of `apps/web` (not planned in task plan) — required because `CalendarPrimitive.Day` from bits-ui cannot be resolved without it being a direct dep
- Added `@internationalized/date` as dependency of `@repo/ui` package (not planned) — the shadcn calendar component imports it but it was only a transitive dep of bits-ui, causing build failure

## Known Issues

- Svelte warns about `data.appointments`, `data.initialMonth`, `data.initialYear` capturing initial values in `$state()` — this is intentional since we manage re-fetch manually via `$effect`; the warning is benign for this pattern
- The dot indicator on calendar days uses `data-[selected]:bg-primary-foreground` attribute selector which depends on bits-ui setting the data attribute on the parent — should be verified visually

## Files Created/Modified

- `apps/web/package.json` — added `@internationalized/date` and `bits-ui` as direct dependencies
- `packages/ui/package.json` — added `@internationalized/date` as direct dependency
- `apps/web/src/routes/admin/+layout.svelte` — added CalendarDaysIcon import and "Termine" nav entry
- `apps/web/src/routes/admin/appointments/+page.ts` — new page loader with typed interfaces and month-range fetch
- `apps/web/src/routes/admin/appointments/+page.svelte` — new page with Calendar, day snippet, and day-detail panel
- `apps/web/messages/de.json` — 19 new appointment-related i18n keys (129 total)
- `apps/web/messages/en.json` — 19 new appointment-related i18n keys (129 total)
