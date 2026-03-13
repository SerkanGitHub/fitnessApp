# S03: Studio Hours, Shifts & Holiday System

**Goal:** Service layer and API endpoints for studio weekly hours, per-stylist shift schedules, and holiday closures — including an `isStaffAvailable()` function that intersects all three constraints.
**Demo:** Integration tests prove CRUD for hours/holidays/shifts, the `isStaffAvailable()` composite query, tenant isolation, and the full API route contract. Seed data includes staff shifts and holidays.

## Must-Haves

- `getStudioHours()`, `setStudioHours()` service functions with transaction-safe upsert
- `getHolidays()`, `addHoliday()`, `removeHoliday()`, `isHoliday()` service functions
- `getStaffShifts()`, `setStaffShifts()`, `getAllShifts()` service functions with transaction-safe upsert
- `isStaffAvailable(db, tenantId, staffId, date, startTime, endTime)` returning boolean, checking studio open → not holiday → staff has covering shift
- zod4 validation schemas for all inputs (hours, holidays, shifts)
- API routes: `GET/PUT /api/hours`, `GET/POST /api/holidays`, `DELETE /api/holidays/[id]`, `GET/PUT /api/staff/[id]/shifts`
- Seed data expanded with staff shifts (Anna, Max, Lisa) and a holiday
- Integration tests covering CRUD, composite availability, edge cases, and tenant isolation
- All data tenant-scoped via `tenantDb`

## Proof Level

- This slice proves: contract (service layer + API routes tested against real PostgreSQL)
- Real runtime required: yes (PostgreSQL integration tests)
- Human/UAT required: no

## Verification

- `pnpm --filter @repo/db test -- --grep "hours-layer"` — service layer CRUD, upsert transactions, tenant isolation
- `pnpm --filter @repo/db test -- --grep "shifts-layer"` — staff shifts CRUD, `isStaffAvailable()` composite query, split shifts, edge cases
- `pnpm --filter @repo/db test -- --grep "api-hours"` — API route contract tests (if extended in T04; otherwise service-layer tests are sufficient)
- `pnpm --filter @repo/db test` — full test suite passes (existing + new tests)

## Observability / Diagnostics

- Runtime signals: Service functions return typed results (rows or null); FK violations throw `InvalidReferenceError` with staff/shift context
- Inspection surfaces: `getStudioHours()` returns all 7 days sorted — empty result = unconfigured tenant; `isStaffAvailable()` returns boolean with no ambiguity
- Failure visibility: PostgreSQL FK violation (23503) mapped to `InvalidReferenceError` with detail string; duplicate studio hours handled by delete-then-insert in transaction
- Redaction constraints: none (no secrets or PII in this layer)

## Integration Closure

- Upstream surfaces consumed: `@repo/db/schema` (studioHours, holidays, staffShifts tables), `@repo/db/client` (getDb, createDb, Database type), `@repo/db/tenant` (tenantDb), `$lib/server/api/utils` (requireTenantId, validateBody, validateUuid, notFound), `$lib/server/staff` (InvalidReferenceError pattern)
- New wiring introduced in this slice: `$lib/server/hours/index.ts` (hours + holidays service layer), `$lib/server/shifts/index.ts` (shifts service layer + isStaffAvailable), 7 API route files, expanded seed data, zod4 schemas
- What remains before the milestone is truly usable end-to-end: S04 (scheduling engine consuming these functions), S05 (admin UI for hours/shifts/holidays), S06 (calendar view)

## Tasks

- [x] **T01: Integration tests for hours, shifts, and availability** `est:45m`
  - Why: Tests-first establishes the contract that the service layer must satisfy. These tests import the service functions (will fail until T02/T03 implement them) and verify CRUD, upsert semantics, `isStaffAvailable()`, edge cases, and tenant isolation.
  - Files: `packages/db/src/__tests__/hours-layer.test.ts`, `packages/db/src/__tests__/shifts-layer.test.ts`
  - Do: Create two test files following the exact pattern from `service-layer.test.ts` — two-tenant setup, beforeAll/afterAll with cleanDb/closeDb. Hours tests: set studio hours (7 days), get sorted, overwrite via set, tenant isolation. Shifts tests: set shifts for a staff member, get shifts, split shifts (2 per day), `isStaffAvailable()` positive/negative cases (studio closed, holiday, no shift, split shift coverage, time boundary). Holiday tests (in hours-layer): add holiday, remove holiday, `isHoliday()` check, tenant isolation.
  - Verify: Tests fail with import errors (expected — service layer doesn't exist yet)
  - Done when: Both test files exist, are syntactically valid, and fail only because the imported modules don't exist yet

- [x] **T02: Service layer for studio hours and holidays** `est:45m`
  - Why: Implements the hours + holidays service functions that T01 tests expect and that S04's scheduling engine will consume.
  - Files: `apps/web/src/lib/server/hours/index.ts`, `apps/web/src/lib/server/validation/schemas.ts`
  - Do: Create `hours/index.ts` with pure functions matching the S02 pattern (accept `db: Database` + `tenantId: string`). `getStudioHours()` — query all 7 rows sorted by dayOfWeek. `setStudioHours()` — delete all existing + insert new rows in a `db.transaction()`. `getHolidays()` — query all sorted by date. `addHoliday()` — insert with FK-safe error handling. `removeHoliday()` — delete by id via `tenantDb.delete()`. `isHoliday()` — query for matching (tenantId, date, isClosed=true), return boolean. Add zod4 schemas to the centralized schemas file: `studioHourSchema`, `setStudioHoursSchema` (array of 7), `addHolidaySchema`.
  - Verify: `pnpm --filter @repo/db test -- --grep "hours-layer"` passes
  - Done when: All hours-layer tests pass, including tenant isolation

- [x] **T03: Service layer for staff shifts and isStaffAvailable** `est:45m`
  - Why: Implements the shifts service functions and the critical `isStaffAvailable()` composite query that S04 depends on as its primary boundary contract.
  - Files: `apps/web/src/lib/server/shifts/index.ts`, `apps/web/src/lib/server/validation/schemas.ts`
  - Do: Create `shifts/index.ts` with pure functions. `getStaffShifts(db, tenantId, staffId)` — query shifts for one staff member. `setStaffShifts(db, tenantId, staffId, shifts[])` — delete-then-insert in transaction, handle FK violation (23503) as `InvalidReferenceError`. `getAllShifts(db, tenantId)` — query all shifts. `isStaffAvailable(db, tenantId, staffId, date, startTime, endTime)` — check: (1) studio hours for that dayOfWeek exist and isClosed=false, (2) no holiday on that date with isClosed=true, (3) staff has at least one shift on that dayOfWeek where shift.startTime <= startTime AND shift.endTime >= endTime. Return false at first failing check. Add zod4 schemas: `staffShiftSchema`, `setStaffShiftsSchema`.
  - Verify: `pnpm --filter @repo/db test -- --grep "shifts-layer"` passes
  - Done when: All shifts-layer tests pass, including `isStaffAvailable()` edge cases (split shifts, holiday override, studio closed day, time boundary)

- [x] **T04: API routes and expanded seed data** `est:45m`
  - Why: Exposes the service layer over HTTP following the established route pattern, and expands seed data so dev/demo environments have realistic shifts and holidays.
  - Files: `apps/web/src/routes/api/hours/+server.ts`, `apps/web/src/routes/api/holidays/+server.ts`, `apps/web/src/routes/api/holidays/[id]/+server.ts`, `apps/web/src/routes/api/staff/[id]/shifts/+server.ts`, `packages/db/src/seed.ts`
  - Do: Create 4 API route files following the exact pattern from `services/+server.ts` and `services/[id]/+server.ts`. Hours: GET returns `getStudioHours()`, PUT validates body with `setStudioHoursSchema` then calls `setStudioHours()`. Holidays: GET returns `getHolidays()`, POST validates with `addHolidaySchema` then calls `addHoliday()`. Holidays/[id]: DELETE validates UUID then calls `removeHoliday()`. Staff/[id]/shifts: GET returns `getStaffShifts()`, PUT validates with `setStaffShiftsSchema` then calls `setStaffShifts()`. Expand seed.ts: add staff shifts (Anna Mon-Fri 9-18, Max Mon-Fri 9-18, Lisa Mon-Sat with split shift Sat 9-12), add one holiday (2026-12-25 Weihnachten). Update SeedSummary type + console output.
  - Verify: `pnpm --filter @repo/db test` — full suite passes (no regressions). `pnpm --filter web check` — no new type errors beyond the 3 pre-existing ones.
  - Done when: All 4 route files exist and follow the established pattern. Seed includes shifts + holiday. Full test suite green.

## Files Likely Touched

- `packages/db/src/__tests__/hours-layer.test.ts` (new)
- `packages/db/src/__tests__/shifts-layer.test.ts` (new)
- `apps/web/src/lib/server/hours/index.ts` (new)
- `apps/web/src/lib/server/shifts/index.ts` (new)
- `apps/web/src/lib/server/validation/schemas.ts` (append)
- `apps/web/src/routes/api/hours/+server.ts` (new)
- `apps/web/src/routes/api/holidays/+server.ts` (new)
- `apps/web/src/routes/api/holidays/[id]/+server.ts` (new)
- `apps/web/src/routes/api/staff/[id]/shifts/+server.ts` (new)
- `packages/db/src/seed.ts` (modify)
