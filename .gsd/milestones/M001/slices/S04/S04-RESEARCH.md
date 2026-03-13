# S04: Scheduling Engine & Appointment API — Research

**Date:** 2026-03-12

## Summary

S04 is the computational core of the booking engine. It must produce two new service modules — `scheduling/` (slot computation) and `appointments/` (CRUD + conflict prevention) — plus their API routes and a comprehensive test suite proving correctness under concurrent load.

All upstream dependencies are in place: the `appointments` table schema exists with `bufferMinutes`, `isWalkIn`, `startTime`/`endTime` (timestamptz), and a composite index on `(tenant_id, staff_id, start_time, end_time)`. The `isStaffAvailable()` function from S03 validates the three structural constraint layers (studio hours → holidays → shifts). The `getSql()` raw postgres.js client is already exposed in `@repo/db/client` specifically for advisory locks. Service durations live on `services.durationMinutes`, staff capabilities on `staff_capabilities`, and tenant scoping via `tenantDb()` is proven.

The high-risk areas are (a) slot computation correctness — intersecting 5 constraint layers without subtle off-by-one or boundary bugs, and (b) concurrent booking safety — proving that two simultaneous requests for the same slot result in exactly one success. The recommended approach uses PostgreSQL advisory locks (via `pg_advisory_xact_lock`) inside a serializable transaction for the booking path, and pure computation (no locking) for the read-only availability path.

## Recommendation

**Approach: Two-module design with advisory-lock concurrency**

1. **`scheduling/index.ts`** — Pure computation module. `getAvailableSlots(db, tenantId, date, serviceId?, staffId?)` fetches all constraints (studio hours, holidays, shifts, existing bookings, walk-in reservations) for the requested date, then computes open slot windows by:
   - Getting studio hours for the day-of-week
   - Checking holiday closure
   - Getting staff shifts for eligible staff (filtered by capability if serviceId provided)
   - Getting existing appointments for that date range
   - Generating candidate slots at configurable intervals (e.g., 15 min)
   - Subtracting occupied windows (appointment duration + buffer)
   - Returning `{ staffId, startTime, endTime }[]`

2. **`appointments/index.ts`** — Mutation module with conflict-safe booking. `createAppointment()` uses a transaction with `pg_advisory_xact_lock(hashint8)` keyed on `(tenantId, staffId, date)` to serialize concurrent attempts for the same stylist-day. Inside the lock: re-check availability, insert, return. If the slot is taken, throw a typed `SlotConflictError`.

3. **Advisory locks over `SELECT FOR UPDATE`** — The appointments table doesn't have pre-existing slot rows to lock. Advisory locks let us serialize writes for a specific (staff, date) combination without requiring sentinel rows or table-level locks.

4. **Walk-in awareness** — Walk-in reservations are just appointments with `isWalkIn: true`. They consume the same slots and reduce availability identically to regular bookings. `createWalkInReservation()` is a thin wrapper over `createAppointment()` with `isWalkIn: true`.

5. **Buffer time** — Stored per-appointment in `bufferMinutes`. When computing occupied windows, the effective end time is `endTime + bufferMinutes`. The buffer is set at creation time based on the service or a default.

## Don't Hand-Roll

| Problem | Existing Solution | Why Use It |
|---------|------------------|------------|
| Tenant scoping | `tenantDb(db, tenantId)` from `@repo/db/tenant` | Structural enforcement, proven in S01-S03 |
| Staff availability checks | `isStaffAvailable()` from `shifts/index.ts` | Already validates studio hours → holidays → shifts |
| Staff capability filtering | `getStaffForService()` from `staff/index.ts` | Returns active staff who can perform a service |
| Service duration lookup | `getServiceById()` from `services/index.ts` | Returns `durationMinutes` needed for slot sizing |
| Raw SQL / advisory locks | `getSql()` from `@repo/db/client` | postgres.js client already exposed for this purpose |
| Request validation | zod4 schemas in `validation/schemas.ts` | Centralized, matches project conventions |
| API route utilities | `requireTenantId`, `validateBody`, `validateUuid`, `notFound`, `conflict` from `api/utils.ts` | Tuple-return pattern established in S02 |
| Transaction support | `db.transaction()` with Drizzle's PG transaction config | Supports `isolationLevel: 'serializable'` |

## Existing Code and Patterns

- `packages/db/src/schema/appointments.ts` — Table has all needed columns: `startTime`/`endTime` (timestamptz), `bufferMinutes` (int, default 0), `isWalkIn` (bool, default false), `status` enum (scheduled/confirmed/in_progress/completed/cancelled/no_show). Composite index on `(tenant_id, staff_id, start_time, end_time)` already exists for efficient overlap queries.
- `packages/db/src/client.ts` — `getSql()` returns raw postgres.js `Sql` client. Comment explicitly mentions "advisory locks in S04".
- `apps/web/src/lib/server/shifts/index.ts` — `isStaffAvailable(db, tenantId, staffId, date, startTime, endTime)` checks studio hours → holidays → shifts. Reuse for pre-validation before booking.
- `apps/web/src/lib/server/staff/index.ts` — `getStaffForService(db, tenantId, serviceId)` returns active staff with capability. Use for "any available stylist" slot queries.
- `apps/web/src/lib/server/services/index.ts` — `getServiceById(db, tenantId, id)` returns service with `durationMinutes`.
- `apps/web/src/lib/server/hours/index.ts` — `getStudioHours(db, tenantId)` returns 7-day schedule, `isHoliday(db, tenantId, date)` for closure check.
- `apps/web/src/lib/server/api/utils.ts` — `conflict(message)` already returns 409 response — use for double-booking attempts.
- `packages/db/src/__tests__/setup.ts` — Shared test setup with `cleanDb()` (truncates all tables), `closeDb()`, shared `db` instance. Tests use `fileParallelism: false`.
- `apps/web/src/routes/api/staff/[id]/shifts/+server.ts` — Reference pattern for API routes with nested resources, typed error handling, and tuple validation.

## Constraints

- **Timestamp handling** — Appointments use `timestamp with time zone` (JS `Date`). Studio hours/shifts use `time` (string `HH:MM`). Slot computation must bridge these types correctly for a given date.
- **UTC day-of-week** — D028 mandates `new Date(dateString).getUTCDay()` for date-to-dayOfWeek conversion. Must be consistent across scheduling and shifts modules.
- **No unique constraint on appointment slots** — The appointments table has no unique index on (staff, start, end). Conflict prevention must be enforced at the application layer inside a serialized transaction.
- **Soft-delete semantics** — Services and staff use `active: false` for deletion (D019). Scheduling must filter to active staff/services. But existing appointments with inactive staff should still be visible.
- **Cancelled appointments don't block slots** — Status `cancelled` and `no_show` appointments should NOT be subtracted from availability. Only `scheduled`, `confirmed`, and `in_progress` block slots.
- **zod4 syntax** — Use `z.uuid()`, `z.int()`, not `z.string().uuid()`. Use `zod4` adapter for superforms.
- **Test isolation** — Tests share one PG database and use TRUNCATE between suites. `fileParallelism: false` in vitest config.
- **No `SELECT FOR UPDATE`** — There are no pre-existing slot rows to lock. Must use advisory locks or serializable isolation.

## Common Pitfalls

- **Off-by-one at shift boundaries** — A 30-min appointment starting at 17:30 with a shift ending at 18:00 is valid. But 17:31 is not if the service is 30 min. Slot generation must respect `startTime + duration <= shiftEnd AND startTime + duration <= studioClose`.
- **Buffer time double-counting** — Buffer is post-appointment dead time. When checking if a slot is free, the occupied window for an existing booking is `[startTime, endTime + bufferMinutes)`. But the new appointment's own buffer should NOT extend past shift/studio close — it's informational cleanup time, not a hard constraint on the next booking.
- **Time type mismatch** — Studio hours are `time` strings (`"09:00"`), appointments are `timestamptz` (`Date`). Must convert correctly when comparing. Use `date + time` → `new Date(date + 'T' + time + ':00Z')` for UTC comparison.
- **Walk-in slots are just appointments** — Don't create a separate table or mechanism. Walk-ins are appointments with `isWalkIn: true`. The scheduling engine treats them identically when computing availability.
- **Advisory lock key collision** — Use a deterministic hash: `hashText(tenantId + staffId + date)` → bigint. postgres.js can execute `SELECT pg_advisory_xact_lock($1)` with a bigint parameter.
- **Concurrent test timing** — Parallel booking tests must use real concurrent promises (`Promise.all`), not sequential calls. A sequential test won't surface race conditions.
- **Rescheduling = cancel old + book new** — Don't try to update in-place. Cancel the old appointment, then create a new one inside the same transaction to ensure atomicity.

## Open Risks

- **Advisory lock hash collisions** — Two different (tenant, staff, date) tuples could theoretically hash to the same bigint, causing unnecessary serialization. Risk is extremely low with a good hash function and has no correctness impact (just performance).
- **Timezone edge cases** — Dates near midnight UTC could map to the wrong day in local time. For M001 (single-timezone studio), this is acceptable. Flag for revisit if multi-timezone support is added.
- **Split shifts and multi-slot spanning** — A 2-hour coloring service cannot span a lunch break (e.g., shifts 09-12 and 14-18). The slot generation must treat each shift segment independently and only offer slots that fit within a single contiguous shift.
- **Large date range queries** — `computeAvailability(dateRange)` for the calendar view could be expensive if scanning many days × many staff. May need query optimization or caching in S06 if performance is an issue. For S04, correctness over performance.
- **Buffer time is per-appointment, not per-service** — The schema stores `bufferMinutes` on the appointment row, not the service. The API will need to accept an optional buffer or derive it from a service/tenant default. Decision needed during implementation.

## Skills Discovered

| Technology | Skill | Status |
|------------|-------|--------|
| Drizzle ORM | `bobmatnyc/claude-mpm-skills@drizzle-orm` (1.6K installs) | available — not installed |
| Drizzle ORM (Postgres) | `ccheney/robust-skills@postgres-drizzle` (369 installs) | available — not installed |
| SvelteKit | `bobmatnyc/claude-mpm-skills@sveltekit` (130 installs) | available — not installed |

None of these are critical for S04 — the existing codebase patterns are well-established and sufficient. The scheduling logic is domain-specific and won't benefit from generic ORM skills.

## Sources

- Drizzle ORM supports PostgreSQL transaction config including `isolationLevel: 'serializable'` (source: [Drizzle ORM Docs — Transactions](https://orm.drizzle.team/docs/transactions))
- `getSql()` in `packages/db/src/client.ts` explicitly designed for advisory locks in S04 (source: codebase comment)
- postgres.js supports parameterized raw queries via tagged template: `sql\`SELECT pg_advisory_xact_lock(${key})\`` (source: [postgres.js docs](https://github.com/porsager/postgres))
- `isStaffAvailable()` validates 3 constraint layers in fail-fast order per D027 (source: `apps/web/src/lib/server/shifts/index.ts`)
- Appointment status enum already has 6 states including `cancelled` and `no_show` for non-blocking statuses (source: `packages/db/src/schema/appointments.ts`)
