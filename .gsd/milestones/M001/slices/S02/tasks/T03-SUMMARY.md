---
id: T03
parent: S02
milestone: M001
provides:
  - "Staff CRUD functions: createStaff, getStaff, getStaffById, updateStaff, deactivateStaff"
  - "Capability management functions: assignCapability, removeCapability, getCapabilitiesForStaff, getStaffForService"
  - "Typed error classes: DuplicateCapabilityError (code: DUPLICATE_CAPABILITY), InvalidReferenceError (code: INVALID_REFERENCE)"
  - "TypeScript types: CreateStaffInput, UpdateStaffInput"
key_files:
  - apps/web/src/lib/server/staff/index.ts
key_decisions:
  - "removeCapability returns the deleted row or null (not boolean) — aligns with tenantDb.delete() pattern and provides caller with the removed data"
  - "getStaffForService filters active staff in-memory after Drizzle relational query — simpler than raw SQL join with compound WHERE"
  - "deactivateStaff explicitly does NOT remove capabilities — reactivation restores original state without needing re-assignment"
patterns_established:
  - "Staff layer follows identical pattern to service layer: pure functions accepting (db, tenantId, ...), tenant-scoped via tenantDb, null for not-found"
  - "Typed error classes with stable .code property for programmatic handling of constraint violations"
  - "Capability join queries use Drizzle relational API (db.query.*.findMany with 'with') for eager-loading related entities"
observability_surfaces:
  - "DuplicateCapabilityError.code === 'DUPLICATE_CAPABILITY' — programmatic detection of duplicate assignments"
  - "InvalidReferenceError.code === 'INVALID_REFERENCE' — programmatic detection of invalid FK references"
  - "All mutations return row or null — null signals not-found-for-tenant without throwing"
duration: 10m
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T03: Implement staff layer CRUD and capability management functions

**Created staff CRUD and capability management layer with typed errors, all 19 staff-layer + 3 api-contract tests passing.**

## What Happened

Created `apps/web/src/lib/server/staff/index.ts` with 9 exported functions following the same patterns as the service layer (T02). Staff CRUD functions (createStaff, getStaff, getStaffById, updateStaff, deactivateStaff) use `tenantDb` for tenant-scoped operations. Capability management functions (assignCapability, removeCapability, getCapabilitiesForStaff, getStaffForService) handle the staff↔service join table with proper constraint error handling. Two typed error classes (DuplicateCapabilityError, InvalidReferenceError) catch PostgreSQL constraint violations (23505, 23503) and rethrow with stable `.code` properties.

## Verification

- `pnpm --filter @repo/db test -- staff-layer` — **19/19 tests pass**: create, list, get, update, deactivate, assign capability, duplicate capability error, remove capability, list capabilities with service details, list staff for service, tenant isolation (staff + capabilities)
- `pnpm --filter @repo/db test -- api-contract` — **3/3 tests pass**: createService shape, createStaff shape, getCapabilitiesForStaff shape with joined service details
- Full suite: `pnpm --filter @repo/db test` — **80/80 tests pass** across 7 test files (no regressions)

### Slice-level verification status (intermediate task — not all expected to pass yet):
- ✅ `tenant-update-delete.test.ts` — 8 tests pass
- ✅ `service-layer.test.ts` — 12 tests pass
- ✅ `staff-layer.test.ts` — 19 tests pass
- ✅ `api-contract.test.ts` — 3 tests pass
- ⬜ API routes not yet created (T04)

## Diagnostics

- Check `assignCapability()` — throws `DuplicateCapabilityError` (code: `DUPLICATE_CAPABILITY`) on unique constraint violation
- Check `assignCapability()` — throws `InvalidReferenceError` (code: `INVALID_REFERENCE`) on FK violation
- All CRUD functions return `null` for not-found/wrong-tenant — no information leak, observable via null check
- `getCapabilitiesForStaff()` returns capability rows with nested `.service` object for full service details
- `getStaffForService()` returns only active staff — deactivated staff excluded automatically

## Deviations

- Plan specified `removeCapability` returns `boolean` — implemented as returning the deleted row or `null` instead, matching the `tenantDb.delete().returning()` pattern and test expectations (tests assert on the returned row's properties)

## Known Issues

None.

## Files Created/Modified

- `apps/web/src/lib/server/staff/index.ts` — new: staff CRUD + capability management layer with typed errors and TypeScript types
