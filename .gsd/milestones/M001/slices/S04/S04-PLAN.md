# S04: Scheduling Engine & Appointment API

**Goal:** Available slots are computed correctly intersecting all constraints (studio hours, holidays, shifts, existing bookings, buffer time, walk-ins). Appointments can be booked, rescheduled, and canceled with conflict prevention. Concurrent safety proven via parallel tests.
**Demo:** Run the test suite — scheduling engine computes correct slots for multiple scenarios; booking/rescheduling/canceling works; two simultaneous booking attempts for the same slot result in exactly one success.

## Must-Haves

- Scheduling module computes available slots by intersecting 5 constraint layers: studio hours, holidays, staff shifts, existing bookings (with buffer), and walk-in reservations
- Slot generation respects service duration — no slot offered that would extend past shift end or studio close
- Buffer time is added post-appointment and blocks subsequent slots but does not prevent the buffered appointment itself from being booked
- Cancelled and no-show appointments do NOT block availability
- Walk-in reservations consume slots identically to regular bookings
- Appointment CRUD: create, reschedule (cancel + rebook atomically), cancel with status transitions
- Advisory lock on (tenant, staff, date) prevents double-booking under concurrent requests
- Two parallel `createAppointment()` calls for the same slot → exactly one succeeds, one gets `SlotConflictError`
- API routes for availability queries, appointment CRUD, and walk-in reservation
- All operations tenant-scoped via `tenantDb()`
- Comprehensive test matrix: shift boundaries, split shifts, overlapping bookings, buffer math, holiday closures, multi-staff scenarios, concurrency

## Proof Level

- This slice proves: contract + integration (service layer functions tested against real PostgreSQL; concurrent booking safety proven with parallel test requests)
- Real runtime required: yes (PostgreSQL for advisory locks and concurrent transactions)
- Human/UAT required: no

## Verification

- `pnpm --filter @repo/db test -- --grep "scheduling"` — scheduling engine slot computation tests pass
- `pnpm --filter @repo/db test -- --grep "appointment"` — appointment CRUD and conflict tests pass
- `pnpm --filter @repo/db test -- --grep "concurrent"` — parallel booking tests prove only one succeeds
- All tests in: `packages/db/src/__tests__/scheduling-engine.test.ts`, `packages/db/src/__tests__/appointment-layer.test.ts`
- At least one test verifies `SlotConflictError` is thrown with a stable error code for diagnostic inspection

## Observability / Diagnostics

- Runtime signals: `SlotConflictError` with `code: 'SLOT_CONFLICT'` for double-booking attempts; `AppointmentNotFoundError` with `code: 'APPOINTMENT_NOT_FOUND'` for missing appointment mutations
- Inspection surfaces: advisory lock key derivation is deterministic and logged-friendly (`tenantId:staffId:date` hash); appointment status enum provides state machine visibility
- Failure visibility: conflict errors include `staffId`, `date`, and `requestedSlot` in the error for correlation; cancelled appointments retain their row with `status: 'cancelled'` for audit
- Redaction constraints: customer phone numbers in appointment data — no logging of raw phone values in error messages

## Integration Closure

- Upstream surfaces consumed:
  - `@repo/db/schema` — `appointments`, `services`, `staff`, `staffCapabilities`, `studioHours`, `holidays`, `staffShifts` tables
  - `@repo/db/client` — `getDb()`, `getSql()`, `createDb()` singletons
  - `@repo/db/tenant` — `tenantDb()` for scoped queries
  - `apps/web/src/lib/server/shifts/index.ts` — `isStaffAvailable()`, `getStaffShifts()`, `getAllShifts()`
  - `apps/web/src/lib/server/staff/index.ts` — `getStaffForService()`, `getStaffById()`
  - `apps/web/src/lib/server/services/index.ts` — `getServiceById()`
  - `apps/web/src/lib/server/hours/index.ts` — `getStudioHours()`, `isHoliday()`
  - `apps/web/src/lib/server/api/utils.ts` — `requireTenantId()`, `validateBody()`, `validateUuid()`, `notFound()`, `conflict()`
  - `apps/web/src/lib/server/validation/schemas.ts` — existing zod4 schemas + new appointment schemas
- New wiring introduced in this slice:
  - `apps/web/src/lib/server/scheduling/index.ts` — slot computation module
  - `apps/web/src/lib/server/appointments/index.ts` — appointment CRUD + advisory-lock booking
  - `apps/web/src/routes/api/appointments/` — API routes (GET list, POST create, PATCH reschedule, DELETE cancel)
  - `apps/web/src/routes/api/availability/` — API route (GET available slots)
  - Validation schemas for appointment and availability payloads
- What remains before the milestone is truly usable end-to-end:
  - S05: Admin dashboard UI for services, staff, hours, shifts
  - S06: Admin calendar view wired to these APIs for visual appointment management

## Tasks

- [x] **T01: Scheduling engine — slot computation module and tests** `est:2h`
  - Why: This is the computational core (R005). Without correct slot computation, nothing downstream works. Tests are written first so remaining work has a clear target.
  - Files: `apps/web/src/lib/server/scheduling/index.ts`, `packages/db/src/__tests__/scheduling-engine.test.ts`
  - Do: Implement `getAvailableSlots(db, tenantId, date, serviceId?, staffId?)` that fetches studio hours, checks holidays, gets eligible staff + shifts, queries existing bookings, and generates candidate slots at 15-min intervals. Subtract occupied windows (appointment duration + buffer). Return `{ staffId, startTime, endTime }[]`. Write comprehensive tests covering: basic slot generation, holiday closure, shift boundaries, split shifts (slot can't span break), buffer time subtraction, cancelled appointments don't block, multi-staff scenarios, service-filtered and staff-filtered queries.
  - Verify: `pnpm --filter @repo/db test -- --grep "scheduling"` — all scheduling tests pass
  - Done when: `getAvailableSlots()` correctly computes slots across all constraint layers, proven by 10+ test cases including boundary conditions

- [x] **T02: Appointment CRUD with advisory-lock concurrency and tests** `est:2h`
  - Why: Implements R027 (buffer time), R029 (concurrent booking safety), and R007 (walk-in awareness). The booking path must be conflict-safe under parallel requests.
  - Files: `apps/web/src/lib/server/appointments/index.ts`, `packages/db/src/__tests__/appointment-layer.test.ts`
  - Do: Implement `createAppointment()` with advisory lock on `hash(tenantId+staffId+date)`, availability re-check inside transaction, and `SlotConflictError` on conflict. Implement `rescheduleAppointment()` as cancel-old + book-new in one transaction. Implement `cancelAppointment()` setting status to `cancelled`. Implement `getAppointments(db, tenantId, dateRange)` for listing. Implement `createWalkInReservation()` as thin wrapper with `isWalkIn: true`. Write tests covering: create happy path, create with buffer, create walk-in, reschedule, cancel, get by date range, concurrent booking (Promise.all with 2+ simultaneous creates — exactly one succeeds), cancelled appointments freeing slots.
  - Verify: `pnpm --filter @repo/db test -- --grep "appointment"` — all appointment tests pass including concurrency test
  - Done when: Appointment CRUD works with conflict prevention; concurrent test proves exactly one booking succeeds; walk-in reservations consume availability

- [x] **T03: Validation schemas and API routes for availability and appointments** `est:1.5h`
  - Why: Exposes the scheduling engine and appointment CRUD via HTTP API for S06 admin dashboard consumption. Follows established tuple-validation route pattern from S02/S03.
  - Files: `apps/web/src/lib/server/validation/schemas.ts`, `apps/web/src/routes/api/availability/+server.ts`, `apps/web/src/routes/api/appointments/+server.ts`, `apps/web/src/routes/api/appointments/[id]/+server.ts`, `apps/web/src/routes/api/appointments/[id]/reschedule/+server.ts`
  - Do: Add zod4 schemas for `createAppointmentSchema`, `rescheduleAppointmentSchema`, and `availabilityQuerySchema`. Create `GET /api/availability?date=&serviceId=&staffId=` route calling `getAvailableSlots()`. Create `GET /api/appointments?from=&to=` route. Create `POST /api/appointments` route calling `createAppointment()` with 409 on conflict. Create `POST /api/appointments/[id]/reschedule` route. Create `DELETE /api/appointments/[id]` for cancellation. All routes use `requireTenantId`, `validateBody`/`validateUuid`, and the established error patterns. Add an API-level integration test proving the routes return correct status codes for happy path and conflict scenarios.
  - Verify: `pnpm --filter @repo/db test -- --grep "appointment-api"` — API contract tests pass; manual curl against dev server returns expected shapes
  - Done when: All 5 API endpoints work with correct validation, error codes, and tenant scoping; 409 returned on double-booking

## Files Likely Touched

- `apps/web/src/lib/server/scheduling/index.ts` (new)
- `apps/web/src/lib/server/appointments/index.ts` (new)
- `apps/web/src/lib/server/validation/schemas.ts` (extend)
- `apps/web/src/routes/api/availability/+server.ts` (new)
- `apps/web/src/routes/api/appointments/+server.ts` (new)
- `apps/web/src/routes/api/appointments/[id]/+server.ts` (new)
- `apps/web/src/routes/api/appointments/[id]/reschedule/+server.ts` (new)
- `packages/db/src/__tests__/scheduling-engine.test.ts` (new)
- `packages/db/src/__tests__/appointment-layer.test.ts` (new)
