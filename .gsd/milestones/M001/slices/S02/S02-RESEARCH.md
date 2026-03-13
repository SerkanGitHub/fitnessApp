# S02: Service Catalog & Staff Management API — Research

**Date:** 2026-03-12

## Summary

S02 builds the service-layer CRUD functions for services and staff, plus SvelteKit API routes to expose them. The data layer (schema, DB client, tenant scoping) is fully in place from S01 — the schema for `services`, `staff`, and `staffCapabilities` is defined and seeded. The main work is: (1) a thin service layer in `apps/web/src/lib/server/` with CRUD functions that use `tenantDb` + raw Drizzle for update/delete, (2) SvelteKit `+server.ts` API routes under `/api/services` and `/api/staff`, and (3) integration tests proving CRUD and tenant isolation.

The `tenantDb()` wrapper from S01 only has `query` (SELECT) and `insert` (INSERT) helpers — it has no `update` or `delete`. S02 must either extend `tenantDb` with these operations or use raw Drizzle `db.update()/db.delete()` with explicit `and(eq(table.tenantId, tenantId), eq(table.id, id))` guards. Extending `tenantDb` is the cleaner path since S03/S04/S05/S06 all need the same operations.

The project has no SvelteKit API routes yet — S02 establishes the pattern. There's no vitest in `apps/web` either, so API integration tests should live in `packages/db` (which already has vitest configured and a running PG connection) or a new test setup needs to be bootstrapped in web. Given the API functions are pure data operations (no HTTP), testing the service-layer functions directly against PG in `packages/db` tests or a new `apps/web` test setup are both viable. The cleaner approach is to keep the service layer functions portable (they take a `Database` and `tenantId` as inputs) and test them alongside the existing DB tests.

## Recommendation

1. **Extend `tenantDb()`** with `update(table, id, data)` and `delete(table, id)` helpers that enforce `tenant_id = tenantId AND id = ?`. This benefits all downstream slices.

2. **Service layer in `apps/web/src/lib/server/`** — create `services/index.ts` and `staff/index.ts` with pure functions that accept `db: Database` and `tenantId: string`. Each function wraps a Drizzle query. This keeps functions testable without SvelteKit context.

3. **API routes** under `apps/web/src/routes/api/services/` and `apps/web/src/routes/api/staff/` as SvelteKit `+server.ts` endpoints. Use JSON request/response. Extract `tenantId` from `event.locals.tenantId` (set by `handleTenant` middleware). Return proper HTTP status codes (400 for validation, 404 for not found, 200/201 for success).

4. **Validation** — use zod4 schemas for request body validation in API routes. This establishes the validation pattern for all subsequent slices.

5. **Tests** — integration tests in `packages/db/src/__tests__/` for the service layer functions, hitting real PostgreSQL. Test CRUD operations and tenant isolation for services, staff, and capabilities.

## Don't Hand-Roll

| Problem | Existing Solution | Why Use It |
|---------|------------------|------------|
| Request validation | zod4 (already in mobile, needs adding to web) | Type-safe schemas, matches project convention for superforms |
| Tenant scoping | `tenantDb()` from `@repo/db/tenant` | Already proven in S01 tests; extend rather than bypass |
| DB client | `getDb()` from `@repo/db/client` | Singleton with HMR safety; already wired |
| JSON response helpers | SvelteKit `json()` from `@sveltejs/kit` | Built-in, type-safe |
| Test infrastructure | `setup.ts` from S01 with `cleanDb()`/`closeDb()` | Reuse existing test DB lifecycle |

## Existing Code and Patterns

- `packages/db/src/tenant.ts` — `tenantDb(db, tenantId)` with `query()`, `insert()`, `whereEq()`. **Needs extending** with `update()` and `delete()` for CRUD operations. All downstream slices benefit.
- `packages/db/src/client.ts` — `getDb()`, `getSql()`, `createDb()`. HMR-safe singleton pattern. Service layer functions should accept `db: Database` parameter for testability rather than calling `getDb()` directly.
- `packages/db/src/schema/services.ts` — `services` table: id, tenantId, name, description, durationMinutes, price, currency, active, sortOrder, timestamps. All fields for service CRUD are present.
- `packages/db/src/schema/staff.ts` — `staff` table (id, tenantId, name, email, phone, active, sortOrder, timestamps) + `staffCapabilities` join table (staffId, serviceId with unique constraint on tenant+staff+service).
- `packages/db/src/schema/relations.ts` — Drizzle relations defined for relational queries (`staff.capabilities`, `service.staffCapabilities`, etc.). Can use `db.query.staff.findMany({ with: { capabilities: true } })` for eager loading.
- `apps/web/src/hooks.server.ts` — `handleTenant` middleware reads `x-tenant-id` header, sets `event.locals.tenantId`. All API routes can read from `event.locals`.
- `apps/web/src/app.d.ts` — `App.Locals.tenantId?: string` is typed.
- `packages/db/src/seed.ts` — Seed creates 3 services, 3 staff, 7 capabilities for "Salon Bella". Pattern for delete operations uses raw `db.delete(table).where(eq(table.tenantId, id))`.
- `packages/db/src/__tests__/setup.ts` — Shared test setup with `cleanDb()` (TRUNCATE CASCADE) and `closeDb()`. Reuse for new tests.

## Constraints

- **`tenantDb` has no update/delete** — must extend it or use raw Drizzle with manual tenant guards. Extending is preferred (benefits S03-S06).
- **zod not in web package.json** — needs `pnpm add -D zod@4` in `apps/web` for API validation schemas.
- **No vitest in apps/web** — API route-level testing (HTTP layer) needs either vitest setup in web or testing service functions directly in packages/db. Recommend testing service functions in `packages/db` since they're DB-only operations.
- **staffCapabilities has a unique index on (tenant_id, staff_id, service_id)** — duplicate capability assignments will throw a DB error. The service layer should handle this gracefully (upsert or check-before-insert).
- **The `tenantId` in hooks is optional (`string | undefined`)** — API routes must validate its presence and return 401/400 if missing.
- **No cascade delete on services/staff** — deleting a service that has capability assignments or appointments will fail with FK constraint. Need soft-delete (set `active: false`) or explicit cascade handling.
- **Price is stored as integer (cents)** — API should accept/return cents to avoid floating-point confusion. Document this in the API contract.
- **baseLocale discrepancy** — `AGENTS.md` says base locale is `de` but `project.inlang/settings.json` has `baseLocale: "en"`. The actual config is `en` with `de.json` and `en.json` both present. Follow actual config (`en` as base).
- **`services.active` and `staff.active` default to `true`** — list endpoints should filter by active status unless explicitly requested.

## Common Pitfalls

- **Forgetting tenant scoping on update/delete** — Every mutation must include `AND tenant_id = ?` to prevent cross-tenant data access. The `tenantDb` extension handles this structurally, but raw Drizzle calls must be audited.
- **FK constraint violations on delete** — Deleting a service with existing capabilities or appointments breaks. Use soft-delete (`active: false`) for services and staff. Hard-delete capabilities.
- **Missing returning() on mutations** — Drizzle update/delete don't return affected rows by default. Always chain `.returning()` to confirm the operation hit a row (important for 404 detection).
- **Capability assignment races** — The unique index on staffCapabilities prevents duplicates at the DB level, but the error message is ugly. Catch the unique constraint violation and return a friendly 409.
- **Not validating UUID format** — Invalid UUIDs in path params will cause Drizzle/PG errors. Validate with zod's `z.uuid()` before querying.

## Open Risks

- **Soft-delete vs hard-delete strategy** — Services and staff with existing appointments/capabilities can't be hard-deleted. Soft-delete is the safe choice but adds complexity to all queries (filter by `active`). This decision should be made explicitly in S02 and documented in DECISIONS.md.
- **Cascade behavior for capability removal** — When a service is deactivated, should its capability assignments be auto-removed? Probably not — keep them so reactivation restores the original state.
- **API route authentication** — D010 says no auth for M001. But `tenantId` from header is the only "auth". If header is missing, API returns 400. This is fine for dev but must be flagged.
- **`updatedAt` not auto-updating** — The schema has `updatedAt` with `defaultNow()` but no trigger/hook for auto-update on modifications. Drizzle doesn't auto-update timestamps; the service layer must explicitly set `updatedAt: new Date()` on every update operation.

## Skills Discovered

| Technology | Skill | Status |
|------------|-------|--------|
| SvelteKit | `spences10/svelte-skills-kit@sveltekit-structure` (268 installs) | available — covers SvelteKit project structure patterns |
| SvelteKit | `spences10/svelte-skills-kit@sveltekit-data-flow` (145 installs) | available — covers data loading/mutation patterns |
| Drizzle ORM | `bobmatnyc/claude-mpm-skills@drizzle-orm` (1.6K installs) | available — high install count, covers Drizzle ORM patterns |
| Frontend Design | `frontend-design` | installed — available in `<available_skills>` |

**Note:** The Drizzle ORM skill (1.6K installs) is the most relevant for this slice's CRUD implementation. The SvelteKit structure skill may help with route organization.

## Sources

- S01 task summaries (T01-T04) — established DB schema, client patterns, tenant scoping, and test infrastructure
- `packages/db/src/tenant.ts` — current tenantDb API surface (query/insert only)
- `packages/db/src/schema/` — all table definitions with column types, indexes, constraints
- `packages/db/src/seed.ts` — reference for Drizzle delete/insert patterns
- Drizzle ORM PG db type definitions — confirmed `db.update(table).set(data).where(condition).returning()` API
- `packages/ui/src/components/ui/form/` — form component patterns (formsnap-based, for S05 reference)
- `sveltekit-superforms/dist/adapters/zod4.js` — zod4 adapter confirmed available
