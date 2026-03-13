---
id: T03
parent: S04
milestone: M001
provides:
  - 5 SvelteKit API endpoints for availability and appointment CRUD
  - 3 zod4 validation schemas (availabilityQuerySchema, createAppointmentSchema, rescheduleAppointmentSchema)
  - 7 API contract tests verifying function return shapes and error codes
key_files:
  - apps/web/src/lib/server/validation/schemas.ts
  - apps/web/src/routes/api/availability/+server.ts
  - apps/web/src/routes/api/appointments/+server.ts
  - apps/web/src/routes/api/appointments/[id]/+server.ts
  - apps/web/src/routes/api/appointments/[id]/reschedule/+server.ts
  - packages/db/src/__tests__/api-contract.test.ts
key_decisions:
  - Query param validation uses safeParse with manual error formatting (same pattern as validateBody) since validateBody expects a request body, not query params
  - ISO-8601 datetime strings in request body converted to Date objects at the route layer before passing to service functions
patterns_established:
  - Query param validation pattern — extract from searchParams, build plain object, safeParse with zod schema, return 400 on failure
  - Error-to-HTTP mapping — catch typed errors (SlotConflictError → 409, AppointmentNotFoundError → 404) using conflict()/notFound() helpers
observability_surfaces:
  - HTTP status codes — 201 (created), 200 (success), 400 (validation), 401 (no tenant), 404 (not found), 409 (conflict)
  - Error response body — { error: string } on all non-2xx responses with descriptive messages
  - SlotConflictError message forwarded in 409 body — includes staffId, date, and requested slot for diagnostic correlation
duration: 12min
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T03: Validation schemas and API routes for availability and appointments

**Built 5 SvelteKit API endpoints wiring the scheduling engine and appointment CRUD to HTTP, with zod4 validation schemas and 7 contract tests.**

## What Happened

Added 3 zod4 validation schemas to the existing schemas file: `availabilityQuerySchema` (date + optional serviceId/staffId), `createAppointmentSchema` (full appointment input), and `rescheduleAppointmentSchema` (new time window + optional staffId).

Created 5 API route handlers following the established tuple-validation pattern:
- `GET /api/availability` — parses query params against availabilityQuerySchema, calls getAvailableSlots(), returns `{ data: slots }`
- `GET /api/appointments` — parses from/to/staffId/status query params, calls getAppointments(), returns `{ data: appointments }`
- `POST /api/appointments` — validates body against createAppointmentSchema, converts ISO strings to Date, calls createAppointment(), catches SlotConflictError → 409, returns 201 on success
- `DELETE /api/appointments/[id]` — validates UUID param, calls cancelAppointment(), catches AppointmentNotFoundError → 404
- `POST /api/appointments/[id]/reschedule` — validates UUID + body, calls rescheduleAppointment(), catches both error types

Extended api-contract.test.ts with 7 new tests exercising the scheduling engine and appointment functions through their service-layer interfaces, verifying return shapes, typed error codes, and happy/error paths.

## Verification

- `pnpm --filter @repo/db test` — 147 tests pass (140 existing + 7 new contract tests)
- `pnpm --filter @repo/db test -- --grep "scheduling"` — all scheduling engine tests pass
- `pnpm --filter @repo/db test -- --grep "appointment"` — all appointment CRUD tests pass
- `pnpm --filter @repo/db test -- --grep "concurrent"` — parallel booking tests pass
- New contract tests verify: slot array shape, appointment creation shape, SlotConflictError code, cancel return shape, AppointmentNotFoundError code, reschedule return shape, getAppointments array shape

## Diagnostics

- **400 response**: validation failure — `{ error: "field: message" }` with field path prefix
- **401 response**: missing tenant — `{ error: "Missing tenant ID" }`
- **404 response**: appointment not found — `{ error: "Not found" }`
- **409 response**: slot conflict — `{ error: "Slot conflict for staff {staffId} on {date} at {time}" }` — includes staffId and date for correlation
- **No customer phone in error messages** — phone data stays in appointment rows only, never in error responses

## Deviations

None.

## Known Issues

None.

## Files Created/Modified

- `apps/web/src/lib/server/validation/schemas.ts` — added availabilityQuerySchema, createAppointmentSchema, rescheduleAppointmentSchema
- `apps/web/src/routes/api/availability/+server.ts` — GET handler for available slots
- `apps/web/src/routes/api/appointments/+server.ts` — GET (list) + POST (create) handlers
- `apps/web/src/routes/api/appointments/[id]/+server.ts` — DELETE (cancel) handler
- `apps/web/src/routes/api/appointments/[id]/reschedule/+server.ts` — POST (reschedule) handler
- `packages/db/src/__tests__/api-contract.test.ts` — extended with 7 appointment/scheduling contract tests
