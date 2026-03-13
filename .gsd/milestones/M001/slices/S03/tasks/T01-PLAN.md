---
estimated_steps: 4
estimated_files: 2
---

# T01: Integration tests for hours, shifts, and availability

**Slice:** S03 — Studio Hours, Shifts & Holiday System
**Milestone:** M001

## Description

Create two integration test files that define the contract for the entire S03 service layer. These follow the exact pattern from `service-layer.test.ts` and `staff-layer.test.ts` — two-tenant setup, shared cleanDb/closeDb lifecycle, direct imports of service functions against real PostgreSQL. Tests will initially fail with import errors (expected — the service layer doesn't exist yet). T02 and T03 make them pass.

## Steps

1. Create `packages/db/src/__tests__/hours-layer.test.ts`:
   - Import from `../../../../apps/web/src/lib/server/hours/index` (same cross-package pattern as existing tests)
   - Two-tenant setup in `beforeAll` (cleanDb, insert tenants + studio hours seed for tenantA)
   - `describe('getStudioHours')` — returns 7 rows sorted by dayOfWeek; returns empty for unconfigured tenant
   - `describe('setStudioHours')` — sets all 7 days, overwrites existing, returns new rows; transaction: partial failure doesn't leave stale data
   - `describe('getHolidays')` — returns holidays sorted by date
   - `describe('addHoliday')` — creates holiday, returns row with all fields
   - `describe('removeHoliday')` — removes by id, returns removed row; returns null for non-existent; returns null for wrong tenant
   - `describe('isHoliday')` — returns true for closed holiday date, false for non-holiday, false for wrong tenant
   - `describe('tenant isolation (hours)')` — tenantA and tenantB hours/holidays are fully isolated

2. Create `packages/db/src/__tests__/shifts-layer.test.ts`:
   - Import from `../../../../apps/web/src/lib/server/shifts/index`
   - Two-tenant setup: cleanDb, insert tenants, insert staff members (need staff for FK), insert studio hours for tenantA (needed by isStaffAvailable)
   - `describe('getStaffShifts')` — returns shifts for one staff member; empty for staff with no shifts
   - `describe('setStaffShifts')` — sets shifts for a staff member, overwrites existing; supports multiple shifts per day (split shifts); throws InvalidReferenceError for non-existent staffId
   - `describe('getAllShifts')` — returns all shifts for tenant
   - `describe('isStaffAvailable')` — the critical composite test:
     - Returns true when studio open + no holiday + staff has covering shift
     - Returns false when studio is closed on that day (Sunday)
     - Returns false when date is a holiday (add holiday in test setup)
     - Returns false when staff has no shift on that day
     - Returns false when requested time is outside shift hours
     - Returns true for split shift coverage (staff has 9-12 and 14-18, request for 10-11 works)
     - Returns false when requested time spans a gap in split shifts (12-14)
     - Returns false when no studio hours exist (empty tenant)
   - `describe('tenant isolation (shifts)')` — shifts are tenant-scoped

3. Verify both files are syntactically valid by attempting to run them (expect import failures only, not syntax errors).

4. Commit: test files only, no implementation.

## Must-Haves

- [ ] `hours-layer.test.ts` covers getStudioHours, setStudioHours, getHolidays, addHoliday, removeHoliday, isHoliday, and tenant isolation
- [ ] `shifts-layer.test.ts` covers getStaffShifts, setStaffShifts, getAllShifts, isStaffAvailable (8+ scenarios), and tenant isolation
- [ ] Tests use the established pattern: `db` + `cleanDb` + `closeDb` from `./setup`, two-tenant setup
- [ ] Import paths match the cross-package pattern: `../../../../apps/web/src/lib/server/hours/index`

## Verification

- `npx tsc --noEmit` on the test files or `pnpm --filter @repo/db test -- --grep "hours-layer"` — should fail with module-not-found, not syntax errors
- Files exist at the expected paths

## Observability Impact

- Signals added/changed: None (test files only)
- How a future agent inspects this: Run the test files — they report pass/fail per describe block
- Failure state exposed: Import errors indicate the service layer isn't implemented yet; assertion failures indicate contract violations

## Inputs

- `packages/db/src/__tests__/setup.ts` — shared test infrastructure (db, cleanDb, closeDb)
- `packages/db/src/__tests__/service-layer.test.ts` — reference pattern for test structure
- `packages/db/src/__tests__/staff-layer.test.ts` — reference pattern for FK-dependent test setup
- `packages/db/src/schema/hours.ts` — table shapes (studioHours, holidays, staffShifts)
- S03-RESEARCH.md — API surface design and isStaffAvailable contract

## Expected Output

- `packages/db/src/__tests__/hours-layer.test.ts` — complete integration test file for hours + holidays service layer
- `packages/db/src/__tests__/shifts-layer.test.ts` — complete integration test file for shifts service layer + isStaffAvailable composite query
