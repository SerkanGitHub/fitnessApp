---
id: T02
parent: S02
milestone: M001
provides:
  - "Service CRUD functions: createService, getServices, getServiceById, updateService, deactivateService"
  - "TypeScript types: CreateServiceInput, UpdateServiceInput, ServiceRow"
key_files:
  - apps/web/src/lib/server/services/index.ts
key_decisions:
  - "deactivateService calls tenantDb.update directly (not updateService wrapper) for explicit control over updatedAt"
patterns_established:
  - "Service layer functions are pure: accept (db, tenantId, ...) — no SvelteKit dependency, directly testable against PG"
  - "Not-found returns null (not throw) — callers detect absence via null check, not try/catch"
  - "getServices filters active=true by default; includeInactive opt-in flag for admin views"
observability_surfaces:
  - "createService returns full row including generated id, timestamps — confirms successful insert"
  - "updateService/deactivateService return null when row not found for tenant — observable 404 signal"
  - "getServices with includeInactive:true shows soft-deleted services — inspection surface for debugging"
duration: 10m
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T02: Implement service layer CRUD functions

**Service CRUD layer created with 5 pure functions, all 12 integration tests passing including tenant isolation.**

## What Happened

The service layer at `apps/web/src/lib/server/services/index.ts` was already scaffolded during T01 with a complete implementation. This task verified the implementation against the must-haves, confirmed all 12 service-layer integration tests pass, and fixed incorrect import paths in `api-contract.test.ts` and `staff-layer.test.ts` (both had 5 levels of `../` instead of the correct 4).

Functions implemented:
- `createService(db, tenantId, data)` — inserts via `tenantDb.insert()`, returns created row
- `getServices(db, tenantId, opts?)` — filters `active=true` by default, sorted by `sortOrder`
- `getServiceById(db, tenantId, id)` — returns row or `null` for wrong tenant
- `updateService(db, tenantId, id, data)` — sets `updatedAt: new Date()`, returns row or `null`
- `deactivateService(db, tenantId, id)` — sets `active: false` + `updatedAt`, returns row or `null`

## Verification

- `pnpm --filter @repo/db test -- service-layer` — **12 tests pass** across 5 describe blocks:
  - `createService`: creates with all fields, optional description
  - `getServices`: active-only default, includeInactive flag
  - `getServiceById`: found, non-existent id, wrong tenant returns null
  - `updateService`: updates and returns row, wrong tenant returns null
  - `deactivateService`: sets active=false, wrong tenant returns null
  - `tenant isolation`: tenant A and B see only their own services

### Slice-level verification status (intermediate — T02 of 4):
- ✅ `tenant-update-delete.test.ts` — 8 tests pass
- ✅ `service-layer.test.ts` — 12 tests pass
- ❌ `staff-layer.test.ts` — import error (staff/index not created yet, T03 scope)
- ❌ `api-contract.test.ts` — import error (staff/index not created yet, T03 scope)

## Diagnostics

- Call `getServiceById(db, tenantId, id)` — `null` means not found for that tenant
- Call `getServices(db, tenantId, { includeInactive: true })` — shows deactivated services
- `updateService` / `deactivateService` returning `null` means the ID didn't exist for that tenant

## Deviations

- Fixed import paths in `api-contract.test.ts` and `staff-layer.test.ts`: changed from 5 levels of `../` to the correct 4 levels. The previous paths were wrong (`../../../../../apps/web/...` → `../../../../apps/web/...`).

## Known Issues

None.

## Files Created/Modified

- `apps/web/src/lib/server/services/index.ts` — verified existing implementation (no changes needed)
- `packages/db/src/__tests__/api-contract.test.ts` — fixed import paths (5→4 levels of `../`)
- `packages/db/src/__tests__/staff-layer.test.ts` — fixed import path (5→4 levels of `../`)
