---
id: T04
parent: S01
milestone: M001
provides:
  - 38 integration tests proving schema correctness, seed data integrity, and tenant isolation against real PostgreSQL
  - Shared test setup with cleanDb()/closeDb() helpers for DB lifecycle management
key_files:
  - packages/db/src/__tests__/setup.ts
  - packages/db/src/__tests__/schema.test.ts
  - packages/db/src/__tests__/seed.test.ts
  - packages/db/src/__tests__/tenant-isolation.test.ts
key_decisions:
  - Tests share a single DB connection via setup.ts; TRUNCATE CASCADE between suites for isolation
  - Schema tests use information_schema and pg_indexes queries (not Drizzle introspection) to verify actual PG state
  - Seed test imports seed() function directly rather than spawning CLI subprocess
  - Tenant isolation test creates fresh tenants per suite and verifies both positive (same-tenant sees data) and negative (cross-tenant returns empty) cases
patterns_established:
  - Test file ordering via vitest fileParallelism:false — schema first, seed second (needs clean DB), tenant-isolation last (closes connection)
  - cleanDb() truncates in FK dependency order; closeDb() in afterAll of last test file
observability_surfaces:
  - "pnpm --filter @repo/db test" — ongoing regression signal for data layer; test names indicate which contract (schema/seed/isolation) broke
  - Vitest output shows exact assertion with expected vs actual on failure
duration: 10m
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T04: Write integration tests proving schema, seed, and tenant isolation

**38 integration tests pass against real PostgreSQL, proving schema correctness (15 tests), seed data integrity (13 tests), and cross-tenant isolation (10 tests).**

## What Happened

The test files created as skeletons in T01 and filled in during T03 were verified to fully satisfy the T04 plan requirements. All 38 tests pass green against the Docker PostgreSQL instance:

- **schema.test.ts** (15 tests): Queries `information_schema.tables` to verify all 8 tables exist. Checks column types for `appointments.start_time` (timestamptz), `services.price` (integer), `studio_hours.open_time` (time without tz), `tenants.id` (uuid). Verifies the `appointment_status` enum contains all 6 values. Verifies 9 composite indexes exist via `pg_indexes`.

- **seed.test.ts** (13 tests): Runs `seed()` function directly, verifies the returned summary has correct counts. Queries each table to verify record counts (1 tenant, 3 services, 3 staff, 7+ capabilities, 7 studio_hours, 2 appointments). Runs 6 FK integrity checks confirming no orphaned records across services→tenants, staff_capabilities→staff, staff_capabilities→services, appointments→staff, appointments→services, appointments→tenants.

- **tenant-isolation.test.ts** (10 tests): Creates tenants A and B, inserts 2 services for A and 1 for B. Verifies tenant A sees exactly 2 services, tenant B sees exactly 1. Verifies cross-tenant queries return empty (A can't see B's data, B can't see A's). Tests staff isolation: inserts staff for A only, verifies B sees 0. Tests `tenantDb` insert auto-injects tenant_id correctly and the inserted record is visible only to the owning tenant. Tests `tenantDb` throws on empty tenantId.

## Verification

All slice-level verification checks pass:

- `pnpm --filter @repo/db test` — **38 tests passed** (3 files, 0 failures)
- `pnpm --filter @repo/db db:push` — schema in sync (no changes detected)
- `pnpm --filter @repo/db db:seed` — seed completes with structured JSON output
- Seed script logs `{ tenantId, tenantSlug, services: 3, staff: 3, capabilities: 7, studioHours: 7, appointments: 2 }`

## Diagnostics

- Run `pnpm --filter @repo/db test` to verify data layer health at any time
- Test names are descriptive: `schema > column types > appointments.start_time is timestamp with time zone`, `tenant isolation > service isolation > tenant A sees exactly 2 services`, etc.
- Failures show exact assertion with expected vs actual values
- Seed test failure indicates either schema drift or seed script regression

## Deviations

None. The test files were substantively written during T03 and already satisfied all T04 plan requirements. T04 verified correctness and committed the work.

## Known Issues

None.

## Files Created/Modified

- `packages/db/src/__tests__/setup.ts` — shared test infrastructure: DB connection, cleanDb(), closeDb()
- `packages/db/src/__tests__/schema.test.ts` — 15 tests verifying tables, column types, enum, indexes
- `packages/db/src/__tests__/seed.test.ts` — 13 tests verifying seed counts and FK integrity
- `packages/db/src/__tests__/tenant-isolation.test.ts` — 10 tests proving cross-tenant isolation and tenantDb insert
