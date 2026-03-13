---
estimated_steps: 5
estimated_files: 6
---

# T05: Studio hours and holidays management page

**Slice:** S05 — Admin Dashboard — Services & Staff
**Milestone:** M001

## Description

Build the hours and holidays management page at `/admin/hours`. Two sections: (1) Studio Hours — a form showing all 7 days of the week with open/close time inputs and a closed toggle, submitted atomically (all 7 required per `setStudioHoursSchema` — D025); (2) Holidays — a list of holidays with add/delete. Studio hours use PUT `/api/hours`. Holidays use POST/DELETE to `/api/holidays`.

## Steps

1. **Create `+page.ts` load function** — Fetch studio hours (`GET /api/hours`) and holidays (`GET /api/holidays`) in parallel via admin API wrapper.

2. **Build hours/holidays page** (`+page.svelte`) — Page header with title. Two sections separated by a divider or cards: "Öffnungszeiten" (Studio Hours) and "Feiertage" (Holidays). Each section renders its extracted form/list component.

3. **Extract `StudioHoursForm.svelte`** — Props: `hours` (current 7-day array), `tenantId`. Renders a row per day of week (Montag to Sonntag) with: day label (i18n), open time input (HH:MM), close time input (HH:MM), closed toggle (Switch). When closed is toggled on, disable time inputs and grey them out. "Speichern" button submits the complete 7-day array via `PUT /api/hours`. Use superforms SPA mode with `zod4Client(setStudioHoursSchema)` — note this validates an array of 7 items. Toast on success/error. Pre-fill with existing hours from load data.

4. **Extract `HolidayForm.svelte` + holidays list** — `HolidayForm.svelte`: form with date input (YYYY-MM-DD), name input (optional), isClosed toggle (default true). Uses superforms SPA mode with `zod4Client(addHolidaySchema)`. On submit: POST to `/api/holidays`, toast, clear form, refresh list. The holidays list is part of the page (or a sub-component): shows holidays in a table (Date, Name, Status) sorted by date, with a delete button per row. Delete calls `DELETE /api/holidays/[id]`, toast on success.

5. **Add i18n keys** — Hours/holidays page strings to `de.json` and `en.json`: section titles, day names (if not already added in T04), form labels, button labels, time format hints, success/error messages.

## Must-Haves

- [ ] Studio hours form shows all 7 days with open/close times and closed toggle
- [ ] Hours form pre-filled with existing data from API
- [ ] Closed days disable time inputs visually
- [ ] Hours save submits all 7 days atomically via PUT
- [ ] Holiday list shows existing holidays with delete button
- [ ] Add holiday form with date, name, isClosed fields
- [ ] Form validation (superforms + zod4Client) for both hours and holidays
- [ ] Toast feedback on hours save, holiday add, holiday delete
- [ ] i18n keys in both `de.json` and `en.json`

## Verification

- Dev server: navigate to `/admin/hours` — see seed studio hours (Mon-Fri 9-18, Sat 9-14, Sun closed) and seed holiday (Weihnachten 2026-12-25)
- Toggle Monday to closed, save — persists on reload
- Toggle it back to open with 09:00-18:00, save — persists
- Add new holiday "Neujahr" on 2027-01-01 — appears in list
- Delete it — disappears
- Submit hours form with invalid time format — validation error
- `pnpm --filter web build` passes

## Observability Impact

- Signals added/changed: Toast messages for hours save and holiday add/delete. Network requests to `/api/hours` and `/api/holidays` visible in devtools.
- How a future agent inspects this: Check `/admin/hours` page, verify hours form state matches database, inspect network calls.
- Failure state exposed: Validation errors shown inline (e.g., not exactly 7 entries). API errors in toasts.

## Inputs

- `apps/web/src/lib/admin/api.ts` — admin fetch wrapper
- `apps/web/src/lib/validation/schemas.ts` — `setStudioHoursSchema`, `studioHourSchema`, `addHolidaySchema`
- `apps/web/src/routes/api/hours/+server.ts` — GET, PUT
- `apps/web/src/routes/api/holidays/+server.ts` — GET, POST
- `apps/web/src/routes/api/holidays/[id]/+server.ts` — DELETE

## Expected Output

- `apps/web/src/routes/admin/hours/+page.ts` — load function (hours + holidays)
- `apps/web/src/routes/admin/hours/+page.svelte` — hours/holidays page
- `apps/web/src/lib/components/admin/StudioHoursForm.svelte` — 7-day hours form
- `apps/web/src/lib/components/admin/HolidayForm.svelte` — holiday add form
- `apps/web/messages/de.json` — updated with hours/holidays i18n keys
- `apps/web/messages/en.json` — updated with hours/holidays i18n keys
