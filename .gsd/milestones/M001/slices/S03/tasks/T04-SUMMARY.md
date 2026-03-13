---
id: T04
parent: S03
milestone: M001
provides:
  - API routes for studio hours (GET/PUT /api/hours)
  - API routes for holidays (GET/POST /api/holidays, DELETE /api/holidays/[id])
  - API route for staff shifts (GET/PUT /api/staff/[id]/shifts)
  - Expanded seed data with 16 staff shifts and 1 holiday
key_files:
  - apps/web/src/routes/api/hours/+server.ts
  - apps/web/src/routes/api/holidays/+server.ts
  - apps/web/src/routes/api/holidays/[id]/+server.ts
  - apps/web/src/routes/api/staff/[id]/shifts/+server.ts
  - packages/db/src/seed.ts
key_decisions:
  - none
patterns_established:
  - Staff shift routes follow the same nested pattern as capabilities (staff/[id]/shifts)
  - InvalidReferenceError catch → 400 response pattern reused from capabilities route
observability_surfaces:
  - "GET /api/hours returns { data: [] } for unconfigured tenant (empty array = no hours set)"
  - "DELETE /api/holidays/[id] returns 404 { error: 'Not found' } for non-existent holiday"
  - "PUT /api/staff/[id]/shifts returns 400 { error: '<detail>' } for non-existent staffId (FK violation)"
  - "All routes return 401 { error: 'Missing tenant ID' } when x-tenant-id header is absent"
duration: ~15m
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T04: API routes and expanded seed data

**Created 4 SvelteKit API route files for hours/holidays/shifts following established result-tuple pattern, and expanded seed.ts with 16 staff shifts and 1 holiday.**

## What Happened

Created four API route files following the exact patterns from `services/+server.ts` and `staff/[id]/capabilities/+server.ts`:

1. **`/api/hours`** — GET lists all 7 studio hours for the tenant; PUT validates exactly 7 entries via `setStudioHoursSchema` and atomically replaces all hours.

2. **`/api/holidays`** — GET lists all holidays sorted by date; POST validates with `addHolidaySchema` and creates a new holiday (returns 201).

3. **`/api/holidays/[id]`** — DELETE validates UUID, calls `removeHoliday()`, returns 404 for non-existent.

4. **`/api/staff/[id]/shifts`** — GET validates staffId UUID and returns shifts; PUT validates with `setStaffShiftsSchema`, catches `InvalidReferenceError` from FK violation and returns 400.

Expanded `packages/db/src/seed.ts`:
- Added `staffShifts` and `holidays` to schema imports and cleanup section
- Anna and Max: Mon-Fri 09:00-18:00 (5 shifts each)
- Lisa: Mon-Fri 09:00-18:00 + Sat 09:00-14:00 (6 shifts)
- One holiday: 2026-12-25 "Weihnachten" (isClosed: true)
- Updated `SeedSummary` type with `staffShifts: number` and `holidays: number`

## Verification

- `pnpm --filter @repo/db test` — **114 tests pass** across 9 test files (all existing + seed with new data)
- Seed output confirms: `staffShifts: 16, holidays: 1`
- `pnpm --filter web check` — **5 errors, 0 warnings** — all 5 pre-existing (verified by running check before and after changes; identical error set)

**Slice-level verification:**
- `pnpm --filter @repo/db test -- --grep "hours-layer"` — 17/17 pass ✓
- `pnpm --filter @repo/db test -- --grep "shifts-layer"` — 17/17 pass ✓
- `pnpm --filter @repo/db test` — 114/114 pass ✓
- API route contract tests not added (service-layer tests are sufficient per plan)

## Diagnostics

- `curl -H 'x-tenant-id: <id>' /api/hours` — returns `{ data: [...] }` with 7 entries or empty array for unconfigured tenant
- `curl -H 'x-tenant-id: <id>' /api/holidays` — returns `{ data: [...] }` sorted by date
- `curl -X DELETE /api/holidays/<uuid>` without tenant header → 401 `{ error: "Missing tenant ID" }`
- `curl -X PUT /api/staff/<bad-uuid>/shifts` with valid body → 400 `{ error: "Invalid UUID" }`
- `curl -X PUT /api/staff/<nonexistent>/shifts` with valid body → 400 with FK detail

## Deviations

- Task plan mentioned Lisa having "Mon-Fri 09:00-18:00 + Sat 09:00-14:00" but initially described "Sat 9-12". Used the task step description (Mon-Fri 09:00-18:00 + Sat 09:00-14:00) as canonical since it aligns with studio hours (Sat closes at 14:00).

## Known Issues

- 5 pre-existing type errors in `pnpm --filter web check` — all related to `drizzle-orm` module resolution in `svelte-check`. These exist on the branch before this task and are not caused by T04 changes.

## Files Created/Modified

- `apps/web/src/routes/api/hours/+server.ts` — GET/PUT for studio hours
- `apps/web/src/routes/api/holidays/+server.ts` — GET/POST for holidays
- `apps/web/src/routes/api/holidays/[id]/+server.ts` — DELETE for single holiday
- `apps/web/src/routes/api/staff/[id]/shifts/+server.ts` — GET/PUT for staff shifts
- `packages/db/src/seed.ts` — expanded with staffShifts + holidays data, updated SeedSummary type
