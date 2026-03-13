# S01: Database & Multi-Tenant Foundation — Research

**Date:** 2026-03-12

## Summary

This slice establishes the PostgreSQL database schema, Drizzle ORM integration, and multi-tenant query scoping for CUTTIME. It delivers the data foundation that every subsequent slice (S02–S06) depends on.

The codebase is a Turborepo monorepo with `apps/web` (SvelteKit + node adapter) and `apps/mobile` (SvelteKit + Capacitor). No database layer exists yet — no ORM, no schema, no migrations, no database package. The `packages/` directory has `ui`, `eslint-config`, and `typescript-config`. A new `packages/db` workspace package is the natural home for the Drizzle schema, client, and tenant-scoping utilities so both `apps/web` and potentially `apps/mobile` (or future services) can consume it.

Docker is available locally (v27.4.0). No `docker-compose.yml` exists yet, so we need one for the dev PostgreSQL instance. No `psql` CLI is installed, but Drizzle Kit handles migrations directly. Vitest is already set up in `apps/mobile` but not in `apps/web` — we'll need to add it for integration tests.

## Recommendation

**Use Drizzle ORM with `postgres` (postgres.js) driver.** Drizzle is the right choice for this project because:

1. **Complex scheduling queries** — Drizzle's SQL-like API maps cleanly to the interval intersection, window, and locking queries the scheduling engine needs (S04). Prisma's abstraction would fight these patterns.
2. **Lightweight** — zero dependencies, no binary engine, no query engine download. Fits the Docker deployment model.
3. **Type safety** — schema-as-code means TypeScript types are derived from the schema, no code generation step.
4. **Migration support** — `drizzle-kit generate` + `drizzle-kit migrate` for production; `drizzle-kit push` for rapid dev iteration.

**Multi-tenant scoping via query wrapper, not RLS.** Use a `tenantDb(tenantId)` function that returns a scoped Drizzle instance or wraps queries with mandatory `WHERE tenant_id = ?`. This is simpler than PostgreSQL RLS for the current scale, keeps the logic in TypeScript (testable), and matches D003 (tenant ID column strategy). SvelteKit's `hooks.server.ts` extracts the tenant context per request.

**Package structure:** Create `packages/db` with the schema, client, and tenant utilities. This keeps the data layer shareable and testable independently of SvelteKit.

## Don't Hand-Roll

| Problem | Existing Solution | Why Use It |
|---------|------------------|------------|
| ORM / query builder | `drizzle-orm` + `drizzle-orm/pg-core` | Type-safe, SQL-like, great for complex scheduling queries |
| Migrations | `drizzle-kit` | Schema-diff-based migrations, `generate` + `migrate` workflow |
| PostgreSQL driver | `postgres` (postgres.js) | Fastest PG driver for Node, no native bindings needed |
| Dev PostgreSQL | Docker + `docker-compose.yml` | Docker already available, consistent dev environment |
| UUID generation | `uuid().defaultRandom()` (Drizzle) | Maps to `gen_random_uuid()` — native PG, no app-side generation |
| Schema validation (forms) | `zod` v4 (already in mobile) | Project standard per AGENTS.md, `z.uuid()` syntax |
| Test runner | `vitest` | Already in mobile, consistent across monorepo |

## Existing Code and Patterns

- `apps/web/src/hooks.server.ts` — Paraglide middleware using SvelteKit `Handle`. Tenant extraction middleware will chain here via `sequence()`.
- `apps/web/src/hooks.ts` — Client-side `reroute` hook for paraglide. No changes needed.
- `apps/web/vite.config.ts` — Plugins: enhanced-images, tailwindcss, sveltekit, devtools-json, paraglide. No Drizzle-related config needed here.
- `apps/web/svelte.config.js` — Node adapter configured. Server routes will serve the API.
- `packages/ui/package.json` — Has `sveltekit-superforms`, `formsnap`, `bits-ui`, `zod` as peer deps via shadcn-svelte form components.
- `apps/mobile/package.json` — Already uses `zod@^4.3.6`, `vitest@^4.0.17`, `runed@^0.37.1`. Follow these version patterns.
- `apps/web/.env.example` — Only has Umami vars. Needs `DATABASE_URL` added.
- `packages/ui/src/globals.css` — Full theme system with oklch colors, dark mode, sidebar vars. Premium aesthetic already defined.

## Constraints

- **pnpm workspace** — new `packages/db` must be added to `pnpm-workspace.yaml` (already covers `packages/*` glob, so it's automatic).
- **Turborepo** — `turbo.json` needs a `db:generate`, `db:migrate`, `db:push` task or these live as package-level scripts only.
- **Node 25+** — running v25.8.1, which fully supports `postgres` driver and all Drizzle features.
- **No psql CLI** — all DB interaction must go through Drizzle Kit or the postgres.js driver. Seed scripts run through Node.
- **Docker available but no containers running** — need to create `docker-compose.yml` and start PostgreSQL before any DB work.
- **`baseLocale` mismatch** — `project.inlang/settings.json` has `"baseLocale": "en"` but AGENTS.md says it should be `"de"`. The actual `de.json` only has 2 placeholder keys. This doesn't block S01 but should be noted for S05+ when i18n matters.
- **Zod 4 syntax** — AGENTS.md mandates `z.uuid()` not `z.string().uuid()`. The `zod4` / `zod4Client` adapter for superforms.
- **No auth in M001** — D010 says no auth for M001. Tenant ID will be injected via header, config, or route parameter for dev.

## Common Pitfalls

- **Forgetting `withTimezone: true` on timestamps** — All timestamps storing absolute points in time (created_at, appointment_start) must use `{ withTimezone: true }`. Without it, timezone info is silently dropped. Studio hours (time-of-day) use `time` type without timezone since they're relative to the studio's local time.
- **UUID as string vs UUID type** — Drizzle's `uuid()` column maps to PG's native UUID type. Values are strings in JavaScript. Don't use `text()` for IDs.
- **Missing tenant_id index** — Every table with `tenant_id` needs a composite index `(tenant_id, ...)` as the leading column. Without this, tenant-scoped queries do full table scans as data grows.
- **Circular foreign key references** — The schema has cycles (staff → tenant, appointments → staff + service). Drizzle handles this with `(): AnyPgColumn => table.column` syntax for forward references.
- **`postgres.js` vs `pg` (node-postgres)** — These are different packages. `postgres` (postgres.js) is faster and doesn't need native bindings. Don't mix them. Drizzle import path is `drizzle-orm/postgres-js` for postgres.js.
- **Docker volume for PG data** — Use a named volume in docker-compose so dev data survives container restarts. Don't use a bind mount (permission issues on macOS).
- **Drizzle relations ≠ foreign keys** — `relations()` in Drizzle are for the relational query API only. They don't create FK constraints. FKs must be declared with `.references()` on the column. Need both.
- **Enum changes require migrations** — PG enums can't easily remove values. Plan enum values carefully (appointment status, day-of-week). Adding values is fine.

## Open Risks

- **`postgres.js` in SvelteKit server** — The postgres.js driver creates a connection pool. SvelteKit with node adapter runs as a long-lived server, which is fine. But during dev (Vite), module reloads can leak connections. Need a singleton pattern (`$lib/server/db.ts` with module-level instance or `globalThis` guard).
- **Drizzle Kit + monorepo** — `drizzle.config.ts` needs to resolve the schema from `packages/db`. Path resolution must work both from the package root (for `pnpm db:push`) and from the monorepo root. Keeping `drizzle.config.ts` inside `packages/db` is cleanest.
- **Test database isolation** — Integration tests need their own database or schema to avoid polluting dev data. Options: separate Docker PG service on a different port, or `CREATE SCHEMA` per test run. Recommend a `.env.test` with a separate `DATABASE_URL`.
- **Seed data strategy** — S01 needs at least one tenant with basic data to prove the schema works. A TypeScript seed script in `packages/db/src/seed.ts` is the cleanest approach, runnable via `pnpm db:seed`.

## Schema Design Notes

### Tables for S01

| Table | Key Columns | Notes |
|-------|-------------|-------|
| `tenants` | `id (uuid pk)`, `name`, `slug`, `created_at`, `updated_at` | Root entity. Every other table has `tenant_id` FK. |
| `services` | `id`, `tenant_id`, `name`, `description`, `duration_minutes`, `price`, `currency`, `active`, `sort_order` | Duration drives scheduling. Price in cents (integer). |
| `staff` | `id`, `tenant_id`, `name`, `email`, `phone`, `active`, `sort_order` | Stylists. Capabilities via join table. |
| `staff_capabilities` | `id`, `tenant_id`, `staff_id`, `service_id` | Which staff can perform which services. |
| `appointments` | `id`, `tenant_id`, `staff_id`, `service_id`, `customer_name`, `customer_phone`, `start_time`, `end_time`, `status`, `buffer_minutes`, `is_walk_in`, `notes` | Core booking entity. Status enum: `scheduled`, `confirmed`, `in_progress`, `completed`, `cancelled`, `no_show`. |
| `studio_hours` | `id`, `tenant_id`, `day_of_week (0-6)`, `open_time`, `close_time`, `is_closed` | Weekly hours template. `time` type for open/close. |
| `holidays` | `id`, `tenant_id`, `date`, `name`, `is_closed` | Override specific dates. |
| `staff_shifts` | `id`, `tenant_id`, `staff_id`, `day_of_week`, `start_time`, `end_time` | Per-stylist weekly schedule within studio hours. |

### Key Indexes

- `(tenant_id)` on every table — leading column for all tenant-scoped queries
- `(tenant_id, staff_id, start_time, end_time)` on `appointments` — scheduling engine hot path
- `(tenant_id, date)` on `holidays` — holiday lookup
- `(tenant_id, staff_id, day_of_week)` on `staff_shifts` — shift lookup
- `(tenant_id, day_of_week)` on `studio_hours` — hours lookup
- `(tenant_id, staff_id, service_id)` unique on `staff_capabilities` — prevent duplicates

### Multi-Tenant Query Wrapper

```typescript
// Concept: tenant-scoped DB wrapper
function tenantDb(tenantId: string) {
  return {
    query: <T>(fn: (db: DrizzleDb) => Promise<T>) => {
      // All queries in fn must include tenant_id filter
      // Enforced by wrapper that adds .where(eq(table.tenantId, tenantId))
    }
  };
}
```

The actual implementation will likely be a utility that creates scoped query functions per table, rather than a Proxy-based approach (which is fragile). Each data access function explicitly takes `tenantId` as the first parameter and includes it in every query. This is the "boring but correct" approach.

## Skills Discovered

| Technology | Skill | Status |
|------------|-------|--------|
| Drizzle ORM | `bobmatnyc/claude-mpm-skills@drizzle-orm` | available (1.6K installs) — install: `npx skills add bobmatnyc/claude-mpm-skills@drizzle-orm` |
| PostgreSQL | `wshobson/agents@postgresql-table-design` | available (6.6K installs) — install: `npx skills add wshobson/agents@postgresql-table-design` |
| PostgreSQL | `github/awesome-copilot@postgresql-optimization` | available (7.3K installs) — install: `npx skills add github/awesome-copilot@postgresql-optimization` |
| SvelteKit | (none directly relevant) | already covered by AGENTS.md reference docs |

## Sources

- Drizzle ORM schema patterns: `pgTable`, `uuid().defaultRandom()`, `pgEnum`, `timestamp({ withTimezone: true })`, `time`, `relations()` (source: [Drizzle ORM Docs](https://orm.drizzle.team))
- Drizzle Kit config: `defineConfig({ dialect: 'postgresql', schema, dbCredentials: { url } })` (source: [Drizzle Kit Docs](https://orm.drizzle.team/kit-docs))
- Drizzle multi-tenant patterns: tenant ID in AsyncLocalStorage, middleware extraction, scoped query wrapper (source: [Drizzle + Nile Tutorial](https://orm.drizzle.team/docs/tutorials/drizzle-with-db/drizzle-with-nile))
- PostgreSQL connection via postgres.js: `drizzle-orm/postgres-js` driver, connection pool singleton pattern (source: [Drizzle Connect Docs](https://orm.drizzle.team/docs/connect-overview))
- UUID generation: `gen_random_uuid()` native to PG 13+ via `uuid().defaultRandom()` (source: [Drizzle Column Types](https://orm.drizzle.team/docs/column-types/pg))
- Existing project structure: Turborepo monorepo, pnpm workspace, SvelteKit node adapter, 56 shadcn-svelte UI components, Tailwind v4, paraglide i18n (source: codebase exploration)
