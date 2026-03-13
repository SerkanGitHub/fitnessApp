---
estimated_steps: 4
estimated_files: 2
---

# T02: Service layer for studio hours and holidays

**Slice:** S03 — Studio Hours, Shifts & Holiday System
**Milestone:** M001

## Description

Implement the hours + holidays service layer as pure functions in `apps/web/src/lib/server/hours/index.ts`, and add corresponding zod4 validation schemas. Follows the exact S02 pattern: functions accept `(db: Database, tenantId: string, ...)`, use `tenantDb()` for scoping, and return typed rows. The `setStudioHours()` function uses `db.transaction()` for atomic delete-then-insert. This task makes `hours-layer.test.ts` from T01 pass.

## Steps

1. Add zod4 validation schemas to `apps/web/src/lib/server/validation/schemas.ts`:
   - `studioHourSchema` — object with `dayOfWeek: z.int().min(0).max(6)`, `openTime: z.string().regex(/^\d{2}:\d{2}$/)`, `closeTime: z.string().regex(/^\d{2}:\d{2}$/)`, `isClosed: z.boolean()`
   - `setStudioHoursSchema` — `z.array(studioHourSchema).length(7)` (exactly 7 entries, one per day)
   - `addHolidaySchema` — object with `date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)`, `name: z.string().optional()`, `isClosed: z.boolean().optional()` (defaults to true)

2. Create `apps/web/src/lib/server/hours/index.ts`:
   - Import `studioHours`, `holidays` from `@repo/db/schema`, `tenantDb` from `@repo/db/tenant`, `Database` from `@repo/db/client`, `eq` and `and` from `drizzle-orm`
   - `getStudioHours(db, tenantId)` — `tenantDb(db, tenantId).query(studioHours)` then sort by dayOfWeek
   - `setStudioHours(db, tenantId, hours[])` — wrap in `db.transaction(async (tx) => { ... })`: delete all existing rows for tenant from studioHours (raw drizzle `tx.delete(studioHours).where(eq(studioHours.tenantId, tenantId))`), then insert all 7 rows with `tenantId` injected, return inserted rows
   - `getHolidays(db, tenantId)` — query all holidays sorted by date
   - `addHoliday(db, tenantId, data)` — insert via `tenantDb.insert()`, return created row
   - `removeHoliday(db, tenantId, id)` — `tenantDb.delete(holidays, id)`, return first row or null
   - `isHoliday(db, tenantId, date)` — query holidays where `date = date AND isClosed = true`, return boolean (rows.length > 0)
   - Export all types needed for API routes

3. Run `pnpm --filter @repo/db test -- --grep "hours-layer"` and fix any failures.

4. Verify no regressions: `pnpm --filter @repo/db test`.

## Must-Haves

- [ ] `getStudioHours()` returns rows sorted by dayOfWeek (0-6)
- [ ] `setStudioHours()` is atomic via `db.transaction()` — partial failure leaves no stale rows
- [ ] `addHoliday()` inserts with `tenantId` auto-injected
- [ ] `removeHoliday()` returns null for non-existent or wrong-tenant ID
- [ ] `isHoliday()` returns true only for closed holidays matching the exact date
- [ ] All functions use `tenantDb` or explicit `tenantId` WHERE clause — no unscoped queries
- [ ] zod4 schemas use correct syntax (`z.int()`, `z.string()`, not zod3)

## Verification

- `pnpm --filter @repo/db test -- --grep "hours-layer"` — all tests pass
- `pnpm --filter @repo/db test` — no regressions in existing tests

## Observability Impact

- Signals added/changed: `setStudioHours()` uses transaction — atomic success/failure; FK violations in `addHoliday()` are catchable as PG errors
- How a future agent inspects this: call `getStudioHours()` — empty array means unconfigured; call `getHolidays()` — list of all holidays with dates
- Failure state exposed: Transaction rollback on `setStudioHours()` failure; null return from `removeHoliday()` signals not-found

## Inputs

- `packages/db/src/__tests__/hours-layer.test.ts` — the test contract from T01 that defines expected behavior
- `apps/web/src/lib/server/services/index.ts` — reference pattern for service layer structure
- `packages/db/src/schema/hours.ts` — table definitions (studioHours, holidays)
- `packages/db/src/tenant.ts` — tenantDb API (query, insert, delete)
- `apps/web/src/lib/server/validation/schemas.ts` — existing schemas to append to

## Expected Output

- `apps/web/src/lib/server/hours/index.ts` — complete hours + holidays service layer with 6 exported functions
- `apps/web/src/lib/server/validation/schemas.ts` — 3 new schemas appended (studioHourSchema, setStudioHoursSchema, addHolidaySchema)
