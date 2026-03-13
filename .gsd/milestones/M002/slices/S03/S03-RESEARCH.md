# S03: Conversational Reschedule & Cancel — Research

**Date:** 2026-03-12

## Summary

S03 adds three new AI tools (`list_my_appointments`, `reschedule_appointment`, `cancel_appointment`) to the existing chat infrastructure so an authenticated customer can say "move my Thursday appointment to Friday" or "cancel my appointment" and have it work. The core service layer functions already exist — `rescheduleAppointment()` and `cancelAppointment()` in `apps/web/src/lib/server/appointments/index.ts` — so this slice is primarily about wiring them into the AI tool system, adding a customer appointment lookup function, updating the system prompt for modification flows, and handling edge cases (no upcoming appointments, past appointments, no availability for reschedule target).

The **primary risk** is not technical complexity but conversation quality: reschedule/cancel are destructive operations that require confirmation, and the AI must correctly identify which appointment the customer means when they have multiple upcoming ones. The system prompt must guide the AI through a confirmation flow before executing any modification. The secondary risk is a **pre-existing bug**: `rescheduleAppointment()` does not copy `customerId` to the new appointment, which would break the "my appointments" query for rescheduled bookings.

The work is straightforward because S01 and S02 already established all the patterns: zod v3 tool schemas in `tool-schemas.ts`, tool executor dispatch in `tools.ts`, system prompt builder in `system-prompt.ts`, customer context flow from device token through the chat endpoint, and tool status display in the chat UI. S03 follows the exact same patterns — no new architectural decisions needed.

## Recommendation

**Approach: extend existing AI tool infrastructure with 3 new tools, fix the customerId propagation bug, add `customerId` filter to `getAppointments`, update system prompt, add i18n keys.**

1. **Fix `rescheduleAppointment()` to copy `customerId`** — The existing function copies `customerName`, `customerPhone`, `isWalkIn`, `notes` but NOT `customerId`. This must be fixed first or rescheduled appointments lose their customer association.

2. **Add `customerId` filter to `getAppointments()`** — The existing `GetAppointmentsOpts` supports `from`, `to`, `staffId`, `status` but not `customerId`. The `list_my_appointments` tool needs to query "upcoming appointments for this customer."

3. **Add 3 new tool schemas** (zod v3 in `tool-schemas.ts`), **tool definitions** (in `tools.ts` using `zodFunction()`), and **runnable tools** (in `index.ts` `buildRunnableTools()`).

4. **Update system prompt** — Add a "Reschedule & Cancel" section to the conversation flow that guides the AI to: list the customer's appointments first, confirm which one to modify, then execute. Emphasize that past/completed/cancelled appointments cannot be modified.

5. **Fix the chat page** to pass `deviceToken` to `mobileFetchStream` — currently the chat page doesn't inject the device token, so the chat endpoint can't resolve the customer. Without this fix, `list_my_appointments` has no customer to query.

6. **Add i18n keys** for tool status strings (`chat_tool_list_my_appointments`, `chat_tool_reschedule_appointment`, `chat_tool_cancel_appointment`) and update `ChatToolStatus.svelte`.

7. **Write contract tests** for the new `customerId` filter on `getAppointments` and for the `customerId` propagation fix in `rescheduleAppointment`.

## Don't Hand-Roll

| Problem | Existing Solution | Why Use It |
|---------|------------------|------------|
| AI tool parameter schemas | `zodFunction()` from `openai/helpers/zod` with zod v3 | Already used for all 4 existing tools; auto-generates JSON Schema for OpenAI |
| Tool execution dispatch | `executeToolCall()` switch/case in `tools.ts` | Established pattern; add 3 new cases |
| Customer appointment lookup | `getAppointments()` in appointment service layer | Already handles tenant scoping, date filters, status filters; just needs `customerId` added |
| Reschedule logic | `rescheduleAppointment()` in appointment service layer | Atomic cancel+rebook with advisory lock; proven in M001 |
| Cancel logic | `cancelAppointment()` in appointment service layer | Soft-delete (status → cancelled); proven in M001 |
| Tool status UI in chat | `ChatToolStatus.svelte` with i18n description map | Add 3 new tool name → description mappings |
| Confirmation before destructive actions | System prompt instruction | AI is already trained to confirm before `create_appointment`; extend pattern to reschedule/cancel |

## Existing Code and Patterns

- `apps/web/src/lib/server/ai/tool-schemas.ts` — Zod v3 parameter schemas for OpenAI tools. Uses `z from 'zod/v3'` with `.nullable().optional()` pattern for optional fields (D065). Add `listMyAppointmentsParams`, `rescheduleAppointmentParams`, `cancelAppointmentParams` here.
- `apps/web/src/lib/server/ai/tools.ts` — Tool definitions via `zodFunction()` + executor via `executeToolCall()` switch/case. Currently has 4 tools (list_services, list_staff, check_availability, create_appointment). Add 3 new tools following the same pattern. The executor accepts a `customerContext` parameter — use `customerContext.customerId` for the appointment lookup.
- `apps/web/src/lib/server/ai/index.ts` — `buildRunnableTools()` creates runnable tool definitions with `function` callbacks. Add 3 new entries. `handleChatTurn()` already passes `customerContext` through — no changes needed there.
- `apps/web/src/lib/server/ai/system-prompt.ts` — `buildSystemPrompt()` builds the system prompt with customer context section. Extend the "Conversation Flow" section with steps for reschedule/cancel. Already handles authenticated vs anonymous customer distinction.
- `apps/web/src/lib/server/appointments/index.ts` — `rescheduleAppointment(db, tenantId, appointmentId, { startTime, endTime, staffId? })` and `cancelAppointment(db, tenantId, appointmentId)` are the existing service functions. `getAppointments(db, tenantId, opts)` needs a `customerId` filter added to `GetAppointmentsOpts`.
- `apps/web/src/lib/server/ai/types.ts` — `ChatStreamEvent` type union. No changes needed — existing event types cover the new tools.
- `apps/mobile/src/lib/components/chat/ChatToolStatus.svelte` — Maps tool names to i18n descriptions. Add 3 new entries to `toolDescriptions`.
- `apps/mobile/src/routes/chat/+page.svelte` — Chat page. Currently does NOT pass `deviceToken` to `mobileFetchStream`. Must import `getCustomerContext` and pass `customerCtx.deviceToken` as the 4th argument.
- `apps/mobile/src/lib/customer-context.ts` — `getCustomerContext()` provides `{ customer, deviceToken, isAuthenticated }` to child components. Available in chat page but not currently used.
- `apps/mobile/src/lib/api.ts` — `mobileFetchStream()` accepts optional `deviceToken` as 4th parameter. Already supports it — just not called with it from the chat page.
- `packages/db/src/schema/appointments.ts` — `appointments.customerId` column exists with FK to customers + index. Already queryable.
- `apps/web/src/routes/api/chat/+server.ts` — Chat endpoint already reads `x-device-token`, resolves customer, and passes `customerContext` to `handleChatTurn()`. No changes needed on the server side.

## Constraints

- **Customer must be authenticated** — The `list_my_appointments` tool requires `customerContext.customerId`. If the customer is not authenticated (no device token), this tool should return an error like "Please verify your phone number first." The system prompt should instruct the AI not to offer reschedule/cancel to unauthenticated users.
- **Zod v3 for tool schemas** — Tool parameter schemas MUST use `zod/v3` import (not zod v4). This is isolated in `tool-schemas.ts` per existing convention.
- **Appointment status filtering** — Only `scheduled` and `confirmed` appointments should appear in "my appointments" for modification. `in_progress`, `completed`, `cancelled`, and `no_show` are not modifiable.
- **Past appointment protection** — The AI should not attempt to reschedule or cancel appointments that are in the past (startTime < now). The tool handler should check this and return a clear error.
- **Tenant scoping** — All queries go through tenant-scoped functions. The `customerId` filter is additive to the existing `tenantId` scoping.
- **No new API endpoints needed** — All tool execution happens server-side via the service layer (D051). The existing `/api/chat` endpoint is the only entry point. No `/api/appointments/by-customer/[customerId]` endpoint is needed despite what the roadmap suggests.
- **Existing 177 tests must pass** — No regressions in M001 + S02 tests.

## Common Pitfalls

- **Not fixing `customerId` propagation in `rescheduleAppointment`** — The reschedule function creates a new appointment row but doesn't copy `customerId` from the old one. After rescheduling, the new appointment wouldn't show up in "my appointments." Fix: add `customerId: oldAppt.customerId` to the insert values.
- **Not passing deviceToken in chat page** — The chat page currently omits the device token when calling `mobileFetchStream`. Without it, the chat endpoint can't resolve the customer, and `list_my_appointments` will fail. The fix is simple but easy to miss.
- **Letting AI modify past appointments** — The service layer doesn't check if an appointment is in the past before cancelling. The AI tool handler should check `startTime > now` and return a clear error for past appointments, rather than relying on the AI to figure this out from dates.
- **Ambiguous "my appointment"** — A customer might have multiple upcoming appointments. The AI must list them and ask which one to modify, not guess. The system prompt must instruct this behavior.
- **Missing confirmation before destructive action** — Cancel is irreversible (status change). Reschedule cancels the old and creates new. The system prompt must require explicit confirmation before executing either.
- **Forgetting to enrich tool results with human-readable data** — Tool results should include staff names, service names, and formatted times (not just IDs and ISO strings) so the AI can present them naturally. Follow the pattern from `handleCreateAppointment` which enriches with `staffName` and `serviceName`.

## Open Risks

- **AI confirmation reliability** — The system prompt instructs the AI to confirm before destructive actions, but LLMs can sometimes skip steps. If the AI cancels without confirmation, the customer loses their appointment. Mitigation: the tool handler could require an explicit `confirmed: true` parameter, but this adds friction to the AI flow. Start with prompt-only enforcement; add parameter if testing reveals skips.
- **Conversation quality for multiple appointments** — If a customer has 3 upcoming appointments and says "cancel my appointment," the AI must ask which one. Testing this with real OpenAI calls is non-deterministic. Manual testing is the verification path (per D061).
- **Reschedule target availability** — Customer says "move to Friday." Friday might have no availability. The AI should check availability first (using existing `check_availability` tool), then attempt the reschedule. Multi-tool orchestration (list → check → reschedule) increases latency.
- **Chat page deviceToken fix may affect S02 behavior** — Adding deviceToken injection to the chat page changes what the chat endpoint receives. Anonymous sessions that previously worked without a token will now get one. This should be harmless (the endpoint already handles both paths), but worth verifying.

## Skills Discovered

| Technology | Skill | Status |
|------------|-------|--------|
| OpenAI | `openai/skills@openai-docs` (387 installs) | available — useful for function calling patterns, already noted in M002 research |
| Svelte 5 | `spences10/svelte-skills-kit@sveltekit-structure` (268 installs) | available — not needed, patterns already established |
| Frontend design | `frontend-design` | installed — not needed for S03, no new UI components |

**Recommendation:** No new skills needed for S03. The work is backend-focused (tool definitions, service layer extensions) with minimal UI changes (3 i18n keys, deviceToken fix). The `openai/skills@openai-docs` skill could help if function calling patterns need refinement, but the existing S01 implementation is a sufficient reference.

## Sources

- Existing codebase: `apps/web/src/lib/server/ai/tools.ts` — established tool definition and execution pattern (4 existing tools)
- Existing codebase: `apps/web/src/lib/server/appointments/index.ts` — `rescheduleAppointment()`, `cancelAppointment()`, `getAppointments()` service functions
- Existing codebase: `apps/web/src/lib/server/ai/system-prompt.ts` — system prompt builder with customer context section
- Existing codebase: `apps/mobile/src/routes/chat/+page.svelte` — chat page missing deviceToken injection
- Existing codebase: `apps/mobile/src/lib/api.ts` — `mobileFetchStream()` already supports 4th `deviceToken` parameter
- M002 roadmap: S03 boundary map (source: `.gsd/milestones/M002/M002-ROADMAP.md`)
- D065: Zod v3 `.nullable().optional()` pattern for OpenAI tool parameters (source: `.gsd/DECISIONS.md`)
- D051: AI tool execution via service layer, not HTTP (source: `.gsd/DECISIONS.md`)
- D059: AI must never hallucinate booking data (source: `.gsd/DECISIONS.md`)
