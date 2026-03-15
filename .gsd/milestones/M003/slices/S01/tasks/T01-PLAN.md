---
estimated_steps: 8
estimated_files: 10
---

# T01: Schema, pg-boss setup, and notification test scaffolding

**Slice:** S01 — Push & SMS Notifications with Scheduled Reminders
**Milestone:** M003

## Description

Lay the data and infrastructure foundation: create the `notifications` table, add `pushToken` to customers, install and wire pg-boss into SvelteKit server startup, and create test files that define acceptance criteria for T02/T03. This task produces the schema and runtime skeleton that all subsequent tasks build on.

## Steps

1. Add `pushToken` text column and `failureReason` to `packages/db/src/schema/customers.ts` (nullable, separate from `deviceToken` per D082).
2. Create `packages/db/src/schema/notifications.ts` with the notifications table: `id` (uuid PK), `tenantId` (FK tenants), `customerId` (FK customers, nullable — staff notifications don't have a customer), `staffId` (FK staff, nullable), `appointmentId` (FK appointments, nullable), `type` (text — `booking_confirmation`, `reminder_24h`, `reminder_1h`, `reschedule`, `cancellation`, `new_booking_staff`), `channel` (text — `push`, `sms`, `in_app`), `status` (text — `pending`, `sent`, `failed`, `cancelled`), `body` (text), `failureReason` (text, nullable), `scheduledAt` (timestamptz, nullable), `sentAt` (timestamptz, nullable), `pgBossJobId` (text, nullable — for reminder cancellation), `createdAt` (timestamptz, defaultNow). Add indexes on (tenantId), (tenantId, appointmentId), (tenantId, customerId).
3. Update `packages/db/src/schema/index.ts` to re-export the notifications table. Update `packages/db/src/schema/relations.ts` with notification relations (notification → tenant, customer, staff, appointment).
4. Update `packages/db/src/__tests__/setup.ts` to include `notifications` in the TRUNCATE statement (before `appointments` in FK order).
5. Run `pnpm --filter web add pg-boss firebase-admin` to install dependencies.
6. Create `apps/web/src/lib/server/jobs/boss.ts` — singleton pg-boss instance. `getBoss()` returns or creates the instance with `connectionString: DATABASE_URL`, `max: 5` (separate pool), `schema: 'pgboss'`. `startBoss()` calls `boss.start()` and logs `[pg-boss] Started`. `stopBoss()` calls `boss.stop()`. Export all three.
7. Wire pg-boss into `apps/web/src/hooks.server.ts` — add a `handleInit` hook using a `let initialized = false` guard that calls `startBoss()` on first request. Add to the `sequence()`. Handle errors gracefully — pg-boss failure must not prevent SvelteKit from serving requests.
8. Create test files: `notification-layer.test.ts` (tests for notification record CRUD, pushToken upsert on customer) and `pg-boss-integration.test.ts` (tests for pg-boss start/stop, job scheduling with sendAfter, job cancellation). Run `pnpm --filter @repo/db db:push` to sync schema. Run tests to verify no regressions.

## Must-Haves

- [ ] `notifications` table exists with all required columns and indexes
- [ ] `pushToken` column exists on customers table
- [ ] Schema barrel re-exports notifications
- [ ] Relations defined for notifications → tenant, customer, staff, appointment
- [ ] pg-boss installed and wired into hooks.server.ts with once-only startup
- [ ] firebase-admin installed as dependency of apps/web
- [ ] Test files created with meaningful assertions (some may fail — T02 makes them pass)
- [ ] 182 existing tests pass (no regressions)

## Verification

- `pnpm --filter @repo/db db:push` completes without errors (schema synced)
- `pnpm test --filter @repo/db` — 182 existing tests pass
- New test files exist and at minimum the schema/CRUD tests pass
- Dev server starts without pg-boss crashing (console shows `[pg-boss] Started` or graceful error)

## Observability Impact

- Signals added/changed: `[pg-boss] Started` / `[pg-boss] Stopped` / `[pg-boss] Error: ...` console logs with structured prefix
- How a future agent inspects this: Check `notifications` table for records. Check `pgboss.job` table for scheduled jobs. Console logs with `[pg-boss]` prefix.
- Failure state exposed: pg-boss startup errors logged to console but don't crash SvelteKit. Missing DATABASE_URL throws clear error.

## Inputs

- `packages/db/src/schema/customers.ts` — existing customer table definition
- `packages/db/src/schema/index.ts` — schema barrel to extend
- `packages/db/src/schema/relations.ts` — relations to extend
- `packages/db/src/__tests__/setup.ts` — test setup to extend truncation list
- `apps/web/src/hooks.server.ts` — existing hooks to extend with pg-boss init
- `packages/db/src/client.ts` — DATABASE_URL pattern for pg-boss connection

## Expected Output

- `packages/db/src/schema/notifications.ts` — new notifications table definition
- `packages/db/src/schema/customers.ts` — updated with pushToken column
- `packages/db/src/schema/index.ts` — re-exports notifications
- `packages/db/src/schema/relations.ts` — notification relations added
- `apps/web/src/lib/server/jobs/boss.ts` — pg-boss singleton lifecycle
- `apps/web/src/hooks.server.ts` — pg-boss startup wired in
- `packages/db/src/__tests__/notification-layer.test.ts` — notification test scaffolding
- `packages/db/src/__tests__/pg-boss-integration.test.ts` — pg-boss test scaffolding
