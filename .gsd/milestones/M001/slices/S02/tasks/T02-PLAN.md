---
estimated_steps: 4
estimated_files: 2
---

# T02: Implement service layer CRUD functions

**Slice:** S02 — Service Catalog & Staff Management API
**Milestone:** M001

## Description

Create the service layer in `apps/web/src/lib/server/services/index.ts` with pure functions for service CRUD. Functions accept `db: Database` and `tenantId: string` for testability — no SvelteKit dependency. Use `tenantDb` for all operations. Handle soft-delete via `active: false`. Explicitly set `updatedAt` on mutations. After implementation, the service-layer integration tests from T01 should pass.

## Steps

1. **Create `apps/web/src/lib/server/services/index.ts`:**
   - `createService(db, tenantId, data)` — validates required fields (name, durationMinutes, price), inserts via `tenantDb.insert()`, returns the created row.
   - `getServices(db, tenantId, opts?: { includeInactive?: boolean })` — queries via `tenantDb.query()`, filters `active = true` by default. Returns array sorted by `sortOrder`.
   - `getServiceById(db, tenantId, id)` — queries by ID with tenant scoping. Returns single row or `null`. Uses `tenantDb.query()` with additional `eq(services.id, id)` condition, takes first result.
   - `updateService(db, tenantId, id, data)` — uses `tenantDb.update()`. Explicitly includes `updatedAt: new Date()` in the data. Returns updated row or `null` (if not found / wrong tenant).
   - `deactivateService(db, tenantId, id)` — calls `updateService` with `{ active: false }`. Soft-delete — preserves data for capability references and historical appointments.

2. **Define TypeScript types:**
   - `CreateServiceInput` — `{ name: string; description?: string; durationMinutes: number; price: number; currency?: string; sortOrder?: number }`
   - `UpdateServiceInput` — `Partial<CreateServiceInput>`
   - Export all types for downstream consumption.

3. **Configure path resolution** so that test files in `packages/db` can import from `apps/web/src/lib/server/services/index.ts`. Add a vitest alias or use relative imports in tests. Simplest approach: use relative path imports in test files (`../../../../apps/web/src/lib/server/services/index.ts`).

4. **Run service-layer tests and fix until green:**
   - Run `pnpm --filter @repo/db test -- service-layer`
   - Debug any failures, fix the service layer implementation
   - Ensure all tests pass including tenant isolation assertions

## Must-Haves

- [ ] `createService` inserts with tenant scoping and returns created row with all fields
- [ ] `getServices` returns only active services by default, respects `includeInactive` flag
- [ ] `getServiceById` returns `null` for wrong tenant (not someone else's data)
- [ ] `updateService` sets `updatedAt` explicitly and returns `null` for wrong tenant
- [ ] `deactivateService` sets `active: false` (soft-delete, not hard delete)
- [ ] All service-layer integration tests pass

## Verification

- `pnpm --filter @repo/db test -- service-layer` — all tests pass
- Tests cover: create, list active, list all, get by ID, get by wrong tenant, update, update wrong tenant, deactivate, tenant isolation

## Observability Impact

- Signals added/changed: Each function returns `null` on not-found (vs throwing), making absence detectable by callers without try/catch
- How a future agent inspects this: Call `getServiceById(db, tenantId, id)` — null means not found; call `getServices(db, tenantId, { includeInactive: true })` to see deactivated services
- Failure state exposed: None (pure data layer — no runtime state)

## Inputs

- `packages/db/src/tenant.ts` — tenantDb with query/insert/update/delete (from T01)
- `packages/db/src/schema/services.ts` — services table definition
- `packages/db/src/__tests__/service-layer.test.ts` — test file with assertions (from T01)
- `packages/db/src/__tests__/setup.ts` — shared test DB lifecycle

## Expected Output

- `apps/web/src/lib/server/services/index.ts` — complete service CRUD functions with types
- `packages/db/src/__tests__/service-layer.test.ts` — all tests passing (green)
