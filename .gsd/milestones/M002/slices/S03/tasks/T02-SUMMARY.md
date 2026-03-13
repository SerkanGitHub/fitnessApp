---
id: T02
parent: S03
milestone: M002
provides:
  - list_my_appointments AI tool (schema, handler, executor case, runnable definition)
  - reschedule_appointment AI tool (schema, handler, executor case, runnable definition)
  - cancel_appointment AI tool (schema, handler, executor case, runnable definition)
  - System prompt section guiding AI through confirmation-first reschedule/cancel flows
key_files:
  - apps/web/src/lib/server/ai/tool-schemas.ts
  - apps/web/src/lib/server/ai/tools.ts
  - apps/web/src/lib/server/ai/index.ts
  - apps/web/src/lib/server/ai/system-prompt.ts
key_decisions:
  - none
patterns_established:
  - Authentication guard pattern: all 3 new handlers check customerContext?.customerId first and return NOT_AUTHENTICATED if absent
  - Ownership verification pattern: reschedule/cancel handlers fetch customer's appointments and verify the target appointmentId belongs to them before mutating
  - Past-appointment guard: handlers compare appointment.startTime against Date.now() and return APPOINTMENT_IN_PAST for expired appointments
observability_surfaces:
  - Tool results in chat_messages (role=tool) contain { success, error?, code? } with distinct codes: NOT_AUTHENTICATED, APPOINTMENT_IN_PAST, SLOT_CONFLICT, APPOINTMENT_NOT_FOUND, NO_UPCOMING_APPOINTMENTS
duration: 15min
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T02: Add 3 new AI tool schemas, definitions, executor cases, and system prompt update

**Added list_my_appointments, reschedule_appointment, and cancel_appointment AI tools with full schema/handler/executor/runnable wiring and system prompt update for confirmation-first flows.**

## What Happened

Implemented the three new AI tools following the exact patterns established by the 4 existing tools in S01:

1. **tool-schemas.ts** — Added 3 zod v3 parameter schemas: `listMyAppointmentsParams` (empty object), `rescheduleAppointmentParams` (appointmentId, date, startTime, endTime, optional staffId with `.nullable().optional()`), `cancelAppointmentParams` (appointmentId).

2. **tools.ts** — Added 3 handler functions and 3 switch cases:
   - `handleListMyAppointments`: auth check → getAppointments with customerId + future filter → filter to scheduled/confirmed → enrich with staffName/serviceName → return. Returns NO_UPCOMING_APPOINTMENTS if empty.
   - `handleRescheduleAppointment`: auth check → ownership verification → past-appointment guard → rescheduleAppointment() → enrich → return. Catches SlotConflictError and AppointmentNotFoundError.
   - `handleCancelAppointment`: auth check → ownership verification → past-appointment guard → cancelAppointment() → enrich → return. Catches AppointmentNotFoundError.

3. **index.ts** — Added 3 `zodFunction()` entries in `buildRunnableTools()` with correct descriptions, schema parameters, and function dispatchers passing customerContext.

4. **system-prompt.ts** — Added "Reschedule & Cancel (authenticated customers only)" section with 7-point flow: list appointments first, handle multiple, require confirmation, never modify without consent, direct unauthenticated users to verify phone.

## Verification

- `pnpm --filter web check` — TypeScript compiles without errors in our 4 files (16 pre-existing errors in unrelated admin components)
- `pnpm --filter db test` — all 182 tests pass (no regressions)
- Manual code review: all 7 tools (4 existing + 3 new) appear in getToolDefinitions(), executeToolCall() switch, and buildRunnableTools()
- All 5 required error codes confirmed present: NOT_AUTHENTICATED, APPOINTMENT_IN_PAST, SLOT_CONFLICT, APPOINTMENT_NOT_FOUND, NO_UPCOMING_APPOINTMENTS
- System prompt includes the reschedule/cancel flow section

### Slice-level verification (partial — intermediate task):
- ✅ `pnpm --filter db test` — all existing tests pass
- ⏳ Manual chat flows (list/cancel/reschedule) — requires running app with authenticated customer session (future task or manual test)

## Diagnostics

- Query `chat_messages` table for `role='tool'` messages — tool results contain `success`, `error`, `code` fields with the 5 structured error codes
- System prompt text can be inspected by reading `system-prompt.ts` and checking the "Reschedule & Cancel" section
- Each handler's auth/ownership/past-appointment guards produce distinct error codes before any DB mutation

## Deviations

- NO_UPCOMING_APPOINTMENTS returns `{ success: false, error, code }` instead of `{ success: true, data: { appointments: [] } }` — this makes the empty state an explicit error code the AI can reason about, matching the pattern where distinct failure modes get distinct codes.

## Known Issues

None.

## Files Created/Modified

- `apps/web/src/lib/server/ai/tool-schemas.ts` — added listMyAppointmentsParams, rescheduleAppointmentParams, cancelAppointmentParams
- `apps/web/src/lib/server/ai/tools.ts` — added 3 handler functions + 3 switch cases + imports for getAppointments, rescheduleAppointment, cancelAppointment, AppointmentNotFoundError
- `apps/web/src/lib/server/ai/index.ts` — added 3 zodFunction entries in buildRunnableTools() + imports for new schemas
- `apps/web/src/lib/server/ai/system-prompt.ts` — added "Reschedule & Cancel" section to system prompt
