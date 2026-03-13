---
estimated_steps: 5
estimated_files: 8
---

# T04: Add zod4 validation schemas and SvelteKit API routes for services and staff

**Slice:** S02 — Service Catalog & Staff Management API
**Milestone:** M001

## Description

Create the HTTP layer: zod4 validation schemas for all request bodies, and SvelteKit `+server.ts` API routes that wire together validation → tenant extraction → service/staff layer calls → JSON responses with proper status codes. This establishes the API route pattern for all subsequent slices (S03, S04, S06). Also installs zod4 in the web package.

## Steps

1. **Install zod4 in `apps/web`:**
   - `pnpm add -D zod@4 --filter web`

2. **Create `apps/web/src/lib/server/validation/schemas.ts`:**
   - `createServiceSchema` — `z.object({ name: z.string().min(1), description: z.string().optional(), durationMinutes: z.int().min(1), price: z.int().min(0), currency: z.string().optional(), sortOrder: z.int().optional() })`
   - `updateServiceSchema` — `createServiceSchema.partial()` (all fields optional)
   - `createStaffSchema` — `z.object({ name: z.string().min(1), email: z.email().optional(), phone: z.string().optional(), sortOrder: z.int().optional() })`
   - `updateStaffSchema` — `createStaffSchema.partial()`
   - `assignCapabilitySchema` — `z.object({ serviceId: z.uuid() })`
   - `uuidParamSchema` — `z.uuid()` (for validating path params)
   - Use zod4 syntax throughout (e.g., `z.uuid()`, `z.int()`, `z.email()`)

3. **Create a shared API helper `apps/web/src/lib/server/api/utils.ts`:**
   - `requireTenantId(event)` — extracts `event.locals.tenantId`, returns 401 Response if missing
   - `validateBody(request, schema)` — parses JSON body with zod schema, returns 400 Response on failure with `{ error: string }` body
   - `validateUuid(id)` — validates a string is a valid UUID, returns 400 Response on failure
   - `notFound()` — returns 404 Response with `{ error: 'Not found' }`
   - `conflict(message)` — returns 409 Response with `{ error: message }`

4. **Create SvelteKit API routes:**
   - `apps/web/src/routes/api/services/+server.ts`:
     - `GET` — list services (query param `?all=true` for including inactive). Returns `{ data: Service[] }`.
     - `POST` — create service. Validates body with `createServiceSchema`. Returns 201 with `{ data: Service }`.
   - `apps/web/src/routes/api/services/[id]/+server.ts`:
     - `GET` — get service by ID. Validates UUID. Returns `{ data: Service }` or 404.
     - `PUT` — update service. Validates UUID + body. Returns `{ data: Service }` or 404.
     - `DELETE` — deactivate service (soft-delete). Validates UUID. Returns `{ data: Service }` or 404.
   - `apps/web/src/routes/api/staff/+server.ts`:
     - `GET` — list staff. Returns `{ data: Staff[] }`.
     - `POST` — create staff. Returns 201 with `{ data: Staff }`.
   - `apps/web/src/routes/api/staff/[id]/+server.ts`:
     - `GET` — get staff by ID. Returns `{ data: Staff }` or 404.
     - `PUT` — update staff. Returns `{ data: Staff }` or 404.
     - `DELETE` — deactivate staff. Returns `{ data: Staff }` or 404.
   - `apps/web/src/routes/api/staff/[id]/capabilities/+server.ts`:
     - `GET` — list capabilities for staff member. Returns `{ data: Capability[] }`.
     - `POST` — assign capability. Validates body with `assignCapabilitySchema`. Catches `DuplicateCapabilityError` → 409. Returns 201.
     - `DELETE` — remove capability. Expects `{ serviceId: uuid }` body. Returns 200 or 404.
   - All routes: use `getDb()` for DB instance, `json()` from `@sveltejs/kit` for responses.

5. **Verify the full test suite passes:**
   - Run `pnpm --filter @repo/db test` — all four test files pass (tenant-update-delete, service-layer, staff-layer, api-contract)
   - Verify API route files exist and have correct exports by checking SvelteKit's type generation (`pnpm --filter web check` or just verify file structure)

## Must-Haves

- [ ] zod4 installed in apps/web
- [ ] All validation schemas created with zod4 syntax (`z.uuid()`, `z.int()`, `z.email()`)
- [ ] Shared API utility for tenant extraction (401), body validation (400), UUID validation (400), not-found (404), conflict (409)
- [ ] Service API routes: `GET/POST /api/services`, `GET/PUT/DELETE /api/services/[id]`
- [ ] Staff API routes: `GET/POST /api/staff`, `GET/PUT/DELETE /api/staff/[id]`, `GET/POST/DELETE /api/staff/[id]/capabilities`
- [ ] `DuplicateCapabilityError` caught and returned as 409
- [ ] Missing `tenantId` returns 401 (not 500)
- [ ] All integration tests still pass

## Verification

- `pnpm --filter @repo/db test` — all tests pass (full suite including T01–T03 tests)
- `ls apps/web/src/routes/api/services/+server.ts apps/web/src/routes/api/services/\[id\]/+server.ts apps/web/src/routes/api/staff/+server.ts apps/web/src/routes/api/staff/\[id\]/+server.ts apps/web/src/routes/api/staff/\[id\]/capabilities/+server.ts` — all route files exist
- `pnpm --filter web check` passes (or at minimum, no type errors in the new API routes)

## Observability Impact

- Signals added/changed: Structured JSON error responses with `{ error: string }` body on every failure path (400, 401, 404, 409); proper HTTP status codes for programmatic consumption
- How a future agent inspects this: Check response status code + parse JSON error body; 401 = missing tenant, 400 = validation failure (error message includes which field), 404 = not found, 409 = duplicate
- Failure state exposed: Every error path returns structured JSON — no 500s for expected failures

## Inputs

- `apps/web/src/lib/server/services/index.ts` — service layer (from T02)
- `apps/web/src/lib/server/staff/index.ts` — staff layer (from T03)
- `apps/web/src/hooks.server.ts` — tenant middleware providing `event.locals.tenantId`
- `packages/db/src/client.ts` — `getDb()` singleton

## Expected Output

- `apps/web/package.json` — zod4 added as dev dependency
- `apps/web/src/lib/server/validation/schemas.ts` — all zod4 validation schemas
- `apps/web/src/lib/server/api/utils.ts` — shared API response utilities
- `apps/web/src/routes/api/services/+server.ts` — service list/create route
- `apps/web/src/routes/api/services/[id]/+server.ts` — service get/update/delete route
- `apps/web/src/routes/api/staff/+server.ts` — staff list/create route
- `apps/web/src/routes/api/staff/[id]/+server.ts` — staff get/update/delete route
- `apps/web/src/routes/api/staff/[id]/capabilities/+server.ts` — capability management route
