---
estimated_steps: 5
estimated_files: 4
---

# T02: Add 3 new AI tool schemas, definitions, executor cases, and system prompt update

**Slice:** S03 — Conversational Reschedule & Cancel
**Milestone:** M002

## Description

The core of S03: define three new AI tools (`list_my_appointments`, `reschedule_appointment`, `cancel_appointment`) in the OpenAI function-calling system, implement their handlers that call the M001 service layer, and update the system prompt to guide the AI through confirmation-first reschedule/cancel flows. Follows the exact patterns established by the 4 existing tools in S01.

## Steps

1. **Add 3 zod v3 tool parameter schemas in `tool-schemas.ts`** — Using `z from 'zod/v3'` and the `.nullable().optional()` pattern (D065):
   - `listMyAppointmentsParams` — empty object (no params needed; customerId comes from context)
   - `rescheduleAppointmentParams` — `appointmentId: z.string().uuid()` (required), `date: z.string().regex(YYYY-MM-DD)` (required — the target date), `startTime: z.string().datetime()` (required), `endTime: z.string().datetime()` (required), `staffId: z.string().uuid().nullable().optional()` (optional — keep same staff if omitted)
   - `cancelAppointmentParams` — `appointmentId: z.string().uuid()` (required)

2. **Add 3 handler functions in `tools.ts`** — Import `getAppointments`, `rescheduleAppointment`, `cancelAppointment` from appointments service, plus `getStaffById`, `getServiceById` for enrichment:
   - `handleListMyAppointments(db, tenantId, customerContext)` — check `customerContext?.customerId` exists (return `NOT_AUTHENTICATED` error if not), call `getAppointments(db, tenantId, { customerId, from: new Date() })` to get future appointments, filter to `scheduled`/`confirmed` status, enrich each with `staffName` and `serviceName` via lookups, return enriched list.
   - `handleRescheduleAppointment(db, tenantId, args, customerContext)` — check authenticated, fetch appointment by ID via `getAppointments` to verify it belongs to this customer and is in the future, call `rescheduleAppointment()`, enrich result with names, return success. Catch `SlotConflictError` → `SLOT_CONFLICT`, `AppointmentNotFoundError` → `APPOINTMENT_NOT_FOUND`.
   - `handleCancelAppointment(db, tenantId, args, customerContext)` — check authenticated, verify appointment belongs to customer and is in the future, call `cancelAppointment()`, return success with details. Catch `AppointmentNotFoundError`.
   - All three handlers: for past-appointment check, compare appointment's `startTime` against `new Date()` and return `{ success: false, error: '...', code: 'APPOINTMENT_IN_PAST' }`.

3. **Add 3 cases to `executeToolCall()` switch statement** — `case 'list_my_appointments'`, `case 'reschedule_appointment'`, `case 'cancel_appointment'`, each dispatching to the new handler with `customerContext`.

4. **Add 3 entries to `buildRunnableTools()` in `index.ts`** — Import the 3 new param schemas. Add 3 `zodFunction({...})` entries following the existing pattern (description, parameters, function that calls `executeToolCall` and returns `JSON.stringify({ ...result, _toolName })`). Import schemas at the top of the file.

5. **Update system prompt in `system-prompt.ts`** — Add a new section after the existing "Conversation Flow" section:
   ```
   ## Reschedule & Cancel (authenticated customers only)
   If the customer wants to reschedule or cancel:
   1. Call list_my_appointments to see their upcoming bookings.
   2. If multiple appointments exist, present them and ask which one.
   3. For reschedule: ask for the new date/time, call check_availability to verify, then confirm the change with the customer before calling reschedule_appointment.
   4. For cancel: confirm the appointment details and ask for explicit confirmation before calling cancel_appointment.
   5. NEVER reschedule or cancel without explicit customer confirmation.
   6. If the customer is not authenticated, tell them to verify their phone number first.
   7. Past, completed, or cancelled appointments cannot be modified.
   ```

## Must-Haves

- [ ] Three zod v3 schemas in `tool-schemas.ts` using `.nullable().optional()` for optional fields
- [ ] Three handler functions in `tools.ts` with authentication check, past-appointment guard, enriched results
- [ ] Three new cases in `executeToolCall()` switch statement
- [ ] Three new entries in `buildRunnableTools()` with correct descriptions
- [ ] System prompt includes reschedule/cancel flow with confirmation requirement
- [ ] `handleRescheduleAppointment` verifies the appointment belongs to the authenticated customer before modifying
- [ ] `handleCancelAppointment` verifies the appointment belongs to the authenticated customer before cancelling
- [ ] Error codes: `NOT_AUTHENTICATED`, `APPOINTMENT_IN_PAST`, `SLOT_CONFLICT`, `APPOINTMENT_NOT_FOUND`, `NO_UPCOMING_APPOINTMENTS`

## Verification

- `pnpm --filter web check` — TypeScript compiles without errors
- `pnpm --filter db test` — existing tests still pass (no regression from imports or side effects)
- Manual code review: all 3 tools appear in the tool definitions array, switch statement has matching cases, system prompt includes the new section

## Observability Impact

- Signals added/changed: Three new tool result types flow through the streaming protocol. Error codes (`NOT_AUTHENTICATED`, `APPOINTMENT_IN_PAST`, `SLOT_CONFLICT`, `APPOINTMENT_NOT_FOUND`, `NO_UPCOMING_APPOINTMENTS`) provide structured failure reasons visible in `chat_messages` tool result payloads.
- How a future agent inspects this: Query `chat_messages` table for `role='tool'` messages — tool results contain `success`, `error`, `code` fields. The system prompt text can be inspected by reading `system-prompt.ts`.
- Failure state exposed: Each failure mode produces a distinct error code that the AI relays to the customer. Authentication failures are caught before any DB mutation.

## Inputs

- `apps/web/src/lib/server/ai/tool-schemas.ts` — existing 4 schemas as pattern reference
- `apps/web/src/lib/server/ai/tools.ts` — existing executor and handler pattern
- `apps/web/src/lib/server/ai/index.ts` — existing `buildRunnableTools()` pattern
- `apps/web/src/lib/server/ai/system-prompt.ts` — existing prompt builder
- `apps/web/src/lib/server/appointments/index.ts` — T01 output: `getAppointments` with `customerId` filter, `rescheduleAppointment` with fixed `customerId`, `cancelAppointment`
- D065: `.nullable().optional()` pattern for zod v3 optional fields
- D051: AI tools call service layer directly, not HTTP
- D059: AI must never hallucinate booking data

## Expected Output

- `apps/web/src/lib/server/ai/tool-schemas.ts` — modified: 3 new parameter schemas
- `apps/web/src/lib/server/ai/tools.ts` — modified: 3 new handler functions + 3 switch cases
- `apps/web/src/lib/server/ai/index.ts` — modified: 3 new `zodFunction` entries in `buildRunnableTools()`
- `apps/web/src/lib/server/ai/system-prompt.ts` — modified: reschedule/cancel flow section added to system prompt
