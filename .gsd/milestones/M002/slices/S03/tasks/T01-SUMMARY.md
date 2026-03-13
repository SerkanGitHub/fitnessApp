---
id: T01
parent: S03
milestone: M002
provides:
  - customerId propagation in rescheduleAppointment()
  - customerId filter in getAppointments()
  - contract tests proving both behaviors
key_files:
  - apps/web/src/lib/server/appointments/index.ts
  - packages/db/src/__tests__/appointment-layer.test.ts
key_decisions:
  - none
patterns_established:
  - none
observability_surfaces:
  - none — data layer changes only, no new runtime signals
duration: 15m
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T01: Fix customerId propagation and add customerId filter with tests

**Fixed rescheduleAppointment() to copy customerId to new appointment row, added customerId filter to getAppointments(), and added 5 contract tests proving both.**

## What Happened

Two data-layer gaps were blocking the "my appointments" feature:

1. **customerId propagation** — `rescheduleAppointment()` copied `customerName`, `customerPhone`, `isWalkIn`, `notes` from the old appointment to the new one but omitted `customerId`. Added `customerId: oldAppt.customerId` to the insert `.values()` block.

2. **customerId filter** — `getAppointments()` had no way to query by customer. Extended `GetAppointmentsOpts` with optional `customerId` field and added a condition: `if (opts.customerId) { conditions.push(eq(appointments.customerId, opts.customerId)); }`.

3. **Contract tests** — Added 5 new tests in 2 describe blocks:
   - `rescheduleAppointment — customerId propagation`: (a) reschedule copies customerId, (b) reschedule preserves null customerId for walk-ins
   - `getAppointments — customerId filter`: (a) filters by customerId returning correct subset, (b) no-match returns empty array, (c) without filter returns all appointments

Seeded two customer rows (`customerX`, `customerY`) in the test setup to satisfy the FK constraint.

## Verification

- `pnpm --filter db test` — **182 tests passed** (177 existing + 5 new), 0 failures
- Inspected `rescheduleAppointment` insert values — `customerId: oldAppt.customerId` is present at line 324
- Inspected `getAppointments` conditions — `customerId` filter applied at lines 392-393

### Slice-level verification (partial — T01 is first task):
- ✅ `pnpm --filter db test` — all existing tests plus new tests pass
- ⬜ Manual: chat "Meine Termine" — not yet (requires T02/T03)
- ⬜ Manual: cancel appointment — not yet (requires T02/T03)
- ⬜ Manual: reschedule appointment — not yet (requires T02/T03)
- ⬜ Manual: unauthenticated user — not yet (requires T02/T03)

## Diagnostics

No new runtime signals. To inspect: query `appointments` table after `rescheduleAppointment()` — the new row's `customerId` should match the old row's. Call `getAppointments(db, tenantId, { customerId })` to filter by customer.

## Deviations

Added 3 extra tests beyond the 2 minimum required (null customerId preservation, no-match empty array, without-filter returns all) for better coverage.

## Known Issues

None.

## Files Created/Modified

- `apps/web/src/lib/server/appointments/index.ts` — Added `customerId: oldAppt.customerId` to reschedule insert, added `customerId` to `GetAppointmentsOpts`, added filter condition in `getAppointments()`
- `packages/db/src/__tests__/appointment-layer.test.ts` — Imported `customers` schema, seeded 2 customer rows, added 5 new tests in 2 describe blocks
