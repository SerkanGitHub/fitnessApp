---
estimated_steps: 5
estimated_files: 6
---

# T03: Implement tenant-scoped DB client, seed script, and tenant middleware

**Slice:** S01 — Database & Multi-Tenant Foundation
**Milestone:** M001

## Description

Create the Drizzle database client with a singleton pattern (safe for Vite HMR), the tenant-scoped query utilities that enforce `WHERE tenant_id = ?` on every operation, a seed script that populates realistic test data, and the SvelteKit middleware that extracts tenant context from requests. This task directly delivers R034 (multi-tenant architecture) and R036 (tenant-scoped data isolation) at the application layer.

## Steps

1. Create `packages/db/src/client.ts` — export a `createDb(url: string)` function using `postgres` driver + `drizzle()`. Implement singleton pattern using `globalThis.__db` guard so Vite HMR doesn't leak connections. Export a `getDb()` convenience that reads `DATABASE_URL` from env. Export the `postgres` SQL client for raw queries (needed for locking in S04).
2. Create `packages/db/src/tenant.ts` — implement tenant-scoped query helpers. Export `tenantDb(db, tenantId)` that returns an object with typed helper functions: `query(table)` returning a chainable select pre-filtered by tenant_id, `insert(table, data)` that auto-injects tenant_id, and `eq` helper that adds tenant_id condition. Each function enforces that tenant_id is always present. This is the "boring but correct" approach — explicit tenant_id in every operation, no Proxy magic.
3. Create `packages/db/src/seed.ts` — script that: connects to DB, creates a test tenant ("Salon Bella", slug "salon-bella"), inserts 3+ services (Herrenschnitt 30min €25, Damenschnitt 45min €45, Färben 120min €89), inserts 3+ staff members, assigns capabilities (not all staff do all services), inserts 7 days of studio hours (Mon-Fri 9-18, Sat 9-14, Sun closed), inserts 2 sample appointments. Logs structured JSON summary `{ tenantId, services, staff, capabilities, studioHours, appointments }`. Make it idempotent (check if tenant exists, skip or clean and re-seed).
4. Extend `apps/web/src/hooks.server.ts` — import `sequence` from `@sveltejs/kit`. Create `handleTenant` middleware that reads `x-tenant-id` header (for dev, per D010 — no auth in M001) and sets `event.locals.tenantId`. Chain with existing `handleParaglide` via `sequence(handleTenant, handleParaglide)`. Update `apps/web/src/app.d.ts` to add `tenantId?: string` to `App.Locals`.
5. Update `packages/db/src/index.ts` barrel to export `client`, `tenant`, and `seed` modules. Run `pnpm --filter @repo/db db:seed` to verify seed script works against real PostgreSQL.

## Must-Haves

- [ ] DB client with singleton pattern (no connection leaks on HMR)
- [ ] `tenantDb()` enforces tenant_id on select, insert operations
- [ ] Seed script creates tenant + 3 services + 3 staff + capabilities + hours + appointments
- [ ] Seed script logs structured JSON summary
- [ ] Seed script is idempotent (safe to run repeatedly)
- [ ] SvelteKit `handleTenant` middleware extracts `x-tenant-id` header
- [ ] `App.Locals` typed with `tenantId`
- [ ] `hooks.server.ts` chains middleware via `sequence()`

## Verification

- `pnpm --filter @repo/db db:seed` completes successfully and logs JSON summary
- Run seed twice — second run doesn't error (idempotent)
- Verify data in PG: `docker compose exec postgres psql -U cuttime -d cuttime -c 'SELECT count(*) FROM services'` returns 3+
- `apps/web` TypeScript check: `pnpm --filter web check` doesn't fail on new types (may have existing unrelated issues)

## Observability Impact

- Signals added/changed: Seed script outputs structured JSON `{ tenantId, services: N, staff: N, ... }`; connection errors are typed with host/port context
- How a future agent inspects this: Run `db:seed` to verify DB state; read `client.ts` singleton for connection pool behavior; check `locals.tenantId` in SvelteKit request handlers
- Failure state exposed: Connection pool errors include redacted URL (host:port/db only); seed failures show which insert step failed; missing tenant header results in undefined `locals.tenantId`

## Inputs

- `packages/db/src/schema/` — all table definitions (from T02)
- `packages/db/src/index.ts` — barrel export (from T01/T02)
- `apps/web/src/hooks.server.ts` — existing paraglide middleware (from codebase)
- Docker PostgreSQL running with schema pushed (from T01/T02)

## Expected Output

- `packages/db/src/client.ts` — DB client with singleton + connection factory
- `packages/db/src/tenant.ts` — tenant-scoped query utilities
- `packages/db/src/seed.ts` — seed script with structured logging
- `packages/db/src/index.ts` — updated barrel exports
- `apps/web/src/hooks.server.ts` — extended with tenant middleware
- `apps/web/src/app.d.ts` — `App.Locals` with `tenantId`
- PostgreSQL populated with seed data (1 tenant, 3+ services, 3+ staff, capabilities, hours, appointments)
