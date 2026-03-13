---
estimated_steps: 4
estimated_files: 2
---

# T01: Fix customerId propagation and add customerId filter with tests

**Slice:** S03 — Conversational Reschedule & Cancel
**Milestone:** M002

## Description

Two data-layer bugs/gaps block the "my appointments" feature: (1) `rescheduleAppointment()` creates a new appointment row but doesn't copy `customerId` from the cancelled one, so rescheduled appointments vanish from the customer's view, and (2) `getAppointments()` has no `customerId` filter, so there's no way to query "appointments for this customer." This task fixes both and adds contract tests proving correctness.

## Steps

1. **Fix `rescheduleAppointment()` customerId propagation** — In `apps/web/src/lib/server/appointments/index.ts`, add `customerId: oldAppt.customerId` to the `.values({...})` object in the insert statement within the `rescheduleAppointment` transaction (around the block that copies `customerName`, `customerPhone`, `isWalkIn`, `notes`).

2. **Add `customerId` filter to `getAppointments()`** — Extend `GetAppointmentsOpts` type to include `customerId?: string`. In the `getAppointments()` function body, add a condition: `if (opts.customerId) { conditions.push(eq(appointments.customerId, opts.customerId)); }`.

3. **Write contract test: reschedule preserves customerId** — In `packages/db/src/__tests__/appointment-layer.test.ts`, add a new `describe` block `'rescheduleAppointment — customerId propagation'`. Create an appointment with `customerId` set, call `rescheduleAppointment`, and assert the returned new row has the same `customerId` as the original.

4. **Write contract test: getAppointments filters by customerId** — In the same test file, add a `describe` block `'getAppointments — customerId filter'`. Create appointments for two different customers (use different customerId UUIDs), call `getAppointments` with `customerId` filter, and assert only the matching customer's appointments are returned.

## Must-Haves

- [ ] `rescheduleAppointment()` copies `customerId` from old appointment to new appointment
- [ ] `GetAppointmentsOpts` includes optional `customerId` field
- [ ] `getAppointments()` filters by `customerId` when provided
- [ ] Contract test proves customerId survives reschedule
- [ ] Contract test proves customerId filter returns correct subset
- [ ] All existing 177+ tests still pass (no regression)

## Verification

- `pnpm --filter db test` — all existing tests pass plus 2+ new tests pass
- Inspect the `rescheduleAppointment` insert values in source — `customerId` is present
- Inspect the `getAppointments` conditions — `customerId` filter is applied

## Observability Impact

- Signals added/changed: None — data layer changes, no new runtime signals
- How a future agent inspects this: Query `appointments` table after reschedule — `customerId` should be non-null on the new row. Query `getAppointments(db, tenantId, { customerId })` — should return only that customer's appointments.
- Failure state exposed: If customerId is lost on reschedule, the appointment disappears from "my appointments" — detectable by querying the new appointment row.

## Inputs

- `apps/web/src/lib/server/appointments/index.ts` — existing `rescheduleAppointment()` and `getAppointments()` functions
- `packages/db/src/__tests__/appointment-layer.test.ts` — existing test file with patterns for creating appointments and testing queries
- `packages/db/src/schema/appointments.ts` — `appointments.customerId` column already exists with FK to customers

## Expected Output

- `apps/web/src/lib/server/appointments/index.ts` — modified: `rescheduleAppointment` copies `customerId`, `getAppointments` supports `customerId` filter
- `packages/db/src/__tests__/appointment-layer.test.ts` — modified: 2+ new test cases covering customerId propagation and filtering
