---
estimated_steps: 5
estimated_files: 5
---

# T01: Extend tenantDb with update/delete and write all integration test skeletons

**Slice:** S02 — Service Catalog & Staff Management API
**Milestone:** M001

## Description

Extend the `tenantDb()` wrapper with `update(table, id, data)` and `delete(table, id)` helpers that structurally enforce `AND tenant_id = tenantId` on every mutation. This is a foundational change benefiting S02–S06. Then create all four integration test files with real assertions: tenant-update-delete tests should pass immediately; service-layer and staff-layer tests will initially fail (import errors) since the service functions don't exist yet; api-contract tests will also fail initially.

## Steps

1. **Extend `tenantDb` in `packages/db/src/tenant.ts`:**
   - Add `update<T>(table, id, data)` — runs `db.update(table).set(data).where(and(eq(table.tenantId, tenantId), eq(table.id, id))).returning()`. Return type is the array of affected rows (empty array = not found for this tenant).
   - Add `delete<T>(table, id)` — runs `db.delete(table).where(and(eq(table.tenantId, tenantId), eq(table.id, id))).returning()`. Same return semantics.
   - Both methods require the table to have both `tenantId` and `id` columns (extend the `TenantTable` type or add a new `TenantTableWithId` type).

2. **Write `packages/db/src/__tests__/tenant-update-delete.test.ts`:**
   - Test `tenantDb.update()`: create a service in tenant A, update it via tenantDb(A) — verify returned row has new values. Try to update same service via tenantDb(B) — verify empty array returned (cross-tenant blocked). Verify `updatedAt` propagation works when explicitly passed.
   - Test `tenantDb.delete()`: create a service in tenant A, delete via tenantDb(A) — verify returned deleted row. Try to delete a service from tenant A via tenantDb(B) — verify empty array (cross-tenant blocked). Verify actually deleted (re-query returns empty).

3. **Write `packages/db/src/__tests__/service-layer.test.ts`:**
   - Import from `apps/web/src/lib/server/services/index.ts` (will fail until T02). Write full test suite: createService, getServices (active only + all), getServiceById (found + not found + wrong tenant), updateService (success + wrong tenant), deactivateService (sets active=false + wrong tenant), tenant isolation (two tenants see only their own services).

4. **Write `packages/db/src/__tests__/staff-layer.test.ts`:**
   - Import from `apps/web/src/lib/server/staff/index.ts` (will fail until T03). Write full test suite: createStaff, getStaff, getStaffById, updateStaff, deactivateStaff, assignCapability (success + duplicate → error), removeCapability, getCapabilitiesForStaff, getStaffForService, tenant isolation for all operations.

5. **Write `packages/db/src/__tests__/api-contract.test.ts`:**
   - Import service and staff functions. Verify return shapes: createService returns object with all expected fields (id, name, tenantId, durationMinutes, price, currency, active, sortOrder, createdAt, updatedAt). createStaff returns object with expected fields. getCapabilitiesForStaff returns array with service details attached.

## Must-Haves

- [ ] `tenantDb.update()` enforces tenant_id in WHERE clause and returns affected rows
- [ ] `tenantDb.delete()` enforces tenant_id in WHERE clause and returns deleted rows
- [ ] Cross-tenant update/delete returns empty array (not error)
- [ ] All four test files created with real, specific assertions
- [ ] `tenant-update-delete.test.ts` passes against real PostgreSQL

## Verification

- `pnpm --filter @repo/db test -- tenant-update-delete` — all tests pass
- `ls packages/db/src/__tests__/service-layer.test.ts packages/db/src/__tests__/staff-layer.test.ts packages/db/src/__tests__/api-contract.test.ts` — all files exist
- Service-layer and staff-layer tests may fail with import errors (expected — functions don't exist yet)

## Observability Impact

- Signals added/changed: `tenantDb.update()` and `tenantDb.delete()` return affected rows — 0 rows = not found for tenant (observable signal for 404 detection)
- How a future agent inspects this: Check the `.returning()` array length from any update/delete call
- Failure state exposed: Cross-tenant mutations silently return empty array (secure by design — no error leak)

## Inputs

- `packages/db/src/tenant.ts` — current tenantDb with query/insert/whereEq
- `packages/db/src/__tests__/setup.ts` — shared test DB lifecycle
- `packages/db/src/schema/services.ts` — service table definition
- `packages/db/src/schema/staff.ts` — staff + staffCapabilities table definitions

## Expected Output

- `packages/db/src/tenant.ts` — extended with `update()` and `delete()` methods
- `packages/db/src/__tests__/tenant-update-delete.test.ts` — passing tests for update/delete tenant scoping
- `packages/db/src/__tests__/service-layer.test.ts` — test skeleton with assertions (failing, expected)
- `packages/db/src/__tests__/staff-layer.test.ts` — test skeleton with assertions (failing, expected)
- `packages/db/src/__tests__/api-contract.test.ts` — test skeleton with assertions (failing, expected)
