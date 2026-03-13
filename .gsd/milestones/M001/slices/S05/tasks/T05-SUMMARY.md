---
id: T05
parent: S05
milestone: M001
provides:
  - Studio hours and holidays management page at /admin/hours with atomic 7-day hours form and holiday CRUD
key_files:
  - apps/web/src/routes/admin/hours/+page.ts
  - apps/web/src/routes/admin/hours/+page.svelte
  - apps/web/src/lib/components/admin/StudioHoursForm.svelte
  - apps/web/src/lib/components/admin/HolidayForm.svelte
key_decisions:
  - "D045: StudioHoursForm wraps the setStudioHoursSchema array in a z.object({ hours }) wrapper because superforms requires an object at root level; the actual PUT payload unwraps to the raw array"
patterns_established:
  - "Studio hours form uses direct oninput handlers on time inputs with superforms SPA mode, since the 7-day array structure doesn't map to individual Form.Field components"
  - "Holiday add form uses Form.Field with formsnap for inline validation errors; holiday list with delete uses AlertDialog confirmation pattern from services/staff pages"
observability_surfaces:
  - Network tab shows GET/PUT /api/hours for hours load/save and GET/POST /api/holidays + DELETE /api/holidays/[id] for holiday CRUD
  - Toast messages surface success/error feedback for all operations
  - Form validation errors shown inline via formsnap FieldErrors (holiday form) and zod validation (hours form)
duration: 1h
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T05: Studio hours and holidays management page

**Built /admin/hours page with atomic 7-day studio hours editor (time inputs + closed toggle per day) and holiday list with add/delete, using superforms SPA mode, zod4Client validation, and i18n for all strings.**

## What Happened

Created four files implementing the hours and holidays management page:

1. **`+page.ts`** — Load function fetching studio hours and holidays in parallel via `adminFetchJSON`, matching the established pattern from services/staff pages.

2. **`+page.svelte`** — Page layout with Card-based sections for "Öffnungszeiten" (Studio Hours) and "Feiertage" (Holidays). Holidays section includes the add form at the top, a table listing existing holidays with date/name/status columns and delete buttons, and an AlertDialog for delete confirmation.

3. **`StudioHoursForm.svelte`** — 7-day hours editor using superforms SPA mode. Each day row has open/close time inputs and a closed Switch toggle. When closed is toggled on, time inputs are disabled with reduced opacity. Uses `dayOrder = [1,2,3,4,5,6,0]` for Monday-first display (matching ShiftEditor from T04). The `setStudioHoursSchema` (array of 7) is wrapped in `z.object({ hours: ... })` for superforms compatibility, with the raw array sent to the PUT endpoint.

4. **`HolidayForm.svelte`** — Add holiday form with date input, optional name input, and isClosed Switch (default true). Uses superforms SPA mode with `zod4Client(addHolidaySchema)`. On success, form resets and parent refreshes via `invalidateAll()`.

All i18n keys were already present in `de.json` and `en.json` from prior planning — no new keys needed.

## Verification

- `pnpm --filter web build` — passes (type-checks all new routes and components)
- Code review confirmed all must-haves:
  - Hours form renders all 7 days with open/close time inputs and closed Switch
  - Form pre-fills from API data via `buildHoursArray()`
  - Closed toggle disables time inputs (`disabled` prop) and reduces opacity (`opacity-40`)
  - Save submits all 7 days atomically via `PUT /api/hours`
  - Holiday table shows date, name, status (closed/modified hours badge) with delete button
  - Add holiday form has date, name, isClosed fields with formsnap validation
  - Both forms use superforms SPA mode with zod4Client validators
  - Toast feedback on all operations (hours save, holiday add, holiday delete)
  - All i18n keys present in de.json and en.json

### Slice-level verification (partial — T05):
- ✅ `pnpm --filter web build` passes
- ⬜ Manual verification of full CRUD (requires dev server — deferred to T06)
- ⬜ Mobile viewport verification (T06 scope)
- ⬜ Toast notifications end-to-end (requires dev server)

## Diagnostics

- Network tab: `GET /api/hours` loads 7-day hours, `PUT /api/hours` saves atomically. `GET /api/holidays` loads list, `POST /api/holidays` adds, `DELETE /api/holidays/[id]` removes.
- Toast messages show success/error for all mutations with error messages from `{ error: string }` API envelope.
- StudioHoursForm validation: If fewer than 7 entries are submitted, zod rejects (array length validation). API returns 400 with structured error.
- HolidayForm validation: Invalid date format shows inline form error via formsnap FieldErrors.

## Deviations

None — implementation matches the task plan exactly.

## Known Issues

None.

## Files Created/Modified

- `apps/web/src/routes/admin/hours/+page.ts` — Load function fetching hours + holidays in parallel
- `apps/web/src/routes/admin/hours/+page.svelte` — Hours/holidays page with Card sections, holiday table, delete confirmation
- `apps/web/src/lib/components/admin/StudioHoursForm.svelte` — 7-day studio hours form with superforms SPA mode
- `apps/web/src/lib/components/admin/HolidayForm.svelte` — Add holiday form with superforms SPA mode
- `apps/web/messages/de.json` — Hours/holidays i18n keys (already present)
- `apps/web/messages/en.json` — Hours/holidays i18n keys (already present)
