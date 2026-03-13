---
id: T02
parent: S01
milestone: M001
provides:
  - Complete Drizzle ORM schema for all 8 tables with FK constraints, composite indexes, and relational query API
  - appointment_status PostgreSQL enum with 6 values
  - All structures created in PostgreSQL via db:push
key_files:
  - packages/db/src/schema/tenants.ts
  - packages/db/src/schema/services.ts
  - packages/db/src/schema/staff.ts
  - packages/db/src/schema/appointments.ts
  - packages/db/src/schema/hours.ts
  - packages/db/src/schema/relations.ts
  - packages/db/src/schema/index.ts
  - packages/db/src/index.ts
key_decisions:
  - All Drizzle relation definitions centralized in relations.ts to avoid circular imports between table definition files
patterns_established:
  - Table definitions in individual files (tenants.ts, services.ts, etc.) with only FK reference imports; all relations() in a single relations.ts file
  - Import paths use bare specifiers (no .js extension) for drizzle-kit CJS compatibility
  - Composite indexes always lead with tenant_id column
observability_surfaces:
  - "db:push output shows exact schema diff and any migration errors"
  - "psql \\dt, \\di commands verify runtime DB state"
  - "information_schema queries for column types and FK constraints"
duration: 12min
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T02: Define complete Drizzle schema with all tables, indexes, and relations

**Defined all 8 Drizzle tables, appointment_status enum, 12 FK constraints, composite indexes, and relational query definitions; pushed to PostgreSQL and verified all structures.**

## What Happened

Created 5 table definition files + 1 relations file + 2 barrel exports:

- **tenants.ts** — root entity with uuid PK, name, slug (unique), timestamps
- **services.ts** — tenant-scoped with duration_minutes (integer), price (integer cents), currency (default EUR), active flag, sort_order
- **staff.ts** — staff table + staff_capabilities join table with unique constraint on (tenant_id, staff_id, service_id)
- **appointments.ts** — appointment_status pgEnum (scheduled, confirmed, in_progress, completed, cancelled, no_show); appointments table with timestamptz for start/end, status enum, buffer_minutes, is_walk_in
- **hours.ts** — studio_hours, holidays, staff_shifts tables using `time` (no timezone) for daily schedule times and `date` for holidays
- **relations.ts** — all Drizzle relation definitions centralized here to avoid circular imports between table files

All columns use correct PG types: `uuid` with `gen_random_uuid()` for PKs, `timestamptz` for absolute times, `time without time zone` for daily schedules, `integer` for price/duration, `boolean` with defaults.

12 FK constraints created across 7 tables (all pointing to tenants.id, plus staff→staff, services→services for join tables and appointments).

Composite indexes with tenant_id as leading column on every table. Unique index on staff_capabilities(tenant_id, staff_id, service_id).

## Verification

- `pnpm --filter @repo/db db:push` — ✅ completed successfully, "Changes applied"
- `\dt` — ✅ 8 tables: appointments, holidays, services, staff, staff_capabilities, staff_shifts, studio_hours, tenants
- `SELECT enum_range(NULL::appointment_status)` — ✅ {scheduled,confirmed,in_progress,completed,cancelled,no_show}
- `\di` — ✅ 18 indexes including all composite indexes and unique constraints
- FK constraints verified via `information_schema.table_constraints` — ✅ 12 foreign keys
- Column types verified: `timestamptz` for created_at/updated_at/start_time/end_time, `time without time zone` for open_time/close_time/start_time/end_time in hours tables, `integer` for price/duration/buffer_minutes
- `pnpm --filter @repo/db test` — ✅ runs (9 todo tests from T01, no failures)

### Slice-level verification status (intermediate task):
- `pnpm --filter @repo/db db:push` — ✅ passes
- `pnpm --filter @repo/db test` — ⏳ tests are todo placeholders (will be implemented in later tasks)
- `pnpm --filter @repo/db db:seed` — ⏳ seed script not yet implemented (later task)

## Diagnostics

- Run `docker compose exec postgres psql -U cuttime -d cuttime -c '\dt'` to verify tables
- Run `docker compose exec postgres psql -U cuttime -d cuttime -c '\di'` to verify indexes
- Query `information_schema.columns` for column types; `information_schema.table_constraints` for FKs
- Run `drizzle-kit studio` for visual DB inspection
- Schema files in `packages/db/src/schema/` are the source of truth

## Deviations

- Added `relations.ts` as a separate file (not in plan) to centralize all Drizzle relation definitions and avoid circular imports between table definition files. The plan had relations co-located in each table file, but this causes circular dependency chains (tenants→services→tenants for relations).
- Removed `.js` extensions from import paths — drizzle-kit uses CJS require internally and cannot resolve `.js` to `.ts` files.

## Known Issues

None.

## Files Created/Modified

- `packages/db/src/schema/tenants.ts` — tenants table definition (uuid PK, name, slug unique, timestamps)
- `packages/db/src/schema/services.ts` — services table with tenant FK, duration, price, currency, active, sort_order
- `packages/db/src/schema/staff.ts` — staff table + staff_capabilities join table with unique constraint
- `packages/db/src/schema/appointments.ts` — appointment_status enum + appointments table with all booking fields
- `packages/db/src/schema/hours.ts` — studio_hours, holidays, staff_shifts tables with time/date types
- `packages/db/src/schema/relations.ts` — all Drizzle relation definitions for relational query API
- `packages/db/src/schema/index.ts` — barrel re-exporting all tables, enums, and relations
- `packages/db/src/index.ts` — package barrel export
