# S01: Database & Multi-Tenant Foundation

**Goal:** PostgreSQL schema exists with tenant-scoped tables for tenants, services, staff, appointments, studio hours, holidays, and staff shifts. Drizzle ORM is configured in a shared `packages/db` workspace package with a tenant-scoping query pattern. Schema is proven with seed data and integration tests.

**Demo:** Run `pnpm --filter @repo/db test` — integration tests pass against a real PostgreSQL container, proving schema creation, seed data insertion, tenant-scoped queries, and cross-tenant isolation.

## Must-Haves

- `packages/db` workspace package with Drizzle ORM schema, client, migrations, and tenant utilities
- Docker Compose with PostgreSQL for local dev
- All 8 tables defined: `tenants`, `services`, `staff`, `staff_capabilities`, `appointments`, `studio_hours`, `holidays`, `staff_shifts`
- Every table has `tenant_id` column with foreign key to `tenants` (except `tenants` itself)
- Composite indexes with `tenant_id` as leading column on all tenant-scoped tables
- `appointment_status` PostgreSQL enum: `scheduled`, `confirmed`, `in_progress`, `completed`, `cancelled`, `no_show`
- Tenant-scoped query utilities that enforce `WHERE tenant_id = ?` on every query
- Seed script that creates a test tenant with services, staff, capabilities, and sample data
- Integration tests proving: schema works, seed inserts, tenant-scoped reads, cross-tenant isolation
- SvelteKit `hooks.server.ts` extended with tenant context middleware (via `sequence()`)
- `DATABASE_URL` in `.env.example`

## Proof Level

- This slice proves: contract + integration (real PostgreSQL, real queries, real tenant isolation)
- Real runtime required: yes (Docker PostgreSQL)
- Human/UAT required: no

## Verification

- `pnpm --filter @repo/db test` — runs Vitest integration tests against real PostgreSQL:
  - `packages/db/src/__tests__/schema.test.ts` — tables exist with correct columns
  - `packages/db/src/__tests__/seed.test.ts` — seed data inserts and reads back correctly
  - `packages/db/src/__tests__/tenant-isolation.test.ts` — cross-tenant queries return empty results; same-tenant queries return expected data
- `pnpm --filter @repo/db db:push` — schema pushes to PostgreSQL without errors
- `pnpm --filter @repo/db db:seed` — seed script completes without errors
- Diagnostic check: seed script logs structured output (tenant ID, record counts) for future agent inspection

## Observability / Diagnostics

- Runtime signals: `postgres.js` connection errors surface as typed exceptions with host/port/database context; seed script logs JSON `{ tenantId, services: N, staff: N, ... }` on completion
- Inspection surfaces: `packages/db/src/seed.ts` is runnable standalone (`pnpm --filter @repo/db db:seed`) to verify DB state; Drizzle Kit `studio` command for visual DB inspection
- Failure visibility: connection failures include `DATABASE_URL` (redacted) and error code; schema push failures show Drizzle Kit diff output; test failures show assertion details with actual vs expected
- Redaction constraints: `DATABASE_URL` credentials must never appear in logs — only host:port/dbname

## Integration Closure

- Upstream surfaces consumed: none (first slice)
- New wiring introduced in this slice:
  - `packages/db` → consumed by `apps/web` (added as workspace dependency)
  - `hooks.server.ts` → tenant extraction middleware chained via `sequence()`
  - `docker-compose.yml` → PostgreSQL container for all subsequent slices
  - `drizzle.config.ts` → migration/push workflow for schema changes
- What remains before the milestone is truly usable end-to-end:
  - S02: CRUD API for services and staff
  - S03: Studio hours, shifts, holidays API
  - S04: Scheduling engine and appointment API
  - S05: Admin dashboard UI for services/staff
  - S06: Admin dashboard calendar and appointments

## Tasks

- [x] **T01: Bootstrap packages/db, Docker PostgreSQL, and test infrastructure** `est:45m`
  - Why: Every other task depends on having a workspace package, a running database, and a test runner. This is the foundation.
  - Files: `packages/db/package.json`, `packages/db/tsconfig.json`, `packages/db/drizzle.config.ts`, `packages/db/vitest.config.ts`, `docker-compose.yml`, `apps/web/package.json`, `apps/web/.env.example`, `.env.example`
  - Do: Create `packages/db` with `drizzle-orm`, `postgres`, `drizzle-kit`, `vitest` dependencies. Add `drizzle.config.ts` pointing to local PG. Create `docker-compose.yml` with PostgreSQL 16 + named volume. Add `db:push`, `db:generate`, `db:migrate`, `db:seed`, `test` scripts. Add `@repo/db` as dependency in `apps/web/package.json`. Add `DATABASE_URL` to `.env.example` files. Create empty test files with `describe` blocks that import from the package.
  - Verify: `pnpm install` succeeds; `docker compose up -d` starts PostgreSQL; `pnpm --filter @repo/db db:push` connects (will fail on missing schema — that's expected at this point)
  - Done when: `packages/db` is a valid workspace package, Docker PG is accessible, and vitest can run (even with no passing tests yet)

- [x] **T02: Define complete Drizzle schema with all tables, indexes, and relations** `est:45m`
  - Why: The schema is the core deliverable of S01 — every subsequent slice builds on these table definitions. Must include all 8 tables, the appointment status enum, foreign keys, composite indexes, and Drizzle relation definitions.
  - Files: `packages/db/src/schema/index.ts`, `packages/db/src/schema/tenants.ts`, `packages/db/src/schema/services.ts`, `packages/db/src/schema/staff.ts`, `packages/db/src/schema/appointments.ts`, `packages/db/src/schema/hours.ts`, `packages/db/src/index.ts`
  - Do: Define all 8 tables per research spec. Use `uuid().defaultRandom()` for PKs, `timestamp({ withTimezone: true })` for absolute times, `time` for studio-hour times, `integer` for price (cents), `pgEnum` for appointment status. Add composite indexes with `tenant_id` as leading column. Define Drizzle `relations()` for relational query API. Add unique constraint on `staff_capabilities(tenant_id, staff_id, service_id)`. Export everything from barrel `index.ts`. Push schema to PG with `db:push` to validate.
  - Verify: `pnpm --filter @repo/db db:push` succeeds — all tables, indexes, enums, and foreign keys created in PostgreSQL
  - Done when: All 8 tables exist in PG with correct columns, types, indexes, foreign keys, and the `appointment_status` enum

- [x] **T03: Implement tenant-scoped DB client, seed script, and tenant middleware** `est:45m`
  - Why: The tenant-scoped query pattern is a core S01 requirement (R034, R036). The seed script proves the schema works end-to-end. The SvelteKit middleware wires tenant context into the request lifecycle for all future API routes.
  - Files: `packages/db/src/client.ts`, `packages/db/src/tenant.ts`, `packages/db/src/seed.ts`, `packages/db/src/index.ts`, `apps/web/src/hooks.server.ts`, `apps/web/src/app.d.ts`
  - Do: Create DB client with singleton pattern (`globalThis` guard for Vite HMR). Create `tenantDb(tenantId)` utility that returns scoped query helpers enforcing tenant_id on every operation. Create seed script that inserts a test tenant, services (3+), staff (3+), capabilities, studio hours, and sample appointments — logging structured JSON summary. Extend `hooks.server.ts` with tenant extraction middleware (from `x-tenant-id` header for dev) chained via `sequence()`. Add `tenantId` to SvelteKit `App.Locals` in `app.d.ts`.
  - Verify: `pnpm --filter @repo/db db:seed` inserts data and logs JSON summary; manual DB check via a quick test query confirms data exists
  - Done when: Seed data is in PostgreSQL, tenant-scoped client is exported, and SvelteKit middleware extracts tenant ID from requests

- [x] **T04: Write integration tests proving schema, seed, and tenant isolation** `est:40m`
  - Why: Tests are the proof that S01 delivers on its contract. Without them, we cannot claim tenant isolation works (R036) or that the schema supports the data model (R003, R028, R034).
  - Files: `packages/db/src/__tests__/schema.test.ts`, `packages/db/src/__tests__/seed.test.ts`, `packages/db/src/__tests__/tenant-isolation.test.ts`, `packages/db/src/__tests__/setup.ts`
  - Do: Create test setup that connects to PG and provides cleanup between tests. Schema tests: verify all 8 tables exist, verify key columns and types via `information_schema` queries. Seed tests: run seed logic, verify record counts per table, verify FK integrity. Tenant isolation tests: create two tenants, insert data for each, verify queries with tenant A's ID return only tenant A's data, verify tenant B sees none of tenant A's records. Use the `tenantDb()` wrapper for all scoped queries.
  - Verify: `pnpm --filter @repo/db test` — all tests pass green
  - Done when: All integration tests pass against real PostgreSQL, proving schema correctness, seed data integrity, and cross-tenant isolation

## Files Likely Touched

- `docker-compose.yml`
- `packages/db/package.json`
- `packages/db/tsconfig.json`
- `packages/db/drizzle.config.ts`
- `packages/db/vitest.config.ts`
- `packages/db/src/index.ts`
- `packages/db/src/client.ts`
- `packages/db/src/tenant.ts`
- `packages/db/src/seed.ts`
- `packages/db/src/schema/index.ts`
- `packages/db/src/schema/tenants.ts`
- `packages/db/src/schema/services.ts`
- `packages/db/src/schema/staff.ts`
- `packages/db/src/schema/appointments.ts`
- `packages/db/src/schema/hours.ts`
- `packages/db/src/__tests__/setup.ts`
- `packages/db/src/__tests__/schema.test.ts`
- `packages/db/src/__tests__/seed.test.ts`
- `packages/db/src/__tests__/tenant-isolation.test.ts`
- `apps/web/package.json`
- `apps/web/src/hooks.server.ts`
- `apps/web/src/app.d.ts`
- `apps/web/.env.example`
- `.env.example`
