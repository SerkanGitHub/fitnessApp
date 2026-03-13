---
id: T02
parent: S04
milestone: M001
provides:
  - createAppointment() with advisory-lock concurrency safety
  - rescheduleAppointment() as atomic cancel + rebook in single transaction
  - cancelAppointment() with status transition to cancelled
  - getAppointments() with date range, staff, and status filters
  - createWalkInReservation() as thin wrapper with isWalkIn true
  - SlotConflictError (code SLOT_CONFLICT) with staffId, date correlation
  - AppointmentNotFoundError (code APPOINTMENT_NOT_FOUND)
  - hashLockKey() deterministic bigint hash for advisory lock
key_files:
  - apps/web/src/lib/server/appointments/index.ts
  - packages/db/src/__tests__/appointment-layer.test.ts
key_decisions:
  - D034 — Advisory lock via tx.execute() inside drizzle transaction, not raw postgres.js sql
  - D035 — Time strings must use HH:MM:SS format for isStaffAvailable() comparison
patterns_established:
  - Advisory lock pattern using drizzle tx.execute(drizzleSql`SELECT pg_advisory_xact_lock(...)`) inside db.transaction()
  - Appointment functions take (db, tenantId, ...) — no raw sql parameter needed
  - FNV-1a 32-bit hash for deterministic lock key derivation from tenant+staff+date triple
observability_surfaces:
  - SlotConflictError with code, staffId, date fields for programmatic handling
  - AppointmentNotFoundError with code field for programmatic handling
  - Appointment status enum tracks lifecycle (scheduled → cancelled)
duration: 25min
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T02: Appointment CRUD with advisory-lock concurrency and tests

**Built complete appointment service layer with 5 functions, advisory-lock concurrency safety, and 13 passing integration tests including concurrent booking proof.**

## What Happened

Implemented the appointment service module at `apps/web/src/lib/server/appointments/index.ts` with all 5 functions specified in the plan:

1. **`createAppointment()`** — Pre-validates service (active), staff (active), capability (staff can perform service), and availability (shifts/hours/holidays). Then opens a drizzle transaction, acquires `pg_advisory_xact_lock` via `tx.execute()`, re-checks for overlapping appointments inside the lock, and inserts if free. Throws `SlotConflictError` on double-booking.

2. **`rescheduleAppointment()`** — Atomic cancel + rebook in one transaction. Fetches old appointment, cancels it (status → cancelled), acquires advisory lock for new slot, checks overlap, inserts new appointment. On conflict, entire transaction rolls back — old appointment stays unchanged.

3. **`cancelAppointment()`** — Sets status to `cancelled` and updates `updatedAt`. Row is preserved for audit. Throws `AppointmentNotFoundError` if not found.

4. **`getAppointments()`** — Tenant-scoped query with optional `from`, `to`, `staffId`, and `status` filters. Sorted by `startTime` ascending.

5. **`createWalkInReservation()`** — Thin wrapper that delegates to `createAppointment()` with `isWalkIn: true`.

Key architectural change from the plan: the advisory lock is executed using drizzle's `tx.execute(drizzleSql`...`)` instead of a raw postgres.js `sql` client. This ensures the lock runs on the same database connection as the transaction. Using a separate raw `sql` client would acquire the lock on a different pooled connection, making it ineffective for transaction-scoped locking. Consequently, the appointment functions take `(db, tenantId, ...)` — no raw `sql` parameter needed.

Also discovered and fixed a time string format issue: `isStaffAvailable()` compares shift times using string comparison. PostgreSQL `time` columns return `HH:MM:SS` format, so callers must pass `HH:MM:SS` (not `HH:MM`) to avoid comparison bugs like `'09:00:00' <= '09:00'` evaluating to false.

## Verification

- `pnpm --filter @repo/db test -- --grep "appointment"` — **13/13 tests pass**
- `pnpm --filter @repo/db test -- --grep "concurrent"` — **concurrent booking test passes** (exactly 1 of 3 parallel attempts succeeds, 2 get SlotConflictError)
- `pnpm --filter @repo/db test -- --grep "scheduling"` — **13/13 scheduling tests still pass** (no regressions)
- Total: **140/140 tests pass** across all test files

### Slice-level verification status:
- ✅ `pnpm --filter @repo/db test -- --grep "scheduling"` — pass
- ✅ `pnpm --filter @repo/db test -- --grep "appointment"` — pass
- ✅ `pnpm --filter @repo/db test -- --grep "concurrent"` — pass
- ⬜ API routes (T03 scope)

## Diagnostics

- **SlotConflictError**: `error.code === 'SLOT_CONFLICT'`, `error.staffId`, `error.date` — identifies which staff member and date had the conflict
- **AppointmentNotFoundError**: `error.code === 'APPOINTMENT_NOT_FOUND'` — stable code for programmatic handling
- **Advisory lock key**: `hashLockKey(tenantId, staffId, date)` returns deterministic bigint string from FNV-1a hash of `tenantId:staffId:date`
- **Appointment status**: query `appointments` table with `status` filter — `scheduled` means active, `cancelled` means freed slot

## Deviations

- **Removed `sql` parameter from function signatures**: Plan specified `createAppointment(db, sql, tenantId, input)` with raw postgres.js `sql` for advisory locks. Changed to `createAppointment(db, tenantId, input)` using drizzle's `tx.execute()` instead. This is architecturally correct — raw `sql` would use a different connection from the transaction. Recorded as D034.
- **Added `HH:MM:SS` time format**: Discovered during testing that `isStaffAvailable()` string comparison fails with `HH:MM` format against PG's `HH:MM:SS` returns. Fixed in `createAppointment()`. Recorded as D035.

## Known Issues

None.

## Files Created/Modified

- `apps/web/src/lib/server/appointments/index.ts` — Complete appointment service module with 5 functions, 2 error types, and hashLockKey helper
- `packages/db/src/__tests__/appointment-layer.test.ts` — 13 integration tests covering create, buffer, walk-in, conflict, concurrency, reschedule, cancel, date-range query, slot freeing, and tenant isolation
- `.gsd/DECISIONS.md` — Added D034 (advisory lock via tx.execute) and D035 (HH:MM:SS time format)
