---
estimated_steps: 4
estimated_files: 2
---

# T03: Service layer for staff shifts and isStaffAvailable

**Slice:** S03 — Studio Hours, Shifts & Holiday System
**Milestone:** M001

## Description

Implement the shifts service layer in `apps/web/src/lib/server/shifts/index.ts` and add zod4 schemas. The critical function is `isStaffAvailable(db, tenantId, staffId, date, startTime, endTime)` — it intersects studio hours, holidays, and staff shifts into a single boolean. This is the boundary contract that S04's scheduling engine depends on. The `setStaffShifts()` function uses `db.transaction()` for atomic upsert and handles FK violations. This task makes `shifts-layer.test.ts` from T01 pass.

## Steps

1. Add zod4 validation schemas to `apps/web/src/lib/server/validation/schemas.ts`:
   - `staffShiftSchema` — object with `dayOfWeek: z.int().min(0).max(6)`, `startTime: z.string().regex(/^\d{2}:\d{2}$/)`, `endTime: z.string().regex(/^\d{2}:\d{2}$/)`
   - `setStaffShiftsSchema` — `z.array(staffShiftSchema).min(0)` (can be empty to clear all shifts)

2. Create `apps/web/src/lib/server/shifts/index.ts`:
   - Import `staffShifts`, `studioHours`, `holidays` from `@repo/db/schema`, `tenantDb` from `@repo/db/tenant`, `Database` from `@repo/db/client`, `eq`, `and` from `drizzle-orm`
   - Re-export `InvalidReferenceError` from `$lib/server/staff` (or define locally — follow staff pattern)
   - `getStaffShifts(db, tenantId, staffId)` — query staffShifts where `staffId = staffId`, scoped to tenant
   - `setStaffShifts(db, tenantId, staffId, shifts[])` — `db.transaction()`: delete existing shifts for (tenantId, staffId), insert new rows. Catch PG error 23503 (FK violation) and throw `InvalidReferenceError`.
   - `getAllShifts(db, tenantId)` — query all staffShifts for tenant
   - `isStaffAvailable(db, tenantId, staffId, date, startTime, endTime)`:
     1. Compute `dayOfWeek` from `date` string using `new Date(date).getUTCDay()` (0=Sunday matches schema)
     2. Query studioHours for `(tenantId, dayOfWeek)` — if no row or `isClosed=true`, return false
     3. Check studio open/close bounds: if `startTime < openTime` or `endTime > closeTime`, return false
     4. Query holidays for `(tenantId, date)` with `isClosed=true` — if found, return false
     5. Query staffShifts for `(tenantId, staffId, dayOfWeek)` — if none, return false
     6. Check if ANY shift covers the requested range: `shift.startTime <= startTime AND shift.endTime >= endTime` — if at least one matches, return true; otherwise false

3. Run `pnpm --filter @repo/db test -- --grep "shifts-layer"` and fix any failures.

4. Run `pnpm --filter @repo/db test` — full suite passes.

## Must-Haves

- [ ] `isStaffAvailable()` checks all three layers in order: studio hours → holiday → staff shifts
- [ ] `isStaffAvailable()` returns false for empty/unconfigured tenant (no studio hours)
- [ ] `isStaffAvailable()` handles split shifts correctly (multiple shifts per day, ANY one covering the range)
- [ ] `setStaffShifts()` is atomic via `db.transaction()`
- [ ] `setStaffShifts()` throws `InvalidReferenceError` for non-existent staffId
- [ ] All functions use `tenantDb` or explicit `tenantId` WHERE clause
- [ ] Date-to-dayOfWeek conversion uses UTC to avoid timezone drift

## Verification

- `pnpm --filter @repo/db test -- --grep "shifts-layer"` — all tests pass including 8+ isStaffAvailable scenarios
- `pnpm --filter @repo/db test` — no regressions

## Observability Impact

- Signals added/changed: `InvalidReferenceError` thrown for bad FK references in `setStaffShifts()`; `isStaffAvailable()` returns clean boolean — no ambiguous error states
- How a future agent inspects this: call `isStaffAvailable()` with known inputs to verify scheduling constraints; call `getStaffShifts()` to list a staff member's schedule
- Failure state exposed: FK violation → `InvalidReferenceError` with detail; no studio hours → returns false (not an error)

## Inputs

- `packages/db/src/__tests__/shifts-layer.test.ts` — the test contract from T01
- `apps/web/src/lib/server/hours/index.ts` — hours service layer from T02 (isStaffAvailable needs isHoliday pattern)
- `apps/web/src/lib/server/staff/index.ts` — reference for InvalidReferenceError pattern and FK handling
- `packages/db/src/schema/hours.ts` — table definitions (staffShifts, studioHours, holidays)
- `packages/db/src/tenant.ts` — tenantDb API

## Expected Output

- `apps/web/src/lib/server/shifts/index.ts` — complete shifts service layer with 4 exported functions + InvalidReferenceError
- `apps/web/src/lib/server/validation/schemas.ts` — 2 new schemas appended (staffShiftSchema, setStaffShiftsSchema)
