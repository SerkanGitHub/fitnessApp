---
id: T01
parent: S04
milestone: M001
provides:
  - getAvailableSlots() scheduling engine function
  - 13 integration tests covering all 5 constraint layers
key_files:
  - apps/web/src/lib/server/scheduling/index.ts
  - packages/db/src/__tests__/scheduling-engine.test.ts
key_decisions:
  - Slot interval fixed at 15 minutes, matching industry standard for appointment granularity
  - notInArray filter for cancelled/no_show statuses rather than inArray for blocking statuses — more defensive against new status values
  - Pure UTC computation throughout — minutesToDate and timeToMinutes work in UTC to avoid timezone drift per D028
patterns_established:
  - Scheduling engine as pure-computation service layer function — no HTTP dependency, takes db + params, returns typed slot array
  - Time bridging helpers (timeToMinutes, minutesToDate) for converting between HH:MM time strings and Date objects
  - Test cleanup pattern — each test that inserts appointments cleans up after itself to avoid cross-test interference
observability_surfaces:
  - Empty slot array is the observable signal for blocked availability — test matrix documents which constraint layer each test exercises
duration: 20min
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T01: Scheduling engine — slot computation module and tests

**Built `getAvailableSlots()` that intersects studio hours, holidays, staff shifts, existing bookings (with buffer), and walk-in reservations to compute available appointment slots — verified by 13 passing integration tests.**

## What Happened

Created `apps/web/src/lib/server/scheduling/index.ts` with:
- `getAvailableSlots(db, tenantId, date, serviceId?, staffId?)` — the core scheduling engine
- `timeToMinutes(timeStr)` and `minutesToDate(dateStr, minutes)` helpers for time type bridging
- Five constraint layers evaluated in order: studio hours → holidays → staff eligibility → shifts → booking overlap
- Slot generation at 15-minute intervals within each shift window
- Overlap detection using `[slotStart, slotStart+duration)` vs `[apptStart, apptEnd+buffer)` interval math
- Only `cancelled` and `no_show` appointments excluded from blocking — all other statuses block

Created `packages/db/src/__tests__/scheduling-engine.test.ts` with 13 test cases:
1. Basic slot generation (35 slots for 30-min service, 09:00-18:00)
2. Holiday closure → empty
3. Studio closed day (Sunday) → empty
4. Shift boundary — last slot respects service duration
5. Split shifts — no slots in gap, long service can't span break
6. Buffer time blocks extended `[start, end+buffer)` window
7. Cancelled appointment does NOT block
8. Walk-in blocks slots identically to regular
9. Multi-staff returns slots for all eligible staff
10. Service filter returns only capable staff
11. Staff filter returns only that staff member
12. No shifts → no slots
13. no_show appointment does NOT block

## Verification

- `pnpm --filter @repo/db test -- --grep "scheduling"` — **13/13 tests pass**
- Full test suite remains green: **127/127 tests pass** across 10 test files
- Slice-level checks:
  - ✅ `pnpm --filter @repo/db test -- --grep "scheduling"` — passes
  - ⏳ `pnpm --filter @repo/db test -- --grep "appointment"` — not yet (T02)
  - ⏳ `pnpm --filter @repo/db test -- --grep "concurrent"` — not yet (T02)

## Diagnostics

- Empty slot array = availability blocked. Compare with test seed data to identify which constraint layer is responsible.
- Each test case documents exactly which constraint layer it exercises via test name.
- No runtime signals (pure computation module) — observability is through return values and test coverage.

## Deviations

- Added a 13th test for `no_show` status (plan listed 12 scenarios) — the must-haves explicitly mention no_show should not block, so added coverage.

## Known Issues

None.

## Files Created/Modified

- `apps/web/src/lib/server/scheduling/index.ts` — scheduling engine with `getAvailableSlots()`, `timeToMinutes()`, `minutesToDate()`
- `packages/db/src/__tests__/scheduling-engine.test.ts` — 13 integration tests covering all constraint layers and boundary conditions
