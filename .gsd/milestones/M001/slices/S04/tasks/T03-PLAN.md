---
estimated_steps: 5
estimated_files: 7
---

# T03: Validation schemas and API routes for availability and appointments

**Slice:** S04 — Scheduling Engine & Appointment API
**Milestone:** M001

## Description

Expose the scheduling engine and appointment CRUD via SvelteKit API routes, following the established tuple-validation pattern from S02/S03. This wires the service layer from T01-T02 into HTTP endpoints that S06's admin calendar dashboard will consume.

Routes:
- `GET /api/availability?date=&serviceId=&staffId=` — available slots
- `GET /api/appointments?from=&to=` — list appointments
- `POST /api/appointments` — create appointment (409 on conflict)
- `POST /api/appointments/[id]/reschedule` — reschedule
- `DELETE /api/appointments/[id]` — cancel

Each route uses `requireTenantId()`, `validateBody()`/`validateUuid()`, and follows the linear sequence: tenant → params → body → service call → response.

## Steps

1. Add zod4 validation schemas to `apps/web/src/lib/server/validation/schemas.ts`:
   - `createAppointmentSchema`: `{ staffId: z.uuid(), serviceId: z.uuid(), customerName: z.string().min(1), customerPhone: z.string().optional(), startTime: z.string(), endTime: z.string(), bufferMinutes: z.int().min(0).optional(), isWalkIn: z.boolean().optional(), notes: z.string().optional() }`
   - `rescheduleAppointmentSchema`: `{ startTime: z.string(), endTime: z.string(), staffId: z.uuid().optional() }`
   - `availabilityQuerySchema`: `{ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), serviceId: z.uuid().optional(), staffId: z.uuid().optional() }`

2. Create `apps/web/src/routes/api/availability/+server.ts`:
   - `GET` handler: extract tenant, parse query params with `availabilityQuerySchema`, call `getAvailableSlots()`, return `{ data: slots }`
   - Default service duration (30 min) if no `serviceId` — or require `serviceId` and look up duration

3. Create `apps/web/src/routes/api/appointments/+server.ts`:
   - `GET` handler: extract tenant, parse `from`/`to` query params, call `getAppointments()`, return `{ data: appointments }`
   - `POST` handler: extract tenant, validate body with `createAppointmentSchema`, call `createAppointment()`, catch `SlotConflictError` → return `conflict()` (409), return 201 with `{ data: appointment }`

4. Create `apps/web/src/routes/api/appointments/[id]/+server.ts`:
   - `DELETE` handler: extract tenant, validate UUID param, call `cancelAppointment()`, catch `AppointmentNotFoundError` → return `notFound()` (404), return `{ data: appointment }`

5. Create `apps/web/src/routes/api/appointments/[id]/reschedule/+server.ts`:
   - `POST` handler: extract tenant, validate UUID param, validate body with `rescheduleAppointmentSchema`, call `rescheduleAppointment()`, catch `SlotConflictError` → 409, catch `AppointmentNotFoundError` → 404, return `{ data: appointment }`

## Must-Haves

- [ ] All 5 API endpoints created following the tuple-validation pattern
- [ ] `POST /api/appointments` returns 409 with `{ error: string }` on slot conflict
- [ ] `DELETE /api/appointments/[id]` returns 404 for non-existent appointments
- [ ] `GET /api/availability` returns correctly shaped slot array
- [ ] All routes enforce tenant scoping via `requireTenantId()`
- [ ] Validation schemas use zod4 syntax (`z.uuid()`, `z.int()`)
- [ ] API contract test verifies status codes for happy path and error cases

## Verification

- `pnpm --filter @repo/db test -- --grep "appointment-api"` — API contract tests pass
- Manual verification (if dev server running): `curl -H "x-tenant-id: <id>" localhost:5173/api/availability?date=2026-03-16` returns valid JSON

## Observability Impact

- Signals added/changed: HTTP status codes: 201 (created), 200 (success), 400 (validation), 401 (no tenant), 404 (not found), 409 (conflict) — consistent with S02/S03 API envelope
- How a future agent inspects this: Check response `{ error: string }` body on non-2xx responses; status code indicates failure category
- Failure state exposed: 409 response body contains conflict description; 404 body contains "Not found"

## Inputs

- `apps/web/src/lib/server/scheduling/index.ts` — `getAvailableSlots()` from T01
- `apps/web/src/lib/server/appointments/index.ts` — all appointment functions from T02
- `apps/web/src/lib/server/api/utils.ts` — `requireTenantId()`, `validateBody()`, `validateUuid()`, `notFound()`, `conflict()`
- `apps/web/src/lib/server/validation/schemas.ts` — existing schema file to extend
- `apps/web/src/routes/api/staff/[id]/shifts/+server.ts` — reference pattern for route structure

## Expected Output

- `apps/web/src/lib/server/validation/schemas.ts` — extended with 3 new schemas
- `apps/web/src/routes/api/availability/+server.ts` — availability query endpoint
- `apps/web/src/routes/api/appointments/+server.ts` — list + create endpoints
- `apps/web/src/routes/api/appointments/[id]/+server.ts` — cancel endpoint
- `apps/web/src/routes/api/appointments/[id]/reschedule/+server.ts` — reschedule endpoint
- `packages/db/src/__tests__/api-contract.test.ts` — extended or new file with appointment API contract tests (optional — may be covered by existing test pattern)
