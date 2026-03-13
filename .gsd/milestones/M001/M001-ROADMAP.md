# M001: Core Booking Engine

**Vision:** Build the foundational backend and admin interface for CUTTIME — multi-tenant data model, service catalog, staff scheduling, appointment engine, and admin dashboard. After M001, the studio owner can fully manage their operations and the booking engine can handle appointments with full conflict resolution.

## Success Criteria

- Admin can create, edit, and delete services with durations and prices
- Admin can manage staff members and assign capabilities (which services each stylist can perform)
- Admin can define weekly studio hours and holiday closures
- Admin can define per-stylist shift schedules within studio hours
- Scheduling engine correctly computes available slots respecting all constraints (studio hours, shifts, existing bookings, buffer time, walk-in reservations)
- Appointments can be created, rescheduled, and canceled via API with conflict prevention
- Two concurrent booking attempts for the same slot result in exactly one success
- Walk-in slot reservation correctly reduces availability
- All data is tenant-scoped with no cross-tenant leakage
- Admin dashboard is functional and mobile-responsive with premium aesthetic

## Key Risks / Unknowns

- **Scheduling engine correctness** — intersecting multiple constraint layers (hours, shifts, bookings, buffers, walk-ins) is a constraint-satisfaction problem prone to subtle bugs
- **Concurrent booking safety** — the locking strategy must be proven under real concurrent load, not just serial tests
- **ORM choice** — Drizzle vs Prisma affects every data layer interaction for the entire project lifetime
- **Multi-tenant query enforcement** — must be structural (middleware/wrapper), not per-query discipline

## Proof Strategy

- Scheduling engine correctness → retire in S04 by proving slot computation against a comprehensive test matrix (overlapping bookings, boundary conditions, multi-stylist scenarios)
- Concurrent booking safety → retire in S04 by proving with parallel test requests that only one succeeds
- ORM choice → retire in S01 by building the full schema and proving complex queries work
- Multi-tenant query enforcement → retire in S01 by demonstrating tenant scoping in query middleware

## Verification Classes

- Contract verification: Vitest unit + integration tests for scheduling engine, API endpoints, and data layer
- Integration verification: Admin dashboard end-to-end flows against real PostgreSQL
- Operational verification: none (no production deployment in M001)
- UAT / human verification: Admin can perform full management workflows through the dashboard

## Milestone Definition of Done

This milestone is complete only when all are true:

- All 6 slices are complete with passing verification
- Service catalog, staff management, scheduling engine, and appointment APIs are wired together
- Admin dashboard provides full CRUD for all entities
- Calendar view shows real appointment data with correct availability
- The scheduling engine is proven correct under concurrent load
- All data is tenant-scoped (verified by test)
- Final integrated acceptance: create service → assign stylist → define shifts/hours → compute availability → book appointment → see on calendar → reschedule → cancel — all through the admin UI

## Requirement Coverage

- Covers: R003, R004, R005, R006, R007, R017, R018, R021, R022, R027, R028, R029, R034, R036
- Partially covers: none
- Leaves for later: R001, R002, R008-R016, R019, R020, R023-R026
- Orphan risks: none

## Slices

- [x] **S01: Database & Multi-Tenant Foundation** `risk:high` `depends:[]`
  > After this: PostgreSQL schema exists with tenant-scoped tables for tenants, services, staff, appointments. Drizzle ORM configured and proven with seed data via tests.

- [x] **S02: Service Catalog & Staff Management API** `risk:medium` `depends:[S01]`
  > After this: CRUD API endpoints for services and staff members work end-to-end (create, read, update, delete) with capability assignments, proven via API tests.

- [x] **S03: Studio Hours, Shifts & Holiday System** `risk:medium` `depends:[S01,S02]`
  > After this: API endpoints for studio weekly hours, per-stylist shifts, and holiday closures work. Availability queries respect all time constraints, proven via tests.

- [x] **S04: Scheduling Engine & Appointment API** `risk:high` `depends:[S01,S02,S03]`
  > After this: Available slots are computed correctly intersecting all constraints. Appointments can be booked, rescheduled, canceled with conflict prevention, buffer time, and walk-in awareness. Concurrent safety proven via parallel tests.

- [ ] **S05: Admin Dashboard — Services & Staff** `risk:medium` `depends:[S02,S03]`
  > After this: Admin can manage services, staff, capabilities, shifts, studio hours, and holidays through a web dashboard UI. Mobile-responsive with premium styling.

- [ ] **S06: Admin Dashboard — Appointments & Calendar** `risk:medium` `depends:[S04,S05]`
  > After this: Admin can view appointments on a calendar, create new appointments, reschedule and cancel existing ones, and see walk-in slot availability — all through the web dashboard.

## Boundary Map

### S01 → S02

Produces:
- `@repo/db/schema` → `tenants`, `services`, `staff`, `staffCapabilities`, `appointments` table definitions (source: `packages/db/src/schema/`)
- `@repo/db/client` → `getDb()`, `getSql()`, `createDb()` DB singletons (source: `packages/db/src/client.ts`)
- `@repo/db/tenant` → `tenantDb(db, tenantId)` scoped query/insert helpers (source: `packages/db/src/tenant.ts`)
- `apps/web/src/hooks.server.ts` → `handleTenant` middleware reading `x-tenant-id` header, sets `event.locals.tenantId`
- Seed data: "Salon Bella" tenant with 3 services, 3 staff, 7 capabilities, 7 studio_hours, 2 appointments

Consumes:
- nothing (first slice)

### S01 → S03

Produces:
- `@repo/db/schema` → `studioHours`, `holidays`, `staffShifts` table definitions
- `@repo/db/client` → DB singletons
- `@repo/db/tenant` → tenant-scoped query helpers

Consumes:
- nothing (first slice)

### S02 → S04

Produces:
- `src/lib/server/services/` → `createService()`, `getServices()`, `updateService()`, `deleteService()`
- `src/lib/server/staff/` → `createStaff()`, `getStaff()`, `updateStaff()`, `deleteStaff()`, `assignCapability()`, `getStaffForService()`

Consumes from S01:
- `@repo/db/schema` tables, `@repo/db/client` DB singleton, `@repo/db/tenant` scoped helpers

### S02 → S05

Produces:
- Same service and staff API functions as S02 → S04

Consumes from S01:
- `@repo/db/schema` tables, `@repo/db/client` DB singleton, `@repo/db/tenant` scoped helpers

### S03 → S04

Produces:
- `src/lib/server/hours/` → `getStudioHours()`, `setStudioHours()`, `getHolidays()`, `addHoliday()`
- `src/lib/server/shifts/` → `getStaffShifts()`, `setStaffShift()`, `isStaffAvailable(date, time, staffId)`

Consumes from S01:
- `@repo/db/schema` tables, `@repo/db/client` DB singleton, `@repo/db/tenant` scoped helpers
Consumes from S02:
- staff records (shifts reference staff IDs)

### S03 → S05

Produces:
- Same hours and shifts API functions as S03 → S04

Consumes from S01, S02:
- `@repo/db` schema tables, staff records

### S04 → S06

Produces:
- `src/lib/server/scheduling/` → `getAvailableSlots(date, serviceId?, staffId?)`, `computeAvailability(dateRange, filters)`
- `src/lib/server/appointments/` → `createAppointment()`, `rescheduleAppointment()`, `cancelAppointment()`, `getAppointments(dateRange)`, `createWalkInReservation()`
- Concurrent booking safety: database-level locking on slot creation

Consumes from S01:
- `@repo/db` schema, tenant-scoped db client
Consumes from S02:
- service durations, staff capabilities
Consumes from S03:
- studio hours, staff shifts, holidays

### S05 → S06

Produces:
- Admin layout, navigation, and design system patterns (sidebar, responsive shell)
- Shared admin components: entity list, entity form, data table patterns

Consumes from S02:
- service and staff CRUD APIs
Consumes from S03:
- hours, shifts, holidays APIs
