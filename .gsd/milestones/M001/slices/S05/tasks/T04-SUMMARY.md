---
id: T04
parent: S05
milestone: M001
provides:
  - Staff detail page at /admin/staff/[id] with capabilities management (add/remove) and shift schedule editor (per-day time blocks with replace-all save)
key_files:
  - apps/web/src/routes/admin/staff/[id]/+page.ts
  - apps/web/src/routes/admin/staff/[id]/+page.svelte
  - apps/web/src/lib/components/admin/CapabilityManager.svelte
  - apps/web/src/lib/components/admin/ShiftEditor.svelte
  - apps/web/messages/de.json
  - apps/web/messages/en.json
key_decisions:
  - "D044: ShiftEditor uses dayOrder [1,2,3,4,5,6,0] for display (Mon-Sun) while DB uses JS Date convention (0=Sunday, 1=Monday, ..., 6=Saturday)"
patterns_established:
  - "Staff detail page uses Card-based sections for sub-resources (capabilities, shifts) with extracted components; load function fetches all data in parallel via Promise.all"
  - "CapabilityManager uses optimistic UI with local state updates on add/remove rather than full page re-fetch"
  - "ShiftEditor maintains local editable copy of shifts with dirty tracking; save submits all shifts atomically via PUT replace-all (D026)"
observability_surfaces:
  - Network tab shows GET/POST/DELETE to /api/staff/[id]/capabilities and GET/PUT to /api/staff/[id]/shifts
  - Toast messages surface API errors and success confirmations for all mutations
duration: 25min
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T04: Staff detail page — capabilities and shifts management

**Built staff detail page at /admin/staff/[id] with capabilities badge management (add/remove via API) and weekly shift schedule editor (per-day time blocks with atomic save).**

## What Happened

Created the staff detail page with parallel data loading (staff info, capabilities, shifts, all services) and two Card-based management sections:

1. **CapabilityManager.svelte** — Shows assigned services as badges with X remove buttons. A Select dropdown filters to unassigned active services only. Add calls POST, remove calls DELETE to `/api/staff/[id]/capabilities`. Local state updates optimistically on success.

2. **ShiftEditor.svelte** — Shows shifts grouped by day of week (Monday through Sunday). Each day shows existing time blocks with start/end inputs and a remove button, plus an "Add shift" button for new blocks. Maintains a local editable copy with dirty tracking. Save submits the complete shift array via PUT replace-all (D026). The component maps DB dayOfWeek values (0=Sunday, 1=Monday through 6=Saturday) to display order [Mon..Sun].

Added 22 new i18n keys to both `de.json` and `en.json` (day names, capability labels, shift labels, section titles, success/error messages). Both files have 89 keys and are synchronized.

## Verification

- `pnpm --filter web build` — passes cleanly
- Browser: Navigated to `/admin/staff/[anna-id]` — saw Anna's info, capabilities (Herrenschnitt, Damenschnitt, Färben), and shifts (Mon-Fri 09:00-18:00)
- Browser: Removed Färben capability — disappeared from badges, appeared in dropdown (alongside Bartpflege)
- Browser: Added Färben back — reappeared in badges, dropdown now only shows Bartpflege
- Browser: Removed Monday shift, added new one, changed to 10:00-14:00, clicked "Save shifts" — PUT returned 200
- Browser: Reloaded page — Monday persisted as 10:00-14:00
- Browser: Clicked back arrow — navigated to `/admin/staff` list
- Network: DELETE/POST to capabilities and PUT to shifts all returned expected status codes
- i18n: Both de.json and en.json have 89 keys (synchronized)

### Slice-level checks (intermediate — not all expected to pass yet):
- [x] `pnpm --filter web build` — builds without errors
- [x] Staff detail page shows capabilities and shifts, both editable
- [ ] Manual verification: full CRUD on services, staff, hours, holidays (hours/holidays not yet built — T05/T06)
- [ ] Manual verification: mobile viewport shows sheet-based sidebar (not yet tested in this task)
- [x] Toast notifications appear on create/edit/delete success and on API errors

## Diagnostics

- Inspect network tab for `GET/POST/DELETE /api/staff/[id]/capabilities` and `GET/PUT /api/staff/[id]/shifts`
- Toast messages show API error messages from `{ error: string }` envelope
- Duplicate capability returns 409 with structured error in toast
- Invalid reference returns 400 with structured error in toast
- If staff member not found, page redirects to `/admin/staff`

## Deviations

- Fixed day-of-week mapping: Initial implementation used 0=Monday which didn't match the DB convention (0=Sunday per JS Date). Fixed to use correct mapping with `dayOrder` array for Mon-first display.

## Known Issues

None.

## Files Created/Modified

- `apps/web/src/routes/admin/staff/[id]/+page.ts` — Load function fetching staff, capabilities, shifts, and all services in parallel
- `apps/web/src/routes/admin/staff/[id]/+page.svelte` — Staff detail page with Card-based layout for capabilities and shifts sections
- `apps/web/src/lib/components/admin/CapabilityManager.svelte` — Capability add/remove component with Select dropdown and badge display
- `apps/web/src/lib/components/admin/ShiftEditor.svelte` — Shift schedule editor with per-day time blocks and atomic save
- `apps/web/messages/de.json` — Added 22 new i18n keys for staff detail page
- `apps/web/messages/en.json` — Added 22 new i18n keys for staff detail page
