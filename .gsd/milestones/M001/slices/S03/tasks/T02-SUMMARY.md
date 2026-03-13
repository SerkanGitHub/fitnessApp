---
id: T02
parent: S03
milestone: M001
provides:
  - Hours + holidays service layer with 6 exported functions (getStudioHours, setStudioHours, getHolidays, addHoliday, removeHoliday, isHoliday)
  - zod4 validation schemas for studio hours and holidays (studioHourSchema, setStudioHoursSchema, addHolidaySchema)
key_files:
  - apps/web/src/lib/server/hours/index.ts
  - apps/web/src/lib/server/validation/schemas.ts
key_decisions:
  - none
patterns_established:
  - Transaction-based atomic upsert pattern for setStudioHours: delete-all-then-insert inside db.transaction()
  - Holiday service uses tenantDb helpers for insert/delete/query; isHoliday uses multi-condition tenantDb.query with eq() filters
observability_surfaces:
  - getStudioHours() returns empty array for unconfigured tenant (observable "not set up" signal)
  - removeHoliday() returns null for not-found or wrong-tenant (observable 404 signal)
  - setStudioHours() uses db.transaction() — atomic success/failure, no partial state
  - isHoliday() returns boolean with no ambiguity
duration: 10m
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T02: Service layer for studio hours and holidays

**Implemented hours + holidays service layer with 6 functions and 3 zod4 validation schemas — all 17 hours-layer tests pass.**

## What Happened

Created `apps/web/src/lib/server/hours/index.ts` with 6 pure functions following the S02 service pattern (`(db: Database, tenantId: string, ...) => Promise<...>`):

- `getStudioHours()` — queries via tenantDb, sorts by dayOfWeek 0-6
- `setStudioHours()` — atomic delete-then-insert in `db.transaction()`, returns sorted rows
- `getHolidays()` — queries via tenantDb, sorts by date ascending
- `addHoliday()` — inserts via `tenantDb.insert()`, defaults `isClosed` to true
- `removeHoliday()` — deletes via `tenantDb.delete()`, returns null for not-found/wrong-tenant
- `isHoliday()` — multi-condition query (date + isClosed=true), returns boolean

Added 3 zod4 schemas to the centralized validation file: `studioHourSchema`, `setStudioHoursSchema` (array length 7), `addHolidaySchema`.

## Verification

- `pnpm --filter @repo/db test -- --grep "hours-layer"` — **17/17 tests pass** (getStudioHours, setStudioHours, getHolidays, addHoliday, removeHoliday, isHoliday, tenant isolation)
- `pnpm --filter @repo/db test` — **97/97 tests pass** across 8 suites; only `shifts-layer.test.ts` fails with expected import error (T03 not yet implemented)

### Slice-level verification status (intermediate — T02 of 4):
- `hours-layer` — PASS (17 tests)
- `shifts-layer` — expected fail (import error, T03 pending)
- `api-hours` — not yet created (T04)
- full suite — 97 pass, shifts-layer import error expected

## Diagnostics

- Call `getStudioHours(db, tenantId)` — empty array means tenant has no hours configured
- Call `getHolidays(db, tenantId)` — returns all holidays sorted by date
- `removeHoliday()` returns null for non-existent ID (observable 404 signal)
- `setStudioHours()` transaction failure rolls back completely — no stale partial rows

## Deviations

None.

## Known Issues

None.

## Files Created/Modified

- `apps/web/src/lib/server/hours/index.ts` — hours + holidays service layer with 6 exported functions
- `apps/web/src/lib/server/validation/schemas.ts` — 3 new zod4 schemas appended (studioHourSchema, setStudioHoursSchema, addHolidaySchema)
