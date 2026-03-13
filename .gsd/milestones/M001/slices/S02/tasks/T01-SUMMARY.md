---
id: T01
parent: S02
milestone: M001
provides:
  - tenantDb.update() — tenant-scoped row update with .returning()
  - tenantDb.delete() — tenant-scoped row delete with .returning()
  - TenantTableWithId type for tables with both tenantId and id columns
  - Integration test skeletons for service-layer, staff-layer, and api-contract
key_files:
  - packages/db/src/tenant.ts
  - packages/db/src/__tests__/tenant-update-delete.test.ts
  - packages/db/src/__tests__/service-layer.test.ts
  - packages/db/src/__tests__/staff-layer.test.ts
  - packages/db/src/__tests__/api-contract.test.ts
key_decisions:
  - "update() and delete() return the affected rows array (empty = not found for tenant), matching insert() pattern — no special error types needed for 404 detection"
  - "TenantTableWithId type extends TenantTable with `id` column constraint, keeping TenantTable unchanged for query/insert that don't need id"
patterns_established:
  - "Cross-tenant mutations return empty array (not error) — secure by design, observable via .length check"
  - "Test skeletons import from not-yet-created modules and fail with import errors — subsequent tasks make them pass incrementally"
observability_surfaces:
  - "tenantDb.update() returns affected rows — 0 rows = ID doesn't exist for this tenant (404 signal)"
  - "tenantDb.delete() returns deleted rows — 0 rows = ID doesn't exist for this tenant (404 signal)"
duration: 15m
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T01: Extend tenantDb with update/delete and write all integration test skeletons

**Extended `tenantDb` with `update()` and `delete()` methods enforcing tenant_id scoping, and created 4 integration test files with real assertions.**

## What Happened

Added two new methods to `tenantDb()` in `packages/db/src/tenant.ts`:

- `update(table, id, data)` — runs `db.update(table).set(data).where(and(eq(table.tenantId, tenantId), eq(table.id, id))).returning()`. Returns array of affected rows; empty array means the row doesn't exist for this tenant.
- `delete(table, id)` — runs `db.delete(table).where(and(eq(table.tenantId, tenantId), eq(table.id, id))).returning()`. Same return semantics.

Both methods use a new `TenantTableWithId` type that extends `TenantTable` to require an `id` column.

Created 4 test files:
1. `tenant-update-delete.test.ts` — 8 tests proving update/delete work with tenant scoping. All pass.
2. `service-layer.test.ts` — Full test suite for service CRUD (create, getServices, getServiceById, updateService, deactivateService, tenant isolation). Fails with import error — expected until T02.
3. `staff-layer.test.ts` — Full test suite for staff CRUD + capability management (create, get, update, deactivate, assignCapability, removeCapability, getCapabilitiesForStaff, getStaffForService, duplicate capability error, tenant isolation). Fails with import error — expected until T03.
4. `api-contract.test.ts` — Contract shape tests verifying createService, createStaff, and getCapabilitiesForStaff return objects with all expected fields. Fails with import error — expected until T02/T03.

## Verification

- `pnpm --filter @repo/db test -- tenant-update-delete` — **8/8 tests pass** ✅
- All 4 existing S01 test files continue to pass (46 total tests) ✅
- `ls packages/db/src/__tests__/{service-layer,staff-layer,api-contract}.test.ts` — all 3 files exist ✅
- Service-layer, staff-layer, and api-contract tests fail with import errors (expected — modules don't exist yet) ✅

### Slice-level verification status:
- ✅ `tenant-update-delete.test.ts` — passes (8 tests)
- ❌ `service-layer.test.ts` — fails with import error (expected, T02 will fix)
- ❌ `staff-layer.test.ts` — fails with import error (expected, T03 will fix)
- ❌ `api-contract.test.ts` — fails with import error (expected, T02/T03 will fix)

## Diagnostics

- Check `tenantDb.update()` return: empty array means the ID didn't exist for that tenant (404 detection)
- Check `tenantDb.delete()` return: empty array means the ID didn't exist for that tenant (404 detection)
- Cross-tenant mutations silently return empty array — no error leak, no throw

## Deviations

None.

## Known Issues

None.

## Files Created/Modified

- `packages/db/src/tenant.ts` — Added `TenantTableWithId` type, `update()` and `delete()` methods
- `packages/db/src/__tests__/tenant-update-delete.test.ts` — New: 8 integration tests for update/delete tenant scoping
- `packages/db/src/__tests__/service-layer.test.ts` — New: Service CRUD test skeleton with real assertions (fails until T02)
- `packages/db/src/__tests__/staff-layer.test.ts` — New: Staff CRUD + capability test skeleton with real assertions (fails until T03)
- `packages/db/src/__tests__/api-contract.test.ts` — New: Contract shape tests (fails until T02/T03)
