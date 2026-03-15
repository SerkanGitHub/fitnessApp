---
id: T01
parent: S01
milestone: M003
provides:
  - notifications table schema with all required columns and indexes
  - pushToken column on customers table
  - pg-boss singleton lifecycle (getBoss, startBoss, stopBoss)
  - pg-boss wired into hooks.server.ts with once-only startup guard
  - firebase-admin and pg-boss installed as dependencies
  - notification-layer.test.ts (14 passing tests)
  - pg-boss-integration.test.ts (7 passing tests)
key_files:
  - packages/db/src/schema/notifications.ts
  - apps/web/src/lib/server/jobs/boss.ts
  - apps/web/src/hooks.server.ts
  - packages/db/src/__tests__/notification-layer.test.ts
  - packages/db/src/__tests__/pg-boss-integration.test.ts
key_decisions:
  - "D093: pg-boss v12 API uses named export { PgBoss }, requires createQueue() before send(), fetch() returns array, cancel(queue, id)"
patterns_established:
  - "pg-boss singleton via getBoss()/startBoss()/stopBoss() with HMR-safe module-level variable"
  - "handleInit hook in hooks.server.ts with once-guard for runtime service initialization"
  - "Structured [pg-boss] prefixed console logs for lifecycle events"
observability_surfaces:
  - "[pg-boss] Started / Stopped / Error console logs"
  - "notifications table queryable by tenantId, appointmentId, customerId, status"
  - "pgboss.job table for scheduled job inspection"
duration: 30m
verification_result: passed
blocker_discovered: false
completed_at: 2026-03-12
---

# T01: Schema, pg-boss setup, and notification test scaffolding

**Created notifications table, added pushToken to customers, wired pg-boss into SvelteKit hooks, and built 21 passing tests covering notification CRUD and pg-boss job lifecycle.**

## What Happened

1. Added `pushToken` (text, nullable) column to `customers` table — separate from `deviceToken` per D082.
2. Created `packages/db/src/schema/notifications.ts` with all required columns: id (uuid PK), tenantId (FK), customerId (FK, nullable), staffId (FK, nullable), appointmentId (FK, nullable), type, channel, status (default 'pending'), body, failureReason, scheduledAt, sentAt, pgBossJobId, createdAt. Three indexes: tenant, tenant+appointment, tenant+customer.
3. Updated schema barrel (`index.ts`) to export `notifications` and `notificationsRelations`.
4. Added relations: notifications → tenant, customer, staff, appointment. Also added reverse `notifications: many(notifications)` to tenants, customers, staff, and appointments relations.
5. Updated test `setup.ts` to include `notifications` in TRUNCATE (before `chat_messages` in FK order).
6. Installed `pg-boss` and `firebase-admin` in `apps/web`. Added `pg-boss` as devDep in `packages/db` for tests.
7. Created `apps/web/src/lib/server/jobs/boss.ts` — singleton pg-boss instance with `connectionString: DATABASE_URL`, `max: 5`, `schema: 'pgboss'`. Exports `getBoss()`, `startBoss()`, `stopBoss()`. Error handler logs `[pg-boss] Error:`.
8. Wired `handleInit` hook into `hooks.server.ts` sequence — once-guard (`let pgBossInitialized = false`) calls `startBoss()` on first request. Startup failure is caught and logged without crashing SvelteKit.
9. Created `notification-layer.test.ts` (14 tests): notification CRUD, queries by appointment/customer/status, status transitions (pending→sent, pending→failed, pending→cancelled), and customer pushToken operations.
10. Created `pg-boss-integration.test.ts` (7 tests): lifecycle start/stop, idempotent start, job scheduling and retrieval, sendAfter scheduling, queue creation requirement, job cancellation, and job handler completion.
11. Ran `pnpm --filter @repo/db db:push` to sync schema — completed without errors.

## Verification

- `pnpm --filter @repo/db db:push` — completed successfully, schema synced
- `pnpm test --filter @repo/db` — **203 tests pass** (182 existing + 14 notification-layer + 7 pg-boss-integration), 0 failures

### Slice-level verification (T01 — intermediate task):
- [x] `pnpm test --filter @repo/db` — 203 tests pass (exceeds 182 baseline)
- [x] `notification-layer.test.ts` — 14 tests pass (notification record CRUD, pushToken upsert)
- [x] `pg-boss-integration.test.ts` — 7 tests pass (lifecycle, scheduling, cancellation)
- [ ] Manual: `POST /api/push/register` — endpoint not yet created (T04)
- [ ] Manual: Appointment chat triggers notifications — not yet wired (T03)
- [ ] Manual: Dev-mode bypass logs — notification service not yet created (T02)

## Diagnostics

- **Notifications table**: `SELECT * FROM notifications WHERE tenant_id = '...' ORDER BY created_at DESC` to inspect all notification records.
- **pg-boss jobs**: `SELECT * FROM pgboss.job WHERE state = 'created' ORDER BY createdon DESC` to see pending scheduled jobs.
- **Console logs**: `[pg-boss] Started` confirms pg-boss initialized on first request. `[pg-boss] Error: ...` surfaces connection or runtime issues.
- **Schema verification**: `\d notifications` in psql shows all columns, indexes, and FK constraints.

## Deviations

- **pg-boss v12 API**: The task plan assumed pg-boss default export (`import PgBoss from 'pg-boss'`). v12.14.0 uses named export (`import { PgBoss } from 'pg-boss'`), requires explicit `createQueue()` before `send()`, `fetch()` returns an array, and `cancel()`/`complete()` take `(queueName, jobId)`. Tests were updated to match actual API. Recorded as D093.

## Known Issues

None.

## Files Created/Modified

- `packages/db/src/schema/notifications.ts` — new notifications table definition with all columns and indexes
- `packages/db/src/schema/customers.ts` — added `pushToken` text column (nullable)
- `packages/db/src/schema/index.ts` — re-exports `notifications` and `notificationsRelations`
- `packages/db/src/schema/relations.ts` — added `notificationsRelations`, plus reverse relations on tenants, customers, staff, appointments
- `packages/db/src/__tests__/setup.ts` — added `notifications` to TRUNCATE list
- `packages/db/src/__tests__/notification-layer.test.ts` — 14 tests for notification CRUD and pushToken
- `packages/db/src/__tests__/pg-boss-integration.test.ts` — 7 tests for pg-boss lifecycle and job operations
- `apps/web/src/lib/server/jobs/boss.ts` — pg-boss singleton lifecycle module
- `apps/web/src/hooks.server.ts` — added `handleInit` hook with pg-boss startup
- `apps/web/package.json` — added pg-boss, firebase-admin dependencies
- `packages/db/package.json` — added pg-boss as devDependency for tests
