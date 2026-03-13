# S02: Service Catalog & Staff Management API

**Goal:** CRUD API endpoints for services and staff members work end-to-end (create, read, update, soft-delete) with capability assignments, all tenant-scoped, proven via integration tests against real PostgreSQL.
**Demo:** Integration tests pass exercising the full service layer — create/read/update/deactivate services, create/read/update/deactivate staff, assign/remove/list capabilities — including tenant isolation verification. SvelteKit API routes at `/api/services` and `/api/staff` respond to HTTP requests with correct status codes and JSON.

## Must-Haves

- `tenantDb` extended with `update()` and `delete()` helpers that enforce tenant_id scoping — benefits all downstream slices (S03–S06)
- Service CRUD: create, list (active-only + all), get by ID, update, soft-delete (set `active: false`)
- Staff CRUD: create, list (active-only + all), get by ID, update, soft-delete (set `active: false`)
- Capability management: assign service to staff, remove capability, list capabilities for staff (with service details), list staff for service
- Request validation via zod4 schemas for all mutating API endpoints
- SvelteKit API routes under `/api/services/` and `/api/staff/` using JSON request/response
- Tenant isolation enforced on every operation — tested by creating data in two tenants and verifying no cross-tenant leakage on CRUD
- `updatedAt` explicitly set on every update operation
- Proper HTTP status codes: 200 (success), 201 (created), 400 (validation), 401 (missing tenant), 404 (not found / wrong tenant), 409 (duplicate capability)
- Price handled as integer (cents) at all layers

## Proof Level

- This slice proves: contract + integration (service layer functions proven against real PostgreSQL; API routes proven via structured HTTP assertions in test)
- Real runtime required: yes (PostgreSQL for integration tests)
- Human/UAT required: no

## Verification

Test files that must pass (created in T01, made to pass incrementally):

- `pnpm --filter @repo/db test` — runs existing S01 tests plus new:
  - `packages/db/src/__tests__/tenant-update-delete.test.ts` — proves `tenantDb.update()` and `tenantDb.delete()` work correctly with tenant scoping
  - `packages/db/src/__tests__/service-layer.test.ts` — proves service CRUD functions: create, list, get, update, soft-delete, tenant isolation
  - `packages/db/src/__tests__/staff-layer.test.ts` — proves staff CRUD + capability assignment/removal functions: create, list, get, update, soft-delete, assign capability, remove capability, list capabilities, tenant isolation, duplicate capability handling
- `packages/db/src/__tests__/api-contract.test.ts` — proves the service-layer functions return the expected shapes (validates contract for S04/S05 consumption)

All test files are integration tests hitting real PostgreSQL.

Additionally, observability verification:
- At least one test per entity that verifies a 404-equivalent (query for wrong tenant returns null, not someone else's data)
- At least one test that verifies the duplicate capability constraint returns a structured error

## Observability / Diagnostics

- Runtime signals: Service layer functions return `null` for not-found (never throws for expected absence); `returning()` on every mutation confirms affected row; duplicate capability caught and re-thrown as typed error
- Inspection surfaces: `tenantDb.update()` and `tenantDb.delete()` return the affected rows — 0 rows returned means the ID didn't exist for that tenant (404 detection); API routes return structured JSON errors with `{ error: string }` body
- Failure visibility: FK constraint violations on capability assignment surface as 400 with descriptive message; duplicate capability assignments surface as 409; missing `tenantId` surfaces as 401
- Redaction constraints: none (no secrets in this layer)

## Integration Closure

- Upstream surfaces consumed:
  - `@repo/db/schema` — `services`, `staff`, `staffCapabilities` table definitions
  - `@repo/db/client` — `Database` type, `getDb()` singleton, `createDb()` for tests
  - `@repo/db/tenant` — `tenantDb()` with `query()`, `insert()`, `whereEq()` (to be extended)
  - `apps/web/src/hooks.server.ts` — `handleTenant` middleware providing `event.locals.tenantId`
  - `packages/db/src/__tests__/setup.ts` — shared test DB lifecycle (`db`, `cleanDb`, `closeDb`)
- New wiring introduced in this slice:
  - `tenantDb` extended with `update()` and `delete()` — structural tenant enforcement for mutations
  - Service layer functions in `apps/web/src/lib/server/services/index.ts`
  - Staff layer functions in `apps/web/src/lib/server/staff/index.ts`
  - SvelteKit API routes under `apps/web/src/routes/api/services/` and `apps/web/src/routes/api/staff/`
  - zod4 validation schemas for request bodies
- What remains before the milestone is truly usable end-to-end:
  - S03: Studio hours, shifts, holidays API
  - S04: Scheduling engine and appointment API (depends on S02 + S03)
  - S05: Admin dashboard UI for services/staff (depends on S02 + S03)
  - S06: Admin dashboard for appointments/calendar (depends on S04 + S05)

## Tasks

- [x] **T01: Extend tenantDb with update/delete and write all integration test skeletons** `est:1h`
  - Why: Every downstream slice (S03–S06) needs tenant-scoped update/delete. Creating test skeletons first establishes the verification targets. Tests start failing — subsequent tasks make them pass.
  - Files: `packages/db/src/tenant.ts`, `packages/db/src/__tests__/tenant-update-delete.test.ts`, `packages/db/src/__tests__/service-layer.test.ts`, `packages/db/src/__tests__/staff-layer.test.ts`, `packages/db/src/__tests__/api-contract.test.ts`
  - Do: Add `update(table, id, data)` and `delete(table, id)` to `tenantDb` with tenant_id guard + `.returning()`. Write test skeletons for all four test files with real assertions (they import not-yet-created service/staff functions — expected to fail). The `tenant-update-delete.test.ts` tests should pass immediately since they test tenantDb directly.
  - Verify: `pnpm --filter @repo/db test -- tenant-update-delete` passes. Other test files exist but fail (import errors expected).
  - Done when: `tenantDb.update()` and `tenantDb.delete()` work correctly against PG with tenant scoping proven by test; all 4 test files exist with real assertions.

- [x] **T02: Implement service layer CRUD functions** `est:45m`
  - Why: Creates the service catalog data operations that S04 (scheduling) and S05 (admin UI) consume. Must work with tenant scoping, soft-delete, and proper `updatedAt` handling.
  - Files: `apps/web/src/lib/server/services/index.ts`, `packages/db/src/__tests__/service-layer.test.ts`
  - Do: Implement `createService()`, `getServices()`, `getServiceById()`, `updateService()`, `deactivateService()` as pure functions taking `db: Database` and `tenantId: string`. Use `tenantDb` for all operations. `getServices()` filters by `active: true` by default with optional `includeInactive` flag. `updateService()` explicitly sets `updatedAt`. `deactivateService()` sets `active: false` (soft-delete). Ensure `getServiceById()` returns `null` for wrong tenant (not throw). Export types for downstream consumption.
  - Verify: `pnpm --filter @repo/db test -- service-layer` — all service CRUD tests pass including tenant isolation.
  - Done when: All service-layer tests pass; functions are importable from `apps/web/src/lib/server/services/index.ts`.

- [x] **T03: Implement staff layer CRUD and capability management functions** `est:1h`
  - Why: Creates the staff management data operations that S04 (scheduling needs `getStaffForService`) and S05 (admin UI) consume. Capability management is the join-table logic linking staff to services.
  - Files: `apps/web/src/lib/server/staff/index.ts`, `packages/db/src/__tests__/staff-layer.test.ts`
  - Do: Implement `createStaff()`, `getStaff()`, `getStaffById()`, `updateStaff()`, `deactivateStaff()` — same patterns as service layer. Add `assignCapability(db, tenantId, staffId, serviceId)`, `removeCapability(db, tenantId, staffId, serviceId)`, `getCapabilitiesForStaff(db, tenantId, staffId)` (returns service details via join), `getStaffForService(db, tenantId, serviceId)` (returns staff who can do a service). Handle duplicate capability (catch unique constraint → throw typed error). Handle FK violations (invalid staffId/serviceId → throw typed error). Export types.
  - Verify: `pnpm --filter @repo/db test -- staff-layer` — all staff CRUD + capability tests pass including tenant isolation and error handling.
  - Done when: All staff-layer tests pass; functions are importable from `apps/web/src/lib/server/staff/index.ts`.

- [x] **T04: Add zod4 validation schemas and SvelteKit API routes for services and staff** `est:1h`
  - Why: Exposes the service layer over HTTP — establishes the API route pattern for all subsequent slices. zod4 validation ensures type-safe request handling. API routes are the contract surface consumed by S05/S06 admin dashboard.
  - Files: `apps/web/src/lib/server/validation/schemas.ts`, `apps/web/src/routes/api/services/+server.ts`, `apps/web/src/routes/api/services/[id]/+server.ts`, `apps/web/src/routes/api/staff/+server.ts`, `apps/web/src/routes/api/staff/[id]/+server.ts`, `apps/web/src/routes/api/staff/[id]/capabilities/+server.ts`
  - Do: (1) Add zod4 as dev dependency to apps/web. (2) Create validation schemas: `createServiceSchema`, `updateServiceSchema`, `createStaffSchema`, `updateStaffSchema`, `assignCapabilitySchema`. Use `z.uuid()` for ID validation. (3) Create API routes: `GET/POST /api/services`, `GET/PUT/DELETE /api/services/[id]`, `GET/POST /api/staff`, `GET/PUT/DELETE /api/staff/[id]`, `GET/POST/DELETE /api/staff/[id]/capabilities`. (4) Extract `tenantId` from `event.locals.tenantId` with 401 guard. (5) Validate request bodies with zod schemas, return 400 on failure. (6) Call service/staff layer functions. (7) Return proper status codes (201 created, 200 success, 404 not found, 409 conflict). (8) Wire `getDb()` in routes to get the DB instance.
  - Verify: `pnpm --filter @repo/db test -- api-contract` passes (contract shape tests). Manual curl test pattern documented for smoke-testing against running dev server (not required for CI).
  - Done when: All API routes respond correctly, zod validation rejects invalid input, and the api-contract test confirms return shapes match expectations.

## Files Likely Touched

- `packages/db/src/tenant.ts` — extend with `update()` and `delete()`
- `packages/db/src/index.ts` — may need to re-export new types
- `packages/db/src/__tests__/tenant-update-delete.test.ts` — new test file
- `packages/db/src/__tests__/service-layer.test.ts` — new test file
- `packages/db/src/__tests__/staff-layer.test.ts` — new test file
- `packages/db/src/__tests__/api-contract.test.ts` — new test file
- `apps/web/src/lib/server/services/index.ts` — new service layer
- `apps/web/src/lib/server/staff/index.ts` — new staff layer
- `apps/web/src/lib/server/validation/schemas.ts` — new zod4 validation schemas
- `apps/web/src/routes/api/services/+server.ts` — new API route
- `apps/web/src/routes/api/services/[id]/+server.ts` — new API route
- `apps/web/src/routes/api/staff/+server.ts` — new API route
- `apps/web/src/routes/api/staff/[id]/+server.ts` — new API route
- `apps/web/src/routes/api/staff/[id]/capabilities/+server.ts` — new API route
- `apps/web/package.json` — add zod4 dev dependency
