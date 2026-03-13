---
estimated_steps: 5
estimated_files: 2
---

# T01: Scheduling engine — slot computation module and tests

**Slice:** S04 — Scheduling Engine & Appointment API
**Milestone:** M001

## Description

Build the core scheduling engine that computes available appointment slots by intersecting five constraint layers: studio hours, holidays, staff shifts, existing bookings (with buffer time), and walk-in reservations. This is the computational heart of the booking system (R005). The module is a pure-computation service layer function with no HTTP dependency — it reads all constraints from the database and returns available slots.

The test file is written alongside the implementation with comprehensive coverage. Tests must pass by the end of this task — they are not left as failing stubs.

## Steps

1. Create `apps/web/src/lib/server/scheduling/index.ts` with:
   - `getAvailableSlots(db, tenantId, date, serviceId?, staffId?)` function
   - Fetch studio hours for the day-of-week (via `getStudioHours()` or direct query); return empty if studio closed
   - Check `isHoliday(db, tenantId, date)`; return empty if holiday
   - Determine eligible staff: if `staffId` provided, use that; if `serviceId` provided, use `getStaffForService()`; otherwise all active staff
   - For each eligible staff member, fetch their shifts for the day-of-week via `getStaffShifts()`
   - Query existing non-cancelled appointments for the date range `[dayStart, dayEnd)` for each staff member
   - Generate candidate slots at 15-minute intervals within each shift window, checking: `slotStart + serviceDuration <= shiftEnd AND slotStart + serviceDuration <= studioClose`
   - Subtract occupied windows: existing appointment `[startTime, endTime + bufferMinutes)` overlaps with candidate `[slotStart, slotStart + serviceDuration)`
   - Return `{ staffId, startTime, endTime }[]` sorted by startTime then staffId
   - Helper: `timeToMinutes(timeStr)` and `minutesToDate(date, minutes)` for time type bridging
   - Use D028 convention: `new Date(dateString).getUTCDay()` for day-of-week

2. Create `packages/db/src/__tests__/scheduling-engine.test.ts` with test cases:
   - Basic slot generation: studio open 09:00-18:00, staff shift 09:00-18:00, 30-min service → correct number of slots at 15-min intervals
   - Holiday closure: date is a holiday → empty slots
   - Studio closed day: Sunday with `isClosed: true` → empty slots
   - Shift boundary: 30-min service with shift ending at 12:00 → last slot starts at 11:30, not 11:45
   - Split shifts: staff has 09:00-12:00 and 14:00-18:00 → no slots in 12:00-14:00 gap, and 2-hour service doesn't span the break
   - Buffer time: existing appointment 10:00-10:30 with 15-min buffer → 10:00, 10:15, 10:30 slots blocked (occupied until 10:45)
   - Cancelled appointment: appointment with `status: 'cancelled'` does NOT block slots
   - Walk-in reservation: appointment with `isWalkIn: true` blocks slots same as regular
   - Multi-staff: two staff members → slots returned for both
   - Service filter: `serviceId` parameter filters to staff with that capability
   - Staff filter: `staffId` parameter returns only that staff member's slots
   - No shifts configured: staff with no shifts → no slots for that staff member

3. Ensure all test setup follows existing patterns: import `db`, `cleanDb`, `closeDb` from `./setup`, use `beforeAll` for seed data, use `afterAll` for cleanup.

4. Run tests and verify all pass.

## Must-Haves

- [ ] `getAvailableSlots()` correctly intersects all 5 constraint layers
- [ ] Slot generation respects service duration — no slot extends past shift end or studio close
- [ ] Buffer time blocks `[startTime, endTime + bufferMinutes)` window
- [ ] Only `scheduled`, `confirmed`, `in_progress` appointments block slots — `cancelled` and `no_show` do not
- [ ] Walk-in appointments block slots identically to regular appointments
- [ ] Split shifts treated as independent windows — service can't span the gap
- [ ] Service filter correctly queries staff capabilities
- [ ] All tests pass against real PostgreSQL

## Verification

- `pnpm --filter @repo/db test -- --grep "scheduling"` — all tests pass
- Tests cover at least 10 distinct scenarios including boundary conditions

## Observability Impact

- Signals added/changed: None (pure computation, no runtime signals)
- How a future agent inspects this: Read the returned slot array; empty array with specific seed data indicates which constraint layer is blocking
- Failure state exposed: Empty slot array is the observable signal; test matrix documents which constraint layer each test exercises

## Inputs

- `apps/web/src/lib/server/shifts/index.ts` — `isStaffAvailable()`, `getStaffShifts()`, `getAllShifts()`
- `apps/web/src/lib/server/staff/index.ts` — `getStaffForService()`
- `apps/web/src/lib/server/services/index.ts` — `getServiceById()`
- `apps/web/src/lib/server/hours/index.ts` — `getStudioHours()`, `isHoliday()`
- `@repo/db/schema` — `appointments` table for overlap queries
- `@repo/db/tenant` — `tenantDb()` for scoped queries
- `packages/db/src/__tests__/setup.ts` — shared test harness

## Expected Output

- `apps/web/src/lib/server/scheduling/index.ts` — complete scheduling engine module with `getAvailableSlots()` exported
- `packages/db/src/__tests__/scheduling-engine.test.ts` — 10+ passing tests covering all constraint layers and boundary conditions
