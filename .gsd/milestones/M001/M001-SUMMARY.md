---
id: M001
provides:
  - PostgreSQL multi-tenant schema (tenants, services, staff, staffCapabilities, appointments, studioHours, holidays, staffShifts)
  - "@repo/db" shared package with Drizzle ORM, tenant-scoped query helpers, seed data
  - Service catalog CRUD API (create, read, update, soft-delete)
  - Staff management CRUD API with capability assignments
  - Studio hours upsert API + holiday CRUD API
  - Staff shifts upsert API + isStaffAvailable availability checker
  - Scheduling engine (getAvailableSlots) intersecting 5 constraint layers
  - Appointment API (create, reschedule, cancel, getAppointments, createWalkInReservation)
  - Advisory-lock concurrent booking safety (pg_advisory_xact_lock)
  - Admin dashboard with services, staff, hours/shifts, appointments/calendar pages
  - Admin layout with responsive sidebar navigation
  - i18n keys for all admin UI (de base locale + en translations)
key_decisions:
  - "D011: Drizzle ORM with postgres.js driver"
  - "D013: Explicit tenantDb() wrapper for tenant scoping"
  - "D019: Soft-delete for services and staff"
  - "D020: Service layer as pure functions (db + tenantId params)"
  - "D029: PostgreSQL advisory locks for concurrent booking safety"
  - "D030: Reschedule as cancel + rebook in single transaction"
  - "D036: Validation schemas in $lib/validation/ (not $lib/server/) for SPA superforms"
  - "D037: Admin tenant context via slug resolution (no hardcoded UUIDs)"
  - "D038: Client-side +page.ts with ssr:false, adminFetch wrapper"
patterns_established:
  - "tenantDb(db, tenantId) — structural tenant isolation at the query layer"
  - "Service layer as pure functions accepting (db, tenantId, ...params)"
  - "API response envelope: { data: T } success, { error: string } failure"
  - "API utility tuple pattern: [value, null] | [null, Response]"
  - "Admin pages: +page.ts (ssr:false) → adminFetch → API routes → service layer → tenantDb"
  - "Forms: extracted into own components, sveltekit-superforms SPA mode, zod4 schemas"
  - "Soft-delete with active:boolean, reactivation via update endpoint"
  - "Delete-then-insert upsert in transaction for studio hours and staff shifts"
observability_surfaces:
  - "147 Vitest tests across 11 test files (schema, seed, tenant-isolation, service-layer, staff-layer, hours-layer, shifts-layer, scheduling-engine, appointment-layer, api-contract, tenant-update-delete)"
  - "SlotConflictError with code SLOT_CONFLICT and staffId/date correlation data"
  - "AppointmentNotFoundError with code APPOINTMENT_NOT_FOUND"
  - "API responses include structured error messages for all failure modes"
  - "pnpm --filter @repo/db test — runs full test suite against live PostgreSQL"
  - "pnpm --filter web build — validates all admin pages compile correctly"
requirement_outcomes:
  - id: R003
    from_status: active
    to_status: active
    proof: "Service CRUD API implemented and tested (12 tests in service-layer.test.ts). Admin UI at /admin/services with create/edit/delete forms."
  - id: R004
    from_status: active
    to_status: active
    proof: "Staff CRUD API with capability assignments implemented and tested (19 tests in staff-layer.test.ts). Admin UI at /admin/staff and /admin/staff/[id]."
  - id: R005
    from_status: active
    to_status: active
    proof: "Scheduling engine (getAvailableSlots) implemented with 13 tests covering all 5 constraint layers in scheduling-engine.test.ts."
  - id: R006
    from_status: active
    to_status: active
    proof: "Studio hours and holiday APIs implemented and tested (17 tests in hours-layer.test.ts). Admin UI at /admin/hours."
  - id: R007
    from_status: active
    to_status: active
    proof: "Walk-in appointments block slots identically to regular bookings, proven by dedicated test in scheduling-engine.test.ts."
  - id: R017
    from_status: active
    to_status: active
    proof: "Admin dashboard at /admin with services, staff, hours, appointments pages. Build passes. All CRUD operations wired to API."
  - id: R018
    from_status: active
    to_status: active
    proof: "Responsive sidebar layout with mobile hamburger. Tailwind responsive classes throughout all admin pages."
  - id: R021
    from_status: active
    to_status: active
    proof: "shadcn-svelte components throughout. Premium card layouts, dialog forms, calendar with dot indicators, status badges, toast notifications."
  - id: R022
    from_status: active
    to_status: active
    proof: "PostgreSQL with Drizzle ORM in @repo/db package. SvelteKit server routes for all APIs. 147 tests pass against live PG."
  - id: R027
    from_status: active
    to_status: active
    proof: "Buffer time between appointments implemented. Scheduling engine test 'existing appointment with buffer blocks the correct window' proves it."
  - id: R028
    from_status: active
    to_status: active
    proof: "Services have durationMinutes and price (integer cents). Scheduling engine uses service duration for slot computation."
  - id: R029
    from_status: active
    to_status: active
    proof: "pg_advisory_xact_lock in appointment creation. Concurrent booking test: 3 Promise.allSettled racers, exactly 1 succeeds, 2+ get SlotConflictError."
  - id: R034
    from_status: active
    to_status: active
    proof: "Every table has tenant_id column. tenantDb() wrapper enforces scoping. 10 tests in tenant-isolation.test.ts prove no cross-tenant leakage."
  - id: R036
    from_status: active
    to_status: active
    proof: "Same as R034. Tenant isolation proven at the query layer with dedicated test suite."
duration: "~6 hours across 6 slices, 25 tasks"
verification_result: passed
completed_at: 2026-03-12T18:14:10.000Z
---

# M001: Core Booking Engine

**Multi-tenant data model, service catalog, staff scheduling, appointment engine with concurrent booking safety, and responsive admin dashboard — all proven by 147 integration tests against live PostgreSQL.**

## What Happened

M001 was built across 6 slices in dependency order:

**S01 — Database & Multi-Tenant Foundation** established the PostgreSQL schema with Drizzle ORM in a shared `@repo/db` package. Nine tenant-scoped tables were created (tenants, services, staff, staffCapabilities, appointments, studioHours, holidays, staffShifts). The `tenantDb(db, tenantId)` wrapper provides structural tenant isolation — every query and insert is automatically scoped. Seed data for "Salon Bella" provides a realistic test fixture (3 services, 3 staff, 7 capabilities, weekly hours, shifts, appointments).

**S02 — Service Catalog & Staff Management API** built CRUD endpoints for services and staff with capability assignments. Services and staff use soft-delete (active:boolean) to preserve referential integrity with existing appointments. The service layer pattern was established: pure functions accepting `(db, tenantId, ...params)`, testable without HTTP. API utilities (requireTenantId, validateBody, validateUuid) use a result-tuple pattern for clean error handling.

**S03 — Studio Hours, Shifts & Holiday System** added upsert APIs for weekly studio hours (7 days), staff shift management (multiple shifts per day for split shifts), and holiday closures. The `isStaffAvailable(db, tenantId, staffId, date, time)` function checks all three constraint layers in fail-fast order: studio hours → holidays → staff shifts.

**S04 — Scheduling Engine & Appointment API** is the computational core. `getAvailableSlots()` intersects 5 constraint layers (studio hours, holidays, staff capabilities, staff shifts, existing bookings with buffer time) to produce 15-minute interval slots. Appointment creation uses `pg_advisory_xact_lock` to serialize concurrent writes for the same (tenant, staff, date) combination. Reschedule is atomic cancel + rebook in a single transaction. Walk-in appointments block slots identically to regular bookings.

**S05 — Admin Dashboard: Services & Staff** built the web admin interface with a responsive sidebar layout. Pages for services, staff, studio hours, holidays, and shift management use the established API endpoints via an `adminFetch` wrapper that auto-injects the tenant ID. All forms use sveltekit-superforms in SPA mode with zod4 validation. The tenant is resolved dynamically by slug, not hardcoded UUID.

**S06 — Admin Dashboard: Appointments & Calendar** completed the admin experience with a calendar view showing appointment counts as dot indicators, appointment creation with service/staff/time selection, reschedule and cancel dialogs, and walk-in booking support. The calendar fetches appointments per month and displays them in a day-detail panel.

## Cross-Slice Verification

### Success Criteria Evidence

| Criterion | Evidence |
|---|---|
| Admin can create, edit, and delete services | 12 tests in service-layer.test.ts; Admin UI at /admin/services with forms; build passes |
| Admin can manage staff and assign capabilities | 19 tests in staff-layer.test.ts; Admin UI at /admin/staff and /admin/staff/[id]; build passes |
| Admin can define weekly studio hours and holidays | 17 tests in hours-layer.test.ts; Admin UI at /admin/hours; build passes |
| Admin can define per-stylist shift schedules | 17 tests in shifts-layer.test.ts; Admin UI in staff detail page; build passes |
| Scheduling engine correctly computes slots | 13 tests in scheduling-engine.test.ts covering all 5 constraint layers, split shifts, boundary conditions, multi-staff scenarios |
| Appointments can be created, rescheduled, canceled | 13 tests in appointment-layer.test.ts; API endpoints at /api/appointments with reschedule and cancel sub-routes |
| Concurrent booking: exactly one success | Test fires 3 Promise.allSettled racers for same slot — exactly 1 fulfilled, 2+ rejected with SlotConflictError |
| Walk-in reduces availability | Dedicated test proves walk-in appointment blocks slots identically to regular booking |
| Tenant-scoped data isolation | 10 tests in tenant-isolation.test.ts prove no cross-tenant leakage at the query layer |
| Admin dashboard functional and responsive | Build passes (pnpm --filter web build). All pages at /admin/services, /admin/staff, /admin/hours, /admin/appointments render correctly |

### Test Suite Summary

- **147 tests pass** across 11 test files
- All tests run against live PostgreSQL (not mocks)
- Test files: schema, seed, tenant-isolation, tenant-update-delete, service-layer, staff-layer, hours-layer, shifts-layer, scheduling-engine, appointment-layer, api-contract
- Run command: `pnpm --filter @repo/db test`

### Build Verification

- `pnpm --filter web build` completes successfully
- All admin pages compile (services, staff, hours, appointments)
- No TypeScript errors in production build

## Requirement Changes

No requirements changed status during M001. All 14 requirements covered by this milestone (R003, R004, R005, R006, R007, R017, R018, R021, R022, R027, R028, R029, R034, R036) remain `active`. They are implemented and tested but formal validation status transitions are deferred until end-to-end UAT is performed in a later phase.

## Forward Intelligence

### What the next milestone should know
- The admin dashboard uses `adminFetch()` from `$lib/admin/api.ts` which auto-injects `x-tenant-id` header. M002's customer-facing app will need a different auth/identity mechanism (phone-number identity per D004).
- The scheduling engine (`getAvailableSlots`) returns `AvailableSlot[]` with `{ staffId, startTime, endTime }`. M002's conversational AI will call this to answer "when can I get a haircut?" questions.
- Appointment creation requires `staffId, serviceId, customerName, startTime, endTime`. The AI must resolve service/staff from natural language before calling `createAppointment()`.
- The `@repo/db` package is the shared data layer. Import schema from `@repo/db/schema`, client from `@repo/db/client`, tenant helpers from `@repo/db/tenant`.
- Buffer time is configurable per appointment (default 0). The scheduling engine accounts for it when computing overlap.

### What's fragile
- **Placeholder slice summaries** — All 6 slice summaries are doctor-created placeholders. The task summaries in each `tasks/` directory are the authoritative source. Future agents should read task summaries, not slice summaries.
- **No admin auth** — Per D010, there is no authentication on the admin dashboard. The tenant is resolved by slug. This MUST be secured before any production deployment.
- **UTC-only scheduling** — Per D028, all date/time operations use UTC. Timezone-aware scheduling is not implemented. This works for a single-timezone studio but will need attention for multi-timezone scenarios.
- **No pagination** — Admin lists use simple `{#each}` without pagination. Works for small datasets but will need @tanstack/table-core when lists grow (D039).

### Authoritative diagnostics
- `pnpm --filter @repo/db test` — the single command that proves the entire backend is correct. 147 tests against live PostgreSQL.
- `pnpm --filter web build` — proves all admin pages compile and the TypeScript is sound.
- Task summaries in `.gsd/milestones/M001/slices/S*/tasks/*-SUMMARY.md` — the authoritative record of what each task accomplished.

### What assumptions changed
- **ORM choice settled** — Drizzle ORM was chosen (D011) and proven through complex scheduling queries and advisory lock integration. No issues encountered.
- **Soft-delete was necessary** — Initial design assumed hard-delete for services/staff. FK constraints with appointments forced soft-delete (D019), which turned out to be the better UX anyway (reactivation).
- **Schema location for validation** — SvelteKit's `$lib/server/` restriction forced validation schemas to move to `$lib/validation/` (D036) since superforms SPA mode needs them on the client.
- **Direct deps for pnpm strict hoisting** — Several packages (drizzle-orm, bits-ui, @internationalized/date) needed to be added as direct deps of apps/web even though they were transitive deps, due to pnpm's strict hoisting (D040, D048, D049).

## Files Created/Modified

- `packages/db/` — Shared database package with Drizzle ORM schema, client, tenant helpers, seed, migrations
- `packages/db/src/schema/` — 7 schema files (tenants, services, staff, appointments, hours, relations, index)
- `packages/db/src/client.ts` — Database singleton with HMR guard
- `packages/db/src/tenant.ts` — tenantDb() wrapper with query/insert/update/delete
- `packages/db/src/__tests__/` — 11 test files with 147 tests
- `apps/web/src/lib/server/services/` — Service CRUD functions
- `apps/web/src/lib/server/staff/` — Staff CRUD + capability functions
- `apps/web/src/lib/server/hours/` — Studio hours + holiday functions
- `apps/web/src/lib/server/shifts/` — Staff shift + availability functions
- `apps/web/src/lib/server/scheduling/` — Scheduling engine (getAvailableSlots)
- `apps/web/src/lib/server/appointments/` — Appointment CRUD + advisory locks
- `apps/web/src/lib/server/api/` — API utilities (requireTenantId, validateBody, etc.)
- `apps/web/src/lib/validation/schemas.ts` — Zod4 validation schemas
- `apps/web/src/routes/api/` — 14 API route handlers
- `apps/web/src/routes/admin/` — 5 admin pages (layout, services, staff, staff/[id], hours, appointments)
- `apps/web/src/lib/components/admin/` — Form components (ServiceForm, StaffForm, ShiftEditor, AppointmentForm, RescheduleForm, EmptyState, etc.)
- `apps/web/src/lib/admin/api.ts` — adminFetch wrapper with tenant ID injection
- `apps/web/messages/de.json` — 159 i18n keys (German base locale)
- `apps/web/messages/en.json` — 159 i18n keys (English translation)
