---
id: T01
parent: S03
milestone: M001
provides:
  - Integration test contract for hours/holidays service layer (hours-layer.test.ts)
  - Integration test contract for shifts/availability service layer (shifts-layer.test.ts)
key_files:
  - packages/db/src/__tests__/hours-layer.test.ts
  - packages/db/src/__tests__/shifts-layer.test.ts
key_decisions:
  - none
patterns_established:
  - Split shifts tested with gap-spanning assertions (09-12, 14-18 pattern)
  - isStaffAvailable composite tests verify all 3 constraint layers (studio hours, holidays, shifts)
observability_surfaces:
  - Test files report pass/fail per describe block; import errors indicate service layer not yet implemented
duration: 1 step
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T01: Integration tests for hours, shifts, and availability

**Created two integration test files defining the full contract for S03 service layers — hours/holidays CRUD, shifts CRUD, and the isStaffAvailable() composite query.**

## What Happened

Created `hours-layer.test.ts` with 7 describe blocks covering getStudioHours (sorted by dayOfWeek, empty for unconfigured tenant), setStudioHours (bulk set, overwrite, atomic transaction), getHolidays (sorted by date), addHoliday (returns full row), removeHoliday (by id, null for missing, null for wrong tenant), isHoliday (true/false/tenant-scoped), and full tenant isolation.

Created `shifts-layer.test.ts` with 5 describe blocks covering getStaffShifts (returns shifts, empty for no-shift staff), setStaffShifts (set, overwrite, split shifts, InvalidReferenceError for bad FK), getAllShifts (tenant-scoped), isStaffAvailable (8 scenarios: studio open + shift covering = true, studio closed Sunday = false, holiday = false, no shift that day = false, outside shift hours = false, split shift within segment = true, split shift gap = false, no studio hours = false), and tenant isolation.

Both files follow the established two-tenant setup pattern with cleanDb/closeDb lifecycle, cross-package imports from `apps/web/src/lib/server/hours/index` and `apps/web/src/lib/server/shifts/index`.

## Verification

- `pnpm --filter @repo/db test -- --run --grep "hours-layer"` → fails with `Cannot find module '../../../../apps/web/src/lib/server/hours/index'` (expected — service layer doesn't exist yet)
- `pnpm --filter @repo/db test -- --run --grep "shifts-layer"` → fails with `Cannot find module '../../../../apps/web/src/lib/server/shifts/index'` (expected)
- No syntax errors — both files parse and import correctly up to the missing modules
- Existing 7 test files (80 tests) all pass — no regressions

### Slice-level verification status (T01 is first task):
- `pnpm --filter @repo/db test -- --grep "hours-layer"` — ❌ expected (module not found, T02 makes it pass)
- `pnpm --filter @repo/db test -- --grep "shifts-layer"` — ❌ expected (module not found, T03 makes it pass)
- `pnpm --filter @repo/db test` — ✅ 80/80 existing tests pass, 2 new files fail with import errors only

## Diagnostics

Run the test files directly — they report pass/fail per describe block. Import errors mean the service layer isn't implemented yet; assertion failures mean the contract is violated.

## Deviations

None.

## Known Issues

None.

## Files Created/Modified

- `packages/db/src/__tests__/hours-layer.test.ts` — Integration tests for getStudioHours, setStudioHours, getHolidays, addHoliday, removeHoliday, isHoliday, and tenant isolation
- `packages/db/src/__tests__/shifts-layer.test.ts` — Integration tests for getStaffShifts, setStaffShifts, getAllShifts, isStaffAvailable (8 scenarios), and tenant isolation
