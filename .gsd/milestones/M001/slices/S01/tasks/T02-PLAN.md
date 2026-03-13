---
estimated_steps: 5
estimated_files: 7
---

# T02: Define complete Drizzle schema with all tables, indexes, and relations

**Slice:** S01 — Database & Multi-Tenant Foundation
**Milestone:** M001

## Description

Define the full Drizzle ORM schema for all 8 tables (tenants, services, staff, staff_capabilities, appointments, studio_hours, holidays, staff_shifts), the `appointment_status` PostgreSQL enum, all foreign keys, composite indexes with `tenant_id` as leading column, and Drizzle relation definitions. Push the schema to PostgreSQL and verify all structures are created correctly.

This task directly delivers on R003 (multi-service catalog data model), R028 (service duration and pricing columns), and R034 (tenant_id on every table).

## Steps

1. Create `packages/db/src/schema/tenants.ts` — define `tenants` table with `id` (uuid PK, defaultRandom), `name` (text, notNull), `slug` (text, notNull, unique), `created_at` (timestamp with timezone, defaultNow), `updated_at` (timestamp with timezone, defaultNow). Export table and relations.
2. Create `packages/db/src/schema/services.ts` — define `services` table with `id`, `tenant_id` (FK → tenants), `name`, `description`, `duration_minutes` (integer), `price` (integer, cents), `currency` (text, default 'EUR'), `active` (boolean, default true), `sort_order` (integer, default 0), timestamps. Add composite index `(tenant_id)`. Define relations to tenant and staff_capabilities.
3. Create `packages/db/src/schema/staff.ts` — define `staff` table with `id`, `tenant_id`, `name`, `email`, `phone`, `active`, `sort_order`, timestamps. Define `staff_capabilities` join table with `id`, `tenant_id`, `staff_id` (FK → staff), `service_id` (FK → services), unique constraint on `(tenant_id, staff_id, service_id)`. Add indexes. Define relations for both tables.
4. Create `packages/db/src/schema/appointments.ts` — define `appointment_status` pgEnum. Define `appointments` table with `id`, `tenant_id`, `staff_id`, `service_id`, `customer_name`, `customer_phone`, `start_time` (timestamp with timezone), `end_time` (timestamp with timezone), `status` (enum), `buffer_minutes` (integer, default 0), `is_walk_in` (boolean, default false), `notes` (text), timestamps. Add composite index `(tenant_id, staff_id, start_time, end_time)`. Define relations.
5. Create `packages/db/src/schema/hours.ts` — define `studio_hours` table with `id`, `tenant_id`, `day_of_week` (integer 0-6), `open_time` (time), `close_time` (time), `is_closed` (boolean, default false). Add index `(tenant_id, day_of_week)`. Define `holidays` table with `id`, `tenant_id`, `date` (date), `name`, `is_closed` (boolean, default true). Add index `(tenant_id, date)`. Define `staff_shifts` table with `id`, `tenant_id`, `staff_id`, `day_of_week`, `start_time` (time), `end_time` (time). Add index `(tenant_id, staff_id, day_of_week)`. Define relations for all three. Update `packages/db/src/schema/index.ts` to re-export all tables, relations, and enums. Update `packages/db/src/index.ts` to export schema. Run `pnpm --filter @repo/db db:push` to push schema to PostgreSQL.

## Must-Haves

- [ ] All 8 tables defined with correct column types
- [ ] `appointment_status` pgEnum with 6 values
- [ ] `tenant_id` FK on every table except `tenants`
- [ ] `uuid().defaultRandom()` for all primary keys
- [ ] `timestamp({ withTimezone: true })` for absolute timestamps
- [ ] `time` type (no timezone) for studio hours and shift times
- [ ] `integer` for price (cents) and duration (minutes)
- [ ] Composite indexes with `tenant_id` as leading column
- [ ] Unique constraint on `staff_capabilities(tenant_id, staff_id, service_id)`
- [ ] Drizzle `relations()` defined for relational query API
- [ ] `db:push` succeeds — all structures created in PostgreSQL

## Verification

- `pnpm --filter @repo/db db:push` completes successfully
- Connect to PG and verify tables exist: `docker compose exec postgres psql -U cuttime -d cuttime -c '\dt'`
- Verify enum: `docker compose exec postgres psql -U cuttime -d cuttime -c "SELECT enum_range(NULL::appointment_status)"`
- Verify indexes: `docker compose exec postgres psql -U cuttime -d cuttime -c '\di'`

## Observability Impact

- Signals added/changed: Schema definition is the source of truth for all DB structure — schema files are self-documenting
- How a future agent inspects this: Read `packages/db/src/schema/` files; run `drizzle-kit studio` for visual inspection; query `information_schema` for runtime state
- Failure state exposed: `db:push` output shows exact schema diff and any migration errors

## Inputs

- `packages/db/drizzle.config.ts` — Drizzle Kit config (from T01)
- `packages/db/src/schema/index.ts` — empty barrel to populate (from T01)
- S01-RESEARCH.md schema design notes — table specifications
- Docker PostgreSQL running (from T01)

## Expected Output

- `packages/db/src/schema/tenants.ts` — tenants table + relations
- `packages/db/src/schema/services.ts` — services table + relations + index
- `packages/db/src/schema/staff.ts` — staff + staff_capabilities tables + relations + indexes
- `packages/db/src/schema/appointments.ts` — appointments table + enum + relations + index
- `packages/db/src/schema/hours.ts` — studio_hours + holidays + staff_shifts tables + relations + indexes
- `packages/db/src/schema/index.ts` — barrel re-exporting all schema artifacts
- `packages/db/src/index.ts` — updated barrel export
- PostgreSQL database with all tables, indexes, enums, and foreign keys created
