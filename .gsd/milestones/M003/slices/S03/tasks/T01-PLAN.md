---
estimated_steps: 7
estimated_files: 7
---

# T01: Schema extension, migration, reputation service, and contract tests

**Slice:** S03 — No-Show Reputation & Deposit Escalation
**Milestone:** M003

## Description

Add the reputation-tracking columns to the database schema (customers: `noShowCount`, `lastNoShowAt`, `depositRequiredOverride`; tenants: `noShowThreshold`), write the hand-written migration SQL (D101 pattern), create the reputation service layer with 4 pure functions, add validation schemas, and write contract tests. This is the foundation that all other S03 tasks consume.

## Steps

1. **Extend `customers` schema** — Add `noShowCount` (integer, notNull, default 0), `lastNoShowAt` (timestamp with timezone, nullable), `depositRequiredOverride` (boolean, notNull, default false) to `packages/db/src/schema/customers.ts`.

2. **Extend `tenants` schema** — Add `noShowThreshold` (integer, notNull, default 3) to `packages/db/src/schema/tenants.ts`.

3. **Write migration SQL** — Create `packages/db/drizzle/0002_reputation_columns.sql` with `ALTER TABLE` statements following the `0001_deposit_tables.sql` pattern. Update `packages/db/drizzle/meta/_journal.json` with new entry. Four ALTER TABLE statements: 3 for customers columns, 1 for tenants column.

4. **Create reputation service** — Create `apps/web/src/lib/server/customers/reputation.ts` with:
   - `recordNoShow(db, tenantId, customerId)` — Uses raw SQL `SET no_show_count = no_show_count + 1` for atomic increment, sets `lastNoShowAt`, checks threshold and auto-sets `depositRequiredOverride` if crossed. Returns the updated customer row + whether threshold was just crossed.
   - `getReputationStatus(db, tenantId, customerId)` — Returns `{ noShowCount, lastNoShowAt, depositRequiredOverride, noShowThreshold, thresholdReached }`.
   - `isDepositRequired(db, tenantId, customerId)` — Returns boolean combining tenant `depositRequired` + customer `depositRequiredOverride`. Handles null/missing customer (falls through to tenant default).
   - `resetReputation(db, tenantId, customerId)` — Resets `noShowCount` to 0 and `lastNoShowAt` to null. Does NOT clear `depositRequiredOverride` (independently controllable per research pitfalls).
   All functions use `[reputation]` prefixed console logs.

5. **Add validation schemas** — Add `updateAppointmentStatusSchema` (status string enum restricted to valid values) and `resetReputationSchema` (clearOverride boolean optional) to `apps/web/src/lib/validation/schemas.ts`.

6. **Write contract tests** — Create `packages/db/src/__tests__/reputation.test.ts` testing:
   - `recordNoShow` increments counter atomically
   - `recordNoShow` auto-triggers `depositRequiredOverride` at threshold (3)
   - `getReputationStatus` returns correct data
   - `isDepositRequired` returns true when tenant requires deposits (regardless of customer)
   - `isDepositRequired` returns true when customer has override (regardless of tenant)
   - `isDepositRequired` returns false when neither tenant nor customer require
   - `isDepositRequired` handles missing customerId (returns tenant default)
   - `resetReputation` resets count but preserves override
   - Status transition: `no_show` only valid from scheduled/confirmed/in_progress (tested via direct schema validation, not API)

7. **Update test setup** — Verify `packages/db/src/__tests__/setup.ts` already includes `customers` in TRUNCATE list (it does per research).

## Must-Haves

- [ ] Three new columns on customers table with correct types and defaults
- [ ] `noShowThreshold` column on tenants table with default 3
- [ ] Hand-written migration SQL with `ALTER TABLE` statements and journal entry
- [ ] `recordNoShow` uses SQL-level `SET no_show_count = no_show_count + 1` (not read-then-write)
- [ ] `isDepositRequired` handles null/undefined customerId by falling back to tenant default
- [ ] `depositRequiredOverride` and `noShowCount` are independently resetable
- [ ] Contract tests pass against live PostgreSQL

## Verification

- `pnpm test --filter @repo/db` — all 203 existing tests pass + ~10 new reputation tests pass
- `pnpm turbo build --filter @repo/db` — DB package builds without errors
- Migration SQL is syntactically valid (inspectable)

## Observability Impact

- Signals added: `[reputation]` prefixed logs in all 4 service functions
- How a future agent inspects this: `SELECT no_show_count, last_no_show_at, deposit_required_override FROM customers WHERE id = '<id>'`
- Failure state exposed: `recordNoShow` returns updated row — empty result means customer not found

## Inputs

- `packages/db/src/schema/customers.ts` — current schema with 12 columns
- `packages/db/src/schema/tenants.ts` — current schema with 8 columns (including 3 deposit columns from S02)
- `packages/db/drizzle/0001_deposit_tables.sql` — migration pattern to follow
- `packages/db/drizzle/meta/_journal.json` — journal with entries 0000 and 0001
- `packages/db/src/tenant.ts` — `tenantDb` utility for tenant-scoped queries
- S03 research — pitfalls about SQL-level increment, independent reset, missing customer handling

## Expected Output

- `packages/db/src/schema/customers.ts` — extended with 3 reputation columns
- `packages/db/src/schema/tenants.ts` — extended with `noShowThreshold`
- `packages/db/drizzle/0002_reputation_columns.sql` — migration with 4 ALTER TABLE statements
- `packages/db/drizzle/meta/_journal.json` — updated with entry 0002
- `apps/web/src/lib/server/customers/reputation.ts` — 4 exported functions
- `apps/web/src/lib/validation/schemas.ts` — 2 new schemas
- `packages/db/src/__tests__/reputation.test.ts` — ~10 contract tests
