---
id: T01
parent: S01
milestone: M001
provides:
  - packages/db workspace package with Drizzle ORM and postgres.js driver
  - Docker Compose PostgreSQL 16 dev service with healthcheck
  - Vitest test runner with todo test skeletons
  - DATABASE_URL documented in .env.example files
key_files:
  - docker-compose.yml
  - packages/db/package.json
  - packages/db/drizzle.config.ts
  - packages/db/vitest.config.ts
  - packages/db/src/index.ts
  - packages/db/src/schema/index.ts
  - packages/db/src/__tests__/schema.test.ts
  - packages/db/src/__tests__/seed.test.ts
  - packages/db/src/__tests__/tenant-isolation.test.ts
key_decisions:
  - tsx added as devDependency for running seed script directly (db:seed script)
patterns_established:
  - packages/db workspace package structure with src/schema/, src/__tests__/ directories
  - Docker Compose for local dev services at repo root
  - Vitest config in packages/db with 30s timeouts for integration tests
observability_surfaces:
  - "docker compose ps" shows PostgreSQL container health
  - "docker compose exec postgres pg_isready" verifies DB connectivity
  - "docker compose logs postgres" for connection troubleshooting
duration: ~10min
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T01: Bootstrap packages/db, Docker PostgreSQL, and test infrastructure

**Created packages/db workspace, Docker PostgreSQL 16 service, Drizzle ORM config, and Vitest test skeletons with todo placeholders for all 3 integration test files.**

## What Happened

Created the foundational infrastructure for the database layer:

1. **Docker Compose** (`docker-compose.yml`): PostgreSQL 16 with named volume `cuttime-pgdata`, port 5432, healthcheck via `pg_isready`. Credentials: `cuttime/cuttime/cuttime` (user/pass/db).

2. **packages/db workspace package**: `@repo/db` with `drizzle-orm` + `postgres` (postgres.js driver) as runtime deps, `drizzle-kit` + `vitest` + `tsx` + `typescript` as dev deps. Scripts: `db:push`, `db:generate`, `db:migrate`, `db:seed`, `db:studio`, `test`, `build`. TypeScript config extends `@repo/typescript-config/base.json`.

3. **Drizzle config** (`drizzle.config.ts`): PostgreSQL dialect, schema at `./src/schema/index.ts`, reads `DATABASE_URL` from env.

4. **Vitest config** (`vitest.config.ts`): Globals enabled, 30s test/hook timeouts for integration tests.

5. **Source skeletons**: Empty barrel exports at `src/index.ts` and `src/schema/index.ts`. Three test files with `describe` blocks and `test.todo()` placeholders: `schema.test.ts`, `seed.test.ts`, `tenant-isolation.test.ts`.

6. **Wiring**: Added `@repo/db` as `workspace:*` dependency in `apps/web/package.json`. Added `DATABASE_URL` to `apps/web/.env.example` and root `.env.example`.

## Verification

All 4 verification checks passed:

- `pnpm install` — completed without errors, new workspace package resolved correctly
- `docker compose up -d` — PostgreSQL 16 container started, status: healthy
- `docker compose exec postgres pg_isready` — `/var/run/postgresql:5432 - accepting connections`
- `pnpm --filter @repo/db test` — vitest ran, 3 test files skipped (9 todo tests), runner works

Slice-level verification (partial — expected for T01):
- [x] `pnpm --filter @repo/db test` — runner works, tests are todo
- [x] `pnpm --filter @repo/db db:push` — connects to PG, reports "No changes detected" (no schema yet)
- [ ] `pnpm --filter @repo/db db:seed` — seed script not yet created (T03)
- [ ] Integration tests pass — tests are todo placeholders (T04)

## Diagnostics

- `docker compose ps` — check PG container health status
- `docker compose logs postgres` — inspect connection issues
- `docker compose exec postgres pg_isready -U cuttime -d cuttime` — verify DB accepts connections
- `pnpm --filter @repo/db test` — runs test suite (currently all todo)

## Deviations

- Added `tsx` as devDependency (not in original plan) — required for `db:seed` script to run TypeScript directly.

## Known Issues

None.

## Files Created/Modified

- `docker-compose.yml` — PostgreSQL 16 service with healthcheck and named volume
- `packages/db/package.json` — @repo/db workspace package definition
- `packages/db/tsconfig.json` — extends @repo/typescript-config/base.json
- `packages/db/drizzle.config.ts` — Drizzle Kit config for PostgreSQL
- `packages/db/vitest.config.ts` — Vitest config with integration test timeouts
- `packages/db/src/index.ts` — empty barrel export
- `packages/db/src/schema/index.ts` — empty schema barrel export
- `packages/db/src/__tests__/schema.test.ts` — test skeleton with todo placeholders
- `packages/db/src/__tests__/seed.test.ts` — test skeleton with todo placeholders
- `packages/db/src/__tests__/tenant-isolation.test.ts` — test skeleton with todo placeholders
- `apps/web/package.json` — added @repo/db as dependency
- `apps/web/.env.example` — added DATABASE_URL
- `.env.example` — created with DATABASE_URL
