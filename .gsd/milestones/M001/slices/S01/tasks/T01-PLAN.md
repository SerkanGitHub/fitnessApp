---
estimated_steps: 5
estimated_files: 8
---

# T01: Bootstrap packages/db, Docker PostgreSQL, and test infrastructure

**Slice:** S01 — Database & Multi-Tenant Foundation
**Milestone:** M001

## Description

Create the `packages/db` workspace package with all necessary dependencies (drizzle-orm, postgres, drizzle-kit, vitest), a Docker Compose file for local PostgreSQL, and the test infrastructure skeleton. This is the foundation task — every other T02–T04 depends on having a package, a database, and a test runner available.

## Steps

1. Create `docker-compose.yml` at repo root with PostgreSQL 16 service: port 5432, named volume `cuttime-pgdata`, `POSTGRES_DB=cuttime`, `POSTGRES_USER=cuttime`, `POSTGRES_PASSWORD=cuttime`. Add `.dockerignore` if needed.
2. Create `packages/db/package.json` with name `@repo/db`, type `module`, dependencies: `drizzle-orm`, `postgres` (postgres.js driver). Dev dependencies: `drizzle-kit`, `vitest`, `typescript`, `@repo/typescript-config`. Scripts: `db:push`, `db:generate`, `db:migrate`, `db:seed`, `db:studio`, `test`, `build`. Match version patterns from `apps/mobile/package.json` for vitest.
3. Create `packages/db/tsconfig.json` extending `@repo/typescript-config`. Create `packages/db/drizzle.config.ts` with PostgreSQL dialect, schema path `./src/schema/index.ts`, `DATABASE_URL` from env. Create `packages/db/vitest.config.ts` with reasonable defaults.
4. Create skeleton source files: `packages/db/src/index.ts` (empty barrel export), `packages/db/src/schema/index.ts` (empty barrel), and empty test files `packages/db/src/__tests__/schema.test.ts`, `packages/db/src/__tests__/seed.test.ts`, `packages/db/src/__tests__/tenant-isolation.test.ts` with `describe` blocks and `test.todo()` placeholders.
5. Add `@repo/db` as a dependency in `apps/web/package.json`. Add `DATABASE_URL=postgres://cuttime:cuttime@localhost:5432/cuttime` to `apps/web/.env.example` and root `.env.example` (create if absent). Run `pnpm install`. Verify Docker PG starts with `docker compose up -d`.

## Must-Haves

- [ ] `packages/db/package.json` exists with correct dependencies and scripts
- [ ] `docker-compose.yml` creates PostgreSQL 16 with named volume
- [ ] `drizzle.config.ts` correctly configured for PostgreSQL + schema path
- [ ] Vitest config and empty test files exist
- [ ] `pnpm install` succeeds with the new workspace package
- [ ] Docker PostgreSQL is accessible on port 5432
- [ ] `apps/web/package.json` has `@repo/db` as dependency
- [ ] `DATABASE_URL` documented in `.env.example`

## Verification

- `pnpm install` completes without errors
- `docker compose up -d` starts PostgreSQL container
- `docker compose exec postgres pg_isready` returns success
- `pnpm --filter @repo/db test` runs (tests are todo/skipped, but runner works)

## Observability Impact

- Signals added/changed: Docker Compose health check on PostgreSQL (pg_isready)
- How a future agent inspects this: `docker compose ps` to check PG status; `docker compose logs postgres` for connection issues
- Failure state exposed: Docker container status and pg_isready output

## Inputs

- `pnpm-workspace.yaml` — already has `packages/*` glob, so `packages/db` is auto-discovered
- `apps/mobile/package.json` — version references for vitest, zod
- `apps/web/package.json` — base to add `@repo/db` dependency
- `apps/web/src/hooks.server.ts` — existing middleware (not modified in this task)

## Expected Output

- `docker-compose.yml` — PostgreSQL 16 dev service
- `packages/db/package.json` — workspace package definition
- `packages/db/tsconfig.json` — TypeScript config
- `packages/db/drizzle.config.ts` — Drizzle Kit config
- `packages/db/vitest.config.ts` — test runner config
- `packages/db/src/index.ts` — barrel export (empty)
- `packages/db/src/schema/index.ts` — schema barrel (empty)
- `packages/db/src/__tests__/*.test.ts` — test file skeletons
- `apps/web/package.json` — updated with `@repo/db` dep
- `.env.example` / `apps/web/.env.example` — `DATABASE_URL` documented
