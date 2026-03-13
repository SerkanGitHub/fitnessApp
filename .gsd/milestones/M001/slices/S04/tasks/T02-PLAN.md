---
estimated_steps: 5
estimated_files: 2
---

# T02: Appointment CRUD with advisory-lock concurrency and tests

**Slice:** S04 — Scheduling Engine & Appointment API
**Milestone:** M001

## Description

Build the appointment service layer with create, reschedule, cancel, list, and walk-in reservation functions. The critical path is `createAppointment()` which uses PostgreSQL advisory locks (`pg_advisory_xact_lock`) to serialize concurrent booking attempts for the same (tenant, staff, date) combination. Inside the lock, availability is re-verified before insert. If the slot is taken, a typed `SlotConflictError` is thrown.

This task also creates `rescheduleAppointment()` (cancel old + book new in one transaction), `cancelAppointment()` (status transition to `cancelled`), `getAppointments()` (date range query), and `createWalkInReservation()` (thin wrapper with `isWalkIn: true`).

Concurrency is proven by a test that fires `Promise.all` with multiple simultaneous `createAppointment()` calls for the same slot — exactly one must succeed.

## Steps

1. Create `apps/web/src/lib/server/appointments/index.ts` with:
   - Error types: `SlotConflictError` (code: `SLOT_CONFLICT`), `AppointmentNotFoundError` (code: `APPOINTMENT_NOT_FOUND`)
   - Helper: `hashLockKey(tenantId, staffId, date)` — deterministic bigint from string hash for advisory lock
   - `createAppointment(db, sql, tenantId, input: { staffId, serviceId, customerName, customerPhone?, startTime, endTime, bufferMinutes?, isWalkIn?, notes? })`:
     - Validate service exists and is active via `getServiceById()`
     - Validate staff exists and is active via `getStaffById()`
     - Validate staff can perform service via `getStaffForService()` membership check
     - Validate staff is available (shifts/hours/holidays) via `isStaffAvailable()`
     - Open transaction with `db.transaction()`: acquire `pg_advisory_xact_lock(hashLockKey(...))` via `sql`, re-query existing appointments for overlap, insert if free, throw `SlotConflictError` if taken
     - Return the created appointment row
   - `rescheduleAppointment(db, sql, tenantId, appointmentId, newSlot: { startTime, endTime, staffId? })`:
     - Inside a single transaction: fetch existing appointment, cancel it (set status `cancelled`), create new appointment with same service/customer data at new slot (with advisory lock)
     - Throw `AppointmentNotFoundError` if appointment doesn't exist
   - `cancelAppointment(db, tenantId, appointmentId)`:
     - Set status to `cancelled` and `updatedAt` to now
     - Throw `AppointmentNotFoundError` if not found
   - `getAppointments(db, tenantId, opts: { from?: Date, to?: Date, staffId?, status? })`:
     - Query appointments with optional date range, staff, and status filters
     - Return sorted by `startTime`
   - `createWalkInReservation(db, sql, tenantId, input)`:
     - Delegates to `createAppointment()` with `isWalkIn: true`

2. Create `packages/db/src/__tests__/appointment-layer.test.ts` with test cases:
   - **Create happy path**: create appointment within valid slot → returns appointment with correct fields
   - **Create with buffer**: appointment created with `bufferMinutes: 15` → stored correctly
   - **Create walk-in**: `createWalkInReservation()` → appointment with `isWalkIn: true`
   - **Create conflict**: two appointments at same time for same staff → second throws `SlotConflictError` with `code: 'SLOT_CONFLICT'`
   - **Concurrent booking**: `Promise.all([createAppointment(...), createAppointment(...)])` for same slot → exactly one succeeds, one throws `SlotConflictError`
   - **Reschedule happy path**: reschedule moves appointment to new time → old marked `cancelled`, new one `scheduled`
   - **Reschedule to conflict**: reschedule to occupied slot → throws `SlotConflictError`, original appointment unchanged
   - **Cancel**: cancel appointment → status becomes `cancelled`
   - **Cancel non-existent**: cancel with bad ID → throws `AppointmentNotFoundError`
   - **Get by date range**: list appointments filtered by from/to dates
   - **Cancelled appointments free slots**: cancel appointment, then create new one at same time → succeeds
   - **Tenant isolation**: appointment in tenant A not visible in tenant B query

3. Wire the `sql` (raw postgres.js) client into the appointment functions by importing `getSql()` from `@repo/db/client`. In tests, use the `sql` export from `./setup`.

4. Ensure advisory lock key generation is deterministic: use a simple string-to-bigint hash function that works with `pg_advisory_xact_lock($1::bigint)`.

5. Run all appointment tests and verify they pass, including the concurrent booking test.

## Must-Haves

- [ ] `createAppointment()` uses advisory lock and re-checks availability inside transaction
- [ ] `SlotConflictError` thrown with stable `code: 'SLOT_CONFLICT'` on double-booking
- [ ] Concurrent `Promise.all` test proves exactly one booking succeeds
- [ ] `rescheduleAppointment()` is atomic: cancel + rebook in one transaction
- [ ] `cancelAppointment()` sets status to `cancelled`, doesn't delete
- [ ] Walk-in reservation is a regular appointment with `isWalkIn: true`
- [ ] Cancelled appointments free their slot for rebooking
- [ ] All operations are tenant-scoped

## Verification

- `pnpm --filter @repo/db test -- --grep "appointment"` — all tests pass
- Concurrent booking test specifically passes with exactly one success and one `SlotConflictError`
- Error `code` property is checked in test assertions for diagnostic stability

## Observability Impact

- Signals added/changed: `SlotConflictError` with `code: 'SLOT_CONFLICT'`, `staffId`, `date` fields; `AppointmentNotFoundError` with `code: 'APPOINTMENT_NOT_FOUND'`
- How a future agent inspects this: Check error `code` property for programmatic handling; query appointments table with status filter for state inspection
- Failure state exposed: conflict errors carry correlation data (staffId, date, requested slot); appointment status enum tracks lifecycle (`scheduled` → `cancelled`)

## Inputs

- `apps/web/src/lib/server/scheduling/index.ts` — `getAvailableSlots()` from T01 (used to verify slot is actually free)
- `apps/web/src/lib/server/shifts/index.ts` — `isStaffAvailable()` for pre-validation
- `apps/web/src/lib/server/staff/index.ts` — `getStaffById()`, `getStaffForService()` for validation
- `apps/web/src/lib/server/services/index.ts` — `getServiceById()` for duration and active check
- `@repo/db/client` — `getSql()` for advisory locks
- `@repo/db/schema` — `appointments` table
- `packages/db/src/__tests__/setup.ts` — shared test harness (both `db` and `sql`)

## Expected Output

- `apps/web/src/lib/server/appointments/index.ts` — complete appointment service module with all 5 functions and 2 error types exported
- `packages/db/src/__tests__/appointment-layer.test.ts` — 12+ passing tests including concurrent booking proof
