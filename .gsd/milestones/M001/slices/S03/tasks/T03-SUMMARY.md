---
id: T03
parent: S03
milestone: M001
provides:
  - Shifts service layer with 4 exported functions (getStaffShifts, setStaffShifts, getAllShifts, isStaffAvailable)
  - zod4 validation schemas for staff shifts (staffShiftSchema, setStaffShiftsSchema)
key_files:
  - apps/web/src/lib/server/shifts/index.ts
  - apps/web/src/lib/server/validation/schemas.ts
key_decisions:
  - none
patterns_established:
  - DrizzleQueryError wraps PG errors in .cause — FK catch must check both err.code and err.cause.code
observability_surfaces:
  - InvalidReferenceError thrown for bad FK references in setStaffShifts() (code INVALID_REFERENCE)
  - isStaffAvailable() returns clean boolean — false for unconfigured/closed/holiday/no-shift, true only when all 3 layers pass
duration: 10m
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T03: Service layer for staff shifts and isStaffAvailable

**Implemented shifts service layer with 4 functions and 2 zod4 schemas — all 17 shifts-layer tests pass including 8 isStaffAvailable scenarios.**

## What Happened

Created `apps/web/src/lib/server/shifts/index.ts` with four exported functions following the same patterns established in the hours service layer (T02) and staff module:

- **getStaffShifts** — queries staffShifts table scoped by tenant + staffId via tenantDb
- **setStaffShifts** — atomic delete-then-insert inside `db.transaction()`, catches PG 23503 FK violations and throws `InvalidReferenceError`
- **getAllShifts** — queries all shifts for a tenant
- **isStaffAvailable** — composite query checking three constraint layers in order: (1) studio hours for the day exist and aren't closed, (2) date isn't a closed holiday, (3) staff has at least one shift covering the full requested time range. Uses `new Date(date).getUTCDay()` for timezone-safe day computation.

Added two zod4 schemas to the centralized validation file: `staffShiftSchema` and `setStaffShiftsSchema`.

One deviation from the initial implementation: Drizzle ORM wraps PostgreSQL errors in a `DrizzleQueryError` with the real PG error on `.cause`. The FK violation catch needed to check both `err.code` and `err.cause?.code` to properly detect error 23503.

## Verification

- `pnpm --filter @repo/db test -- --grep "shifts-layer"` — **17/17 tests pass**
  - getStaffShifts: 2 tests (returns shifts, empty for no shifts)
  - setStaffShifts: 4 tests (set, overwrite, split shifts, FK violation)
  - getAllShifts: 1 test
  - isStaffAvailable: 8 tests (happy path, studio closed, holiday, no shift, outside hours, split shift coverage, gap spanning, empty tenant)
  - tenant isolation: 2 tests
- `pnpm --filter @repo/db test` — **114/114 tests pass** (no regressions)
- Slice-level checks:
  - ✅ `hours-layer` — 17 pass
  - ✅ `shifts-layer` — 17 pass
  - ⬜ `api-hours` — not yet applicable (T04)
  - ✅ full suite — 114 pass

## Diagnostics

- Call `getStaffShifts(db, tenantId, staffId)` — empty array means no shifts configured
- Call `isStaffAvailable()` with known inputs — returns boolean, no ambiguous error states
- `setStaffShifts()` with non-existent staffId throws `InvalidReferenceError` with PG detail string
- `isStaffAvailable()` returns false (not error) for unconfigured tenants with no studio hours

## Deviations

- DrizzleQueryError wraps PG errors: the FK violation catch checks both `err.code` and `err.cause?.code` instead of just `err.code` as shown in the plan's staff module pattern. This is required because Drizzle ORM nests the real PostgreSQL error under `.cause`.

## Known Issues

None.

## Files Created/Modified

- `apps/web/src/lib/server/shifts/index.ts` — new shifts service layer with 4 exported functions + InvalidReferenceError re-export
- `apps/web/src/lib/server/validation/schemas.ts` — added staffShiftSchema and setStaffShiftsSchema
