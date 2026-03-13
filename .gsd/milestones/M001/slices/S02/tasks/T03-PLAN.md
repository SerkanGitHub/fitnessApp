---
estimated_steps: 4
estimated_files: 2
---

# T03: Implement staff layer CRUD and capability management functions

**Slice:** S02 — Service Catalog & Staff Management API
**Milestone:** M001

## Description

Create the staff layer in `apps/web/src/lib/server/staff/index.ts` with pure functions for staff CRUD and capability management. Same patterns as the service layer (T02): functions accept `db: Database` and `tenantId: string`, use `tenantDb` for all operations, soft-delete via `active: false`. Additionally handles the `staffCapabilities` join table — assignment, removal, and queries. Handles duplicate capability constraint gracefully (typed error). After implementation, the staff-layer and api-contract integration tests from T01 should pass.

## Steps

1. **Create `apps/web/src/lib/server/staff/index.ts` — staff CRUD:**
   - `createStaff(db, tenantId, data)` — inserts via `tenantDb.insert()`, returns created row.
   - `getStaff(db, tenantId, opts?: { includeInactive?: boolean })` — queries with `active = true` default filter. Returns array sorted by `sortOrder`.
   - `getStaffById(db, tenantId, id)` — returns single row or `null`. Tenant-scoped.
   - `updateStaff(db, tenantId, id, data)` — uses `tenantDb.update()`, includes `updatedAt: new Date()`. Returns updated row or `null`.
   - `deactivateStaff(db, tenantId, id)` — sets `active: false`. Does NOT remove capabilities (so reactivation restores original state).

2. **Add capability management functions:**
   - `assignCapability(db, tenantId, staffId, serviceId)` — inserts into `staffCapabilities` via `tenantDb.insert()`. Catches unique constraint violation (duplicate) and throws a typed `DuplicateCapabilityError`. Catches FK violation (invalid staffId/serviceId) and throws typed `InvalidReferenceError`.
   - `removeCapability(db, tenantId, staffId, serviceId)` — deletes from `staffCapabilities` using raw Drizzle with tenant+staff+service triple match. Returns `true` if deleted, `false` if not found.
   - `getCapabilitiesForStaff(db, tenantId, staffId)` — queries `staffCapabilities` joined with `services` to return service details. Uses `db.query.staffCapabilities.findMany({ with: { service: true }, where: ... })` or manual join.
   - `getStaffForService(db, tenantId, serviceId)` — queries `staffCapabilities` joined with `staff` to return staff who can perform a service. Filters to active staff only.

3. **Define error types and TypeScript types:**
   - `DuplicateCapabilityError` extends `Error` with `code: 'DUPLICATE_CAPABILITY'`
   - `InvalidReferenceError` extends `Error` with `code: 'INVALID_REFERENCE'`
   - `CreateStaffInput`, `UpdateStaffInput` types
   - Export all types for downstream consumption

4. **Run staff-layer and api-contract tests and fix until green:**
   - Run `pnpm --filter @repo/db test -- staff-layer`
   - Run `pnpm --filter @repo/db test -- api-contract`
   - Debug any failures, fix implementation
   - Ensure all tests pass including tenant isolation and error handling assertions

## Must-Haves

- [ ] Staff CRUD follows same patterns as service layer (tenant-scoped, soft-delete, updatedAt)
- [ ] `assignCapability` catches unique constraint → throws `DuplicateCapabilityError`
- [ ] `removeCapability` returns boolean (not throw on not-found)
- [ ] `getCapabilitiesForStaff` returns service details (name, duration, price) not just IDs
- [ ] `getStaffForService` filters to active staff only
- [ ] `deactivateStaff` preserves capability assignments
- [ ] All staff-layer integration tests pass
- [ ] All api-contract tests pass (return shapes verified)

## Verification

- `pnpm --filter @repo/db test -- staff-layer` — all tests pass
- `pnpm --filter @repo/db test -- api-contract` — all tests pass
- Tests cover: create, list, get, update, deactivate, assign capability, duplicate capability error, remove capability, list capabilities with service details, list staff for service, tenant isolation

## Observability Impact

- Signals added/changed: Typed error classes (`DuplicateCapabilityError`, `InvalidReferenceError`) with stable `.code` property for programmatic handling
- How a future agent inspects this: Catch errors and check `.code` property; check `getCapabilitiesForStaff` to see what a staff member can do
- Failure state exposed: Duplicate capability → `DuplicateCapabilityError` with code; invalid FK reference → `InvalidReferenceError` with code

## Inputs

- `packages/db/src/tenant.ts` — tenantDb with update/delete (from T01)
- `packages/db/src/schema/staff.ts` — staff + staffCapabilities tables
- `packages/db/src/schema/relations.ts` — Drizzle relations for eager loading
- `packages/db/src/__tests__/staff-layer.test.ts` — test file with assertions (from T01)
- `packages/db/src/__tests__/api-contract.test.ts` — contract shape tests (from T01)
- `apps/web/src/lib/server/services/index.ts` — service layer (from T02, needed to create test services for capability tests)

## Expected Output

- `apps/web/src/lib/server/staff/index.ts` — complete staff CRUD + capability management with types and error classes
- `packages/db/src/__tests__/staff-layer.test.ts` — all tests passing (green)
- `packages/db/src/__tests__/api-contract.test.ts` — all tests passing (green)
