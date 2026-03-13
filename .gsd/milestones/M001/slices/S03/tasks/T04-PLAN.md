---
estimated_steps: 5
estimated_files: 5
---

# T04: API routes and expanded seed data

**Slice:** S03 — Studio Hours, Shifts & Holiday System
**Milestone:** M001

## Description

Create SvelteKit API route files for hours, holidays, and staff shifts following the exact patterns from `services/+server.ts` and `staff/[id]/capabilities/+server.ts`. Each route uses the result-tuple early-return pattern from `$lib/server/api/utils`. Also expand `seed.ts` with staff shifts and a holiday so dev environments have realistic scheduling data.

## Steps

1. Create `apps/web/src/routes/api/hours/+server.ts`:
   - `GET` — `requireTenantId` → `getStudioHours(db, tenantId)` → `json({ data })`
   - `PUT` — `requireTenantId` → `validateBody(request, setStudioHoursSchema)` → `setStudioHours(db, tenantId, data)` → `json({ data })`

2. Create `apps/web/src/routes/api/holidays/+server.ts` and `apps/web/src/routes/api/holidays/[id]/+server.ts`:
   - `GET /api/holidays` — list holidays for tenant
   - `POST /api/holidays` — validate with `addHolidaySchema`, create, return 201
   - `DELETE /api/holidays/[id]` — `validateUuid(params.id)` → `removeHoliday(db, tenantId, id)` → return removed or notFound()

3. Create `apps/web/src/routes/api/staff/[id]/shifts/+server.ts`:
   - `GET` — `validateUuid(params.id)` → `getStaffShifts(db, tenantId, staffId)` → `json({ data })`
   - `PUT` — `validateUuid(params.id)` → `validateBody(request, setStaffShiftsSchema)` → `setStaffShifts(db, tenantId, staffId, data)` → `json({ data })`. Catch `InvalidReferenceError` and return 400.

4. Expand `packages/db/src/seed.ts`:
   - Import `staffShifts`, `holidays` into the seed function
   - Add `holidays` to the cleanup section (already cleaned via TRUNCATE in tests, but seed needs explicit delete)
   - After staff insertion, add shifts: Anna Mon-Fri 09:00-18:00, Max Mon-Fri 09:00-18:00, Lisa Mon-Fri 09:00-18:00 + Sat 09:00-14:00
   - Add one holiday: 2026-12-25, name "Weihnachten", isClosed true
   - Update `SeedSummary` to include `staffShifts: number` and `holidays: number`
   - Update console.log output

5. Run full verification:
   - `pnpm --filter @repo/db test` — all tests pass
   - `pnpm --filter web check` — no new type errors (3 pre-existing are acceptable)

## Must-Haves

- [ ] All 4 route files follow the established result-tuple pattern exactly (requireTenantId → validate → service call → json response)
- [ ] PUT /api/hours validates exactly 7 entries via setStudioHoursSchema
- [ ] DELETE /api/holidays/[id] validates UUID and returns 404 for non-existent
- [ ] PUT /api/staff/[id]/shifts catches InvalidReferenceError → 400
- [ ] Seed includes staff shifts for all 3 staff members and 1 holiday
- [ ] SeedSummary type updated with new counts
- [ ] Full test suite passes with no regressions

## Verification

- `pnpm --filter @repo/db test` — all existing + new tests pass
- `pnpm --filter web check` — no new type errors
- Seed runs successfully: `pnpm --filter @repo/db seed` (if available) or verified via test that calls `seed()`

## Observability Impact

- Signals added/changed: API routes return structured `{ data }` / `{ error }` envelopes with proper HTTP status codes (200, 201, 400, 401, 404)
- How a future agent inspects this: `curl -H 'x-tenant-id: ...' /api/hours` to check studio configuration; `curl /api/holidays` to list closures
- Failure state exposed: 400 for validation failures with specific zod error message; 401 for missing tenant; 404 for non-existent holiday/shift

## Inputs

- `apps/web/src/lib/server/hours/index.ts` — hours service layer from T02
- `apps/web/src/lib/server/shifts/index.ts` — shifts service layer from T03
- `apps/web/src/lib/server/validation/schemas.ts` — schemas from T02 and T03
- `apps/web/src/lib/server/api/utils.ts` — requireTenantId, validateBody, validateUuid, notFound
- `apps/web/src/routes/api/services/+server.ts` — reference pattern for list/create route
- `apps/web/src/routes/api/services/[id]/+server.ts` — reference pattern for get/update/delete route
- `packages/db/src/seed.ts` — existing seed to expand

## Expected Output

- `apps/web/src/routes/api/hours/+server.ts` — GET/PUT for studio hours
- `apps/web/src/routes/api/holidays/+server.ts` — GET/POST for holidays
- `apps/web/src/routes/api/holidays/[id]/+server.ts` — DELETE for single holiday
- `apps/web/src/routes/api/staff/[id]/shifts/+server.ts` — GET/PUT for staff shifts
- `packages/db/src/seed.ts` — expanded with staffShifts and holidays data
