---
estimated_steps: 4
estimated_files: 5
---

# T04: Write integration tests proving schema, seed, and tenant isolation

**Slice:** S01 — Database & Multi-Tenant Foundation
**Milestone:** M001

## Description

Fill in the test files created in T01 with real integration tests that prove the S01 contract: the schema is correct, seed data works, and tenant isolation is enforced. These tests run against real PostgreSQL — no mocks. This task is the verification gate for the entire slice and directly proves R036 (tenant-scoped data isolation) and R034 (multi-tenant data architecture).

## Steps

1. Create `packages/db/src/__tests__/setup.ts` — shared test setup that: connects to PostgreSQL using `DATABASE_URL`, provides a `cleanDb()` helper that truncates all tables in correct FK order (appointments → staff_capabilities → staff_shifts → studio_hours → holidays → services → staff → tenants), and provides `afterAll` to close the connection. Export the db instance and helpers for all test files.
2. Write `packages/db/src/__tests__/schema.test.ts` — query `information_schema.tables` to verify all 8 tables exist. Query `information_schema.columns` for key columns: verify `appointments.start_time` is `timestamp with time zone`, `services.price` is `integer`, `studio_hours.open_time` is `time without time zone`, `tenants.id` is `uuid`. Verify the `appointment_status` enum contains all 6 expected values. Verify key indexes exist via `pg_indexes`.
3. Write `packages/db/src/__tests__/seed.test.ts` — run the seed function (not the CLI script), verify record counts: 1 tenant, 3+ services, 3+ staff, capability assignments exist, 7 studio_hours rows, 2+ appointments. Verify FK integrity: every `services.tenant_id` references an existing tenant, every `staff_capabilities.staff_id` references an existing staff member, every appointment references valid staff and service.
4. Write `packages/db/src/__tests__/tenant-isolation.test.ts` — the critical test. Create tenant A and tenant B. Insert 2 services for tenant A, 1 service for tenant B. Using `tenantDb(db, tenantA.id)`, query services — assert exactly 2 results, both belonging to tenant A. Using `tenantDb(db, tenantB.id)`, query services — assert exactly 1 result belonging to tenant B. Insert staff for tenant A, query with tenant B's scope — assert 0 results. This proves R036. Also test that `tenantDb` insert auto-injects the correct tenant_id.

## Must-Haves

- [ ] Test setup with DB connection and cleanup between tests
- [ ] Schema tests verify all 8 tables, key column types, enum values, and indexes
- [ ] Seed tests verify record counts and FK integrity
- [ ] Tenant isolation tests prove cross-tenant queries return empty results
- [ ] Tenant isolation tests prove same-tenant queries return correct data
- [ ] Tenant isolation tests prove `tenantDb` insert auto-injects tenant_id
- [ ] All tests pass: `pnpm --filter @repo/db test`

## Verification

- `pnpm --filter @repo/db test` — all tests pass green
- Tests run against real PostgreSQL (not mocked)
- Test output shows clear test names for each assertion category

## Observability Impact

- Signals added/changed: Test suite acts as the ongoing regression signal for the data layer — any schema change that breaks the contract will fail here
- How a future agent inspects this: Run `pnpm --filter @repo/db test` to verify data layer health; read test file names and describe blocks for coverage map
- Failure state exposed: Vitest output shows exact assertion that failed with expected vs actual values; test names indicate which contract (schema/seed/isolation) broke

## Inputs

- `packages/db/src/client.ts` — DB client factory (from T03)
- `packages/db/src/tenant.ts` — tenant-scoped query utilities (from T03)
- `packages/db/src/seed.ts` — seed function (from T03)
- `packages/db/src/schema/` — all table definitions (from T02)
- Docker PostgreSQL running with schema pushed (from T01/T02)

## Expected Output

- `packages/db/src/__tests__/setup.ts` — shared test infrastructure
- `packages/db/src/__tests__/schema.test.ts` — schema verification tests (passing)
- `packages/db/src/__tests__/seed.test.ts` — seed verification tests (passing)
- `packages/db/src/__tests__/tenant-isolation.test.ts` — tenant isolation proof tests (passing)
- All tests green: proof that S01 contract is met
