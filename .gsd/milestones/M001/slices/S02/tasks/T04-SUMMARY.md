---
id: T04
parent: S02
milestone: M001
provides:
  - "Zod4 validation schemas: createServiceSchema, updateServiceSchema, createStaffSchema, updateStaffSchema, assignCapabilitySchema, uuidParamSchema"
  - "Shared API utilities: requireTenantId (401), validateBody (400), validateUuid (400), notFound (404), conflict (409)"
  - "SvelteKit API routes: GET/POST /api/services, GET/PUT/DELETE /api/services/[id], GET/POST /api/staff, GET/PUT/DELETE /api/staff/[id], GET/POST/DELETE /api/staff/[id]/capabilities"
key_files:
  - apps/web/src/lib/server/validation/schemas.ts
  - apps/web/src/lib/server/api/utils.ts
  - apps/web/src/routes/api/services/+server.ts
  - apps/web/src/routes/api/services/[id]/+server.ts
  - apps/web/src/routes/api/staff/+server.ts
  - apps/web/src/routes/api/staff/[id]/+server.ts
  - apps/web/src/routes/api/staff/[id]/capabilities/+server.ts
key_decisions:
  - "API utilities use result-tuple pattern [value, null] | [null, Response] for early-return ergonomics — avoids try/catch in every route handler"
  - "validateBody returns first issue only with path prefix for concise error messages"
  - "InvalidReferenceError on capability assignment returns 400 (not 409) — it's a bad input, not a conflict"
patterns_established:
  - "Route handler pattern: extract tenant → validate params → validate body → call service layer → return JSON. All 11 handlers follow this exact sequence."
  - "Error response shape: always { error: string } with appropriate HTTP status code (400/401/404/409)"
  - "Result-tuple pattern in utils avoids nested try/catch — `const [val, err] = fn(); if (err) return err;`"
observability_surfaces:
  - "Every API error path returns structured JSON { error: string } — 401 for missing tenant, 400 for validation/invalid-reference, 404 for not-found, 409 for duplicate capability"
  - "DuplicateCapabilityError caught and mapped to 409; InvalidReferenceError caught and mapped to 400; unexpected errors re-thrown for SvelteKit's default 500 handler"
duration: ~10min
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T04: Add zod4 validation schemas and SvelteKit API routes for services and staff

**Created the complete HTTP API layer: zod4 validation schemas, shared API utilities with result-tuple pattern, and 11 SvelteKit route handlers covering services CRUD, staff CRUD, and capability management.**

## What Happened

1. Installed zod4 (`zod@^4.3.6`) in `apps/web` as a runtime dependency.

2. Created `apps/web/src/lib/server/validation/schemas.ts` with 6 zod4 schemas using native zod4 syntax (`z.uuid()`, `z.int()`, `z.email()`): `createServiceSchema`, `updateServiceSchema` (partial of create), `createStaffSchema`, `updateStaffSchema` (partial of create), `assignCapabilitySchema`, and `uuidParamSchema`.

3. Created `apps/web/src/lib/server/api/utils.ts` with 5 shared utilities: `requireTenantId` (401), `validateBody` (400), `validateUuid` (400), `notFound` (404), `conflict` (409). All use a result-tuple pattern `[value, null] | [null, Response]` that enables clean early-return in handlers without try/catch.

4. Created 5 SvelteKit `+server.ts` route files with 11 total HTTP handlers:
   - `GET/POST /api/services` — list (with `?all=true` for inactive) and create
   - `GET/PUT/DELETE /api/services/[id]` — get, update, soft-delete
   - `GET/POST /api/staff` — list and create
   - `GET/PUT/DELETE /api/staff/[id]` — get, update, soft-delete
   - `GET/POST/DELETE /api/staff/[id]/capabilities` — list, assign (with 409 duplicate handling), remove

## Verification

- `pnpm --filter @repo/db test` — **80 tests passing** across 7 test files (all T01–T03 tests intact)
- `ls` confirms all 5 route files exist at expected paths
- `pnpm --filter web check` — 3 errors, all pre-existing (drizzle-orm type resolution in `services/index.ts`, `staff/index.ts`, and a generic type issue in `tenant.ts`). Zero errors in new T04 files.

### Slice-level verification status:
- [x] `pnpm --filter @repo/db test` — all 80 tests pass
- [x] All 5 route files exist
- [x] `pnpm --filter web check` — no new type errors (3 pre-existing)

## Diagnostics

- **401**: Any request missing `x-tenant-id` header → `{ error: "Missing tenant ID" }`
- **400 validation**: Invalid JSON body or schema violation → `{ error: "<path>: <message>" }` (e.g. `"name: String must contain at least 1 character(s)"`)
- **400 UUID**: Invalid UUID in path → `{ error: "Invalid UUID" }`
- **400 reference**: FK violation on capability assign → `{ error: "Invalid reference: <detail>" }`
- **404**: Entity not found for tenant → `{ error: "Not found" }`
- **409**: Duplicate capability → `{ error: "Staff <id> already has capability for service <id>" }`
- Unexpected errors re-thrown for SvelteKit's default 500 handler

## Deviations

- `InvalidReferenceError` on capability assignment mapped to 400 instead of a separate status code — it represents invalid input (non-existent FK), not a conflict.
- zod installed as runtime dependency (not devDependency) since it's used in production API routes.

## Known Issues

- 3 pre-existing type errors in `pnpm --filter web check`: `drizzle-orm` module resolution in `services/index.ts` and `staff/index.ts`, and a Drizzle generic type issue in `tenant.ts`. These existed before T04 and are not caused by this task's changes.

## Files Created/Modified

- `apps/web/package.json` — added `zod@^4.3.6` dependency
- `apps/web/src/lib/server/validation/schemas.ts` — zod4 validation schemas for services, staff, capabilities, and UUID params
- `apps/web/src/lib/server/api/utils.ts` — shared API utilities (tenant extraction, body validation, UUID validation, error responses)
- `apps/web/src/routes/api/services/+server.ts` — service list/create route handlers
- `apps/web/src/routes/api/services/[id]/+server.ts` — service get/update/delete route handlers
- `apps/web/src/routes/api/staff/+server.ts` — staff list/create route handlers
- `apps/web/src/routes/api/staff/[id]/+server.ts` — staff get/update/delete route handlers
- `apps/web/src/routes/api/staff/[id]/capabilities/+server.ts` — capability list/assign/remove route handlers
