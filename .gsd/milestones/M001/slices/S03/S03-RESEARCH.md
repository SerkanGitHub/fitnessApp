# S03: Studio Hours, Shifts & Holiday System — Research

**Date:** 2026-03-12

## Summary

S03 builds the service layer and API routes for managing studio weekly hours, per-stylist shift schedules, and holiday closures. The DB schema already exists in `packages/db/src/schema/hours.ts` (tables: `studio_hours`, `holidays`, `staff_shifts`) with relations defined and seed data for studio hours. The task is to create service-layer functions following the exact patterns established in S02 (pure functions accepting `db` + `tenantId`), zod4 validation schemas, and SvelteKit API routes using the established result-tuple pattern.

The primary requirement is R006 (Fixed Studio Hours + Holiday Closures), with supporting work for R004 (Staff Management — shift assignments). The downstream consumer is S04's scheduling engine, which needs `getStudioHours()`, `getHolidays()`, `getStaffShifts()`, and an `isStaffAvailable(date, time, staffId)` query to compute available appointment slots.

The main complexity is the `isStaffAvailable()` function — it must intersect studio hours (is the studio open on this day?), holidays (is this date a holiday?), and staff shifts (is this specific staff member working at this time?) into a single boolean answer. This function is the boundary contract S04 depends on. The CRUD operations themselves are straightforward — follow S02 patterns exactly.

## Recommendation

Follow the established S02 architecture exactly:

1. **Service layer** — Pure functions in `apps/web/src/lib/server/hours/index.ts` and `apps/web/src/lib/server/shifts/index.ts`, accepting `(db, tenantId, ...)` parameters.
2. **Validation schemas** — Add to the centralized `apps/web/src/lib/server/validation/schemas.ts` using zod4 syntax.
3. **API routes** — SvelteKit routes at `/api/hours`, `/api/holidays`, `/api/staff/[id]/shifts` following the result-tuple early-return pattern from `$lib/server/api/utils.ts`.
4. **Integration tests** — In `packages/db/src/__tests__/` following the existing `service-layer.test.ts` / `staff-layer.test.ts` patterns.
5. **Seed data expansion** — Add staff shifts and holidays to `packages/db/src/seed.ts`.

The `isStaffAvailable()` function should live in the shifts module since it combines all three data sources. It returns a boolean for a specific (date, timeRange, staffId) triple.

## Don't Hand-Roll

| Problem | Existing Solution | Why Use It |
|---------|------------------|------------|
| Tenant-scoped queries | `tenantDb(db, tenantId)` from `@repo/db/tenant` | Structural tenant isolation; `.query()`, `.insert()`, `.update()`, `.delete()` all auto-scope |
| Request validation | `validateBody()`, `requireTenantId()`, `validateUuid()` from `$lib/server/api/utils` | Consistent result-tuple pattern for early returns |
| Zod schemas | Centralized in `$lib/server/validation/schemas.ts` | zod4 syntax (`z.int()`, `z.uuid()`) matches project convention |
| Time manipulation | Standard string comparison for HH:MM time values | Drizzle stores `time` as strings; PostgreSQL handles comparison natively |

## Existing Code and Patterns

- `packages/db/src/schema/hours.ts` — Schema already defined: `studioHours` (dayOfWeek 0-6, openTime, closeTime, isClosed), `holidays` (date, name, isClosed), `staffShifts` (staffId, dayOfWeek, startTime, endTime). All tenant-scoped with FK references and indexes.
- `packages/db/src/schema/relations.ts` — Relations already wired: `studioHoursRelations`, `holidaysRelations`, `staffShiftsRelations`. Staff has `shifts: many(staffShifts)`.
- `packages/db/src/tenant.ts` — `tenantDb()` with `.query()`, `.insert()`, `.update()`, `.delete()` — use this for all data access.
- `apps/web/src/lib/server/services/index.ts` — Reference pattern for CRUD service layer. Pure functions, `tenantDb` usage, return types.
- `apps/web/src/lib/server/staff/index.ts` — Reference pattern for capability management with custom error types and Drizzle query API joins.
- `apps/web/src/lib/server/api/utils.ts` — `requireTenantId()`, `validateBody()`, `validateUuid()`, `notFound()`, `conflict()` — reuse all of these.
- `apps/web/src/lib/server/validation/schemas.ts` — Centralized validation. Append new schemas here.
- `apps/web/src/routes/api/services/+server.ts` — Reference pattern for list/create route. Linear flow: tenant → validate → service call → response.
- `apps/web/src/routes/api/services/[id]/+server.ts` — Reference pattern for get/update/delete route with UUID validation.
- `apps/web/src/routes/api/staff/[id]/capabilities/+server.ts` — Reference pattern for nested sub-resource routes.
- `packages/db/src/seed.ts` — Already seeds 7 studio_hours rows (Mon-Fri 9-18, Sat 9-14, Sun closed). Needs staffShifts and holidays added.
- `packages/db/src/__tests__/setup.ts` — Shared test infrastructure. TRUNCATE order already includes `staff_shifts`, `studio_hours`, `holidays`.
- `packages/db/src/__tests__/service-layer.test.ts` — Reference pattern for service-layer integration tests (two-tenant setup, CRUD, tenant isolation).

## Constraints

- **dayOfWeek convention**: 0 = Sunday, 1 = Monday, ..., 6 = Saturday (established by seed data). Must document and enforce in validation.
- **Time fields are strings**: Drizzle `time()` type maps to PostgreSQL `time without time zone`, serialized as `"HH:MM:SS"` or `"HH:MM"` strings. Comparison works lexicographically.
- **No unique constraint on studio_hours (tenant_id, day_of_week)**: The schema has only an index, not a unique index. The service layer must handle upsert semantics (set all 7 days at once, or replace-per-day). Consider adding a unique constraint or using delete-then-insert for `setStudioHours()`.
- **No unique constraint on staff_shifts (tenant_id, staff_id, day_of_week)**: Multiple shifts per staff per day are valid (split shifts: morning 9-12, afternoon 14-18). The schema correctly allows this.
- **holidays.date is a `date` column** (no time component): Just the calendar date. `isClosed` defaults to `true` but could be `false` for special open hours on a holiday (with custom open/close times — though the current schema lacks override time fields).
- **holidays.isClosed boolean**: When `true`, the studio is fully closed. The schema doesn't support "holiday with modified hours" — only fully closed or not. This is sufficient for M001; modified holiday hours can be added later.
- **Staff shifts reference staff.id via FK**: Creating a shift for a non-existent staff member will throw a PostgreSQL FK violation (23503). Must handle like capabilities do in `$lib/server/staff`.
- **zod4 syntax required**: Use `z.int()`, `z.uuid()`, `z.date()` not `z.string().uuid()`.
- **Bare specifiers in DB package** (D018): No `.js` extensions in imports within `packages/db/`.
- **Service functions are pure** (D020): No SvelteKit dependency. Accept `db: Database` + `tenantId: string`.
- **API response envelope** (D021): `{ data: T }` for success, `{ error: string }` for failures.

## Common Pitfalls

- **Studio hours upsert race condition** — If `setStudioHours()` does delete-then-insert for all 7 days, concurrent calls could interleave. Use a transaction. Since this is admin-only with low concurrency, a simple `db.transaction()` suffices.
- **Holiday date format mismatch** — PostgreSQL `date` type expects `YYYY-MM-DD`. Zod validation must enforce this format. Use `z.string().regex(/^\d{4}-\d{2}-\d{2}$/)` or `z.date()` with appropriate parsing. Since the API receives JSON, dates will come as strings.
- **Time format validation** — API inputs for openTime/closeTime/startTime/endTime should validate `HH:MM` format. Drizzle accepts both `HH:MM` and `HH:MM:SS`; normalize to `HH:MM` for consistency.
- **Forgetting to check holiday before checking shift** — `isStaffAvailable()` must check holidays first (studio closed → not available) before checking individual shifts.
- **Off-by-one on dayOfWeek** — JavaScript `Date.getDay()` returns 0=Sunday matching our schema. But many UIs display Monday-first. Keep the data model 0=Sunday, handle display in the frontend.
- **Empty studio hours** — If a tenant has no studio_hours rows yet, `isStaffAvailable()` should return `false` (closed by default), not `true`.
- **Multiple shifts per day** — A staff member can have split shifts (9-12 and 14-18). `isStaffAvailable()` must check if the requested time falls within ANY of the staff's shifts for that day, not just the first one.

## Open Risks

- **Holiday with modified hours not supported** — The `holidays` table has `isClosed` boolean but no `openTime`/`closeTime` override fields. If a studio wants to open with special hours on a holiday (e.g., Christmas Eve 9-13), the current schema can't represent it. This is a known limitation acceptable for M001; flag for future enhancement.
- **No unique constraint on studio_hours (tenant_id, day_of_week)** — Risk of duplicate rows per day. Must be enforced at the service layer or by adding a unique index via migration. Recommend adding a unique index in the service layer task.
- **S01/S02 summaries are doctor-created placeholders** — The actual task summaries in `tasks/` directories are the authoritative source. Forward intelligence may be incomplete. Mitigated by reading the actual code, which is consistent and well-patterned.
- **3 pre-existing type errors in `pnpm --filter web check`** — These exist in `services/index.ts`, `staff/index.ts`, and `tenant.ts` (drizzle-orm module resolution). S03 code may encounter the same issue. Not blocking — tests pass, runtime works.

## Skills Discovered

| Technology | Skill | Status |
|------------|-------|--------|
| Drizzle ORM | `bobmatnyc/claude-mpm-skills@drizzle-orm` (1.6K installs) | available — not installed |
| SvelteKit | `spences10/svelte-skills-kit@sveltekit-structure` (268 installs) | available — not installed |
| Vitest | `onmax/nuxt-skills@vitest` (656 installs) | available — not installed (Nuxt-specific, limited relevance) |

The project has local reference repos for all core technologies (Svelte, SvelteKit, Zod, etc.) per AGENTS.md. The Drizzle ORM skill could be useful for complex query patterns in `isStaffAvailable()`, but the existing codebase patterns are clear enough that it's not critical.

## API Surface Design

### Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/hours` | List studio hours (7 rows, one per day) |
| PUT | `/api/hours` | Set/replace all studio hours (bulk upsert) |
| GET | `/api/holidays` | List holidays for tenant |
| POST | `/api/holidays` | Create a holiday |
| DELETE | `/api/holidays/[id]` | Remove a holiday |
| GET | `/api/staff/[id]/shifts` | List shifts for a staff member |
| PUT | `/api/staff/[id]/shifts` | Set/replace shifts for a staff member (bulk upsert) |

### Service Layer Functions

**`apps/web/src/lib/server/hours/index.ts`**:
- `getStudioHours(db, tenantId)` → returns 7 rows sorted by dayOfWeek
- `setStudioHours(db, tenantId, hours[])` → delete-then-insert in transaction, returns new rows
- `getHolidays(db, tenantId)` → returns all holidays sorted by date
- `addHoliday(db, tenantId, data)` → creates holiday, returns row
- `removeHoliday(db, tenantId, id)` → deletes holiday, returns removed row or null
- `isHoliday(db, tenantId, date)` → returns boolean (is this date a closed holiday?)

**`apps/web/src/lib/server/shifts/index.ts`**:
- `getStaffShifts(db, tenantId, staffId)` → returns shifts for one staff member
- `setStaffShifts(db, tenantId, staffId, shifts[])` → delete-then-insert in transaction
- `getAllShifts(db, tenantId)` → returns all shifts for all staff (for admin overview)
- `isStaffAvailable(db, tenantId, staffId, date, startTime, endTime)` → boolean: checks studio open + not holiday + staff has covering shift

## Sources

- Existing codebase patterns (source: `packages/db/src/schema/hours.ts`, `apps/web/src/lib/server/services/index.ts`, `apps/web/src/lib/server/staff/index.ts`)
- S02 task summaries (source: `.gsd/milestones/M001/slices/S02/tasks/T04-SUMMARY.md`)
- Decisions register (source: `.gsd/DECISIONS.md` — D019-D024)
- Boundary map from M001-ROADMAP.md (S03 → S04 contract, S03 → S05 contract)
