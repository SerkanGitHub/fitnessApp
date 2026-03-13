---
id: T03
parent: S01
milestone: M001
provides:
  - Drizzle DB client with globalThis singleton pattern (safe for Vite HMR)
  - tenantDb() scoped query helpers enforcing tenant_id on select/insert
  - Seed script creating realistic test data (1 tenant, 3 services, 3 staff, 7 capabilities, 7 hours, 2 appointments)
  - SvelteKit handleTenant middleware extracting x-tenant-id header
  - App.Locals typed with tenantId
key_files:
  - packages/db/src/client.ts
  - packages/db/src/tenant.ts
  - packages/db/src/seed.ts
  - apps/web/src/hooks.server.ts
  - apps/web/src/app.d.ts
key_decisions:
  - sequence() imported from @sveltejs/kit/hooks (not @sveltejs/kit) for SvelteKit 2.x
  - Seed script uses delete-then-reinsert idempotency (clean re-seed on repeat runs)
  - tenantDb() throws on empty tenantId to prevent accidental unscoped queries
patterns_established:
  - createDb(url) factory + getDb()/getSql() singletons via globalThis guard for connection reuse
  - tenantDb(db, tenantId) returning query/insert/whereEq helpers — explicit tenant scoping with no magic
  - Seed script as standalone tsx-runnable module with structured JSON summary output
  - SvelteKit middleware chaining via sequence(handleTenant, handleParaglide)
observability_surfaces:
  - Seed script logs structured JSON { tenantId, tenantSlug, services, staff, capabilities, studioHours, appointments }
  - Missing DATABASE_URL throws typed error with expected format hint
  - Empty tenantId throws from tenantDb() preventing silent unscoped access
duration: 1 session
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T03: Implement tenant-scoped DB client, seed script, and tenant middleware

**Created DB client with HMR-safe singleton, tenant-scoped query helpers, idempotent seed script populating realistic salon data, and SvelteKit middleware for tenant extraction.**

## What Happened

Implemented all 5 steps from the task plan:

1. **client.ts** — `createDb(url)` factory returning both Drizzle client and raw postgres.js SQL client. `getDb()` and `getSql()` singletons use `globalThis.__db` / `globalThis.__sql` guard to prevent connection pool leaks during Vite HMR reloads.

2. **tenant.ts** — `tenantDb(db, tenantId)` returns a scoped object with `query(table, ...conditions)` (auto-adds WHERE tenant_id=?), `insert(table, data)` (auto-injects tenantId), and `whereEq(table)` (for manual composition). Validates tenantId is non-empty on construction.

3. **seed.ts** — Creates "Salon Bella" tenant with 3 services (Herrenschnitt 30min/25EUR, Damenschnitt 45min/45EUR, Färben 120min/89EUR), 3 staff (Anna, Max, Lisa) with differentiated capabilities (not all staff do all services), 7 days of studio hours (Mon-Fri 9-18, Sat 9-14, Sun closed), and 2 sample appointments on next Monday. Idempotent via delete-then-reinsert pattern. Logs structured JSON summary.

4. **hooks.server.ts** — Added `handleTenant` middleware that reads `x-tenant-id` header. Chained with existing `handleParaglide` via `sequence()` from `@sveltejs/kit/hooks`.

5. **app.d.ts** — Created with `App.Locals.tenantId?: string` type declaration.

6. **Barrel exports** — Updated `packages/db/src/index.ts` to export client and tenant modules. Added `./client` and `./tenant` sub-path exports to package.json.

## Verification

- `pnpm --filter @repo/db db:seed` — completed successfully, logged JSON summary with tenantId, 3 services, 3 staff, 7 capabilities, 7 studioHours, 2 appointments
- Ran seed twice — second run succeeded without errors (idempotent)
- `docker compose exec postgres psql -U cuttime -d cuttime -c 'SELECT count(*) FROM services'` — returned 3
- `docker compose exec postgres psql -U cuttime -d cuttime -c 'SELECT count(*) FROM staff'` — returned 3
- `docker compose exec postgres psql -U cuttime -d cuttime -c 'SELECT count(*) FROM staff_capabilities'` — returned 7
- `pnpm --filter web check` — 0 errors, 0 warnings (types clean)

### Slice-level verification status (intermediate task — partial expected)

- `pnpm --filter @repo/db test` — 9 tests todo (skipped), 0 failures. Tests are skeleton stubs from T01, will be implemented in T04.
- `pnpm --filter @repo/db db:push` — no changes detected (schema already pushed from T02)
- `pnpm --filter @repo/db db:seed` — completes successfully with structured JSON output

## Diagnostics

- Run `DATABASE_URL=postgresql://cuttime:cuttime@localhost:5432/cuttime pnpm --filter @repo/db db:seed` to verify/reset DB state
- `getDb()` throws descriptive error if DATABASE_URL is missing
- `tenantDb()` throws if tenantId is empty — prevents silent unscoped queries
- `getSql()` returns raw postgres.js client for advisory locks, raw SQL needs
- Check tenant middleware: any SvelteKit handler can read `event.locals.tenantId`

## Deviations

- `sequence` import corrected from `@sveltejs/kit` to `@sveltejs/kit/hooks` (SvelteKit 2.x API)
- Added `packages/db/.env` for local dev convenience (gitignored)
- Added `./client` and `./tenant` sub-path exports to package.json for granular imports

## Known Issues

None.

## Files Created/Modified

- `packages/db/src/client.ts` — DB client factory + HMR-safe singletons
- `packages/db/src/tenant.ts` — Tenant-scoped query helpers (query, insert, whereEq)
- `packages/db/src/seed.ts` — Idempotent seed script with structured JSON output
- `packages/db/src/index.ts` — Updated barrel exports
- `packages/db/package.json` — Added client/tenant sub-path exports
- `packages/db/.env` — Local dev DATABASE_URL (gitignored)
- `apps/web/src/hooks.server.ts` — Added handleTenant middleware, chained via sequence()
- `apps/web/src/app.d.ts` — Created with App.Locals.tenantId type
