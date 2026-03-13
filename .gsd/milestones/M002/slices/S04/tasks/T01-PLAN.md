---
estimated_steps: 5
estimated_files: 6
---

# T01: Add `show_calendar` AI tool (server-side) and update system prompt

**Slice:** S04 — Visual Calendar Fallback
**Milestone:** M002

## Description

Add the `show_calendar` AI tool to the server-side AI infrastructure. This tool is the bridge between conversation and visual UI — when the AI calls it, the client renders an interactive calendar instead of a text response. The tool fetches availability data enriched with service and staff info, so the client has everything it needs to render the picker.

## Steps

1. **Add `showCalendarParams` schema** in `tool-schemas.ts` using zod v3. Parameters: `serviceId` (uuid, nullable, optional), `staffId` (uuid, nullable, optional), `date` (YYYY-MM-DD string, nullable, optional — defaults to today if omitted). Follow the `.nullable().optional()` pattern per D065.

2. **Add `show_calendar` tool definition** in both `getToolDefinitions()` and `buildRunnableTools()` in `tools.ts` and `index.ts`. Description: "Show an interactive calendar with available time slots. Call when the customer asks to see the calendar, says 'show me available times', or when the conversation hasn't converged on a specific slot after 2-3 turns. Pre-filters by service/staff if known from the conversation."

3. **Add `handleShowCalendar` executor** in `tools.ts`. It should: resolve the date (default to today), call `getAvailableSlots()` for the date and optionally +1 and +2 days, call `getServices()` and `getStaff()` to include the full list for client-side filters, and return structured data: `{ dates: [{ date, slots: [{ staffId, staffName, startTime, endTime }] }], services: [...], staff: [...], preSelected: { serviceId?, staffId?, date? } }`.

4. **Update system prompt** in `system-prompt.ts`. Add a `## Calendar Fallback` section instructing the AI to call `show_calendar` when: (a) the customer explicitly asks ("show me the calendar" / "zeig mir den Kalender" / "montre-moi le calendrier"), (b) the conversation hasn't resolved a specific time slot after 2-3 suggestion/rejection cycles, (c) the customer expresses complex constraints better served by visual selection. The AI should pass any known serviceId/staffId from the conversation context.

5. **Add `show_calendar` to ChatToolStatus** mapping in `ChatToolStatus.svelte` with placeholder text (will be replaced with i18n key in T04).

## Must-Haves

- [ ] `showCalendarParams` zod v3 schema with optional serviceId, staffId, date (all `.nullable().optional()`)
- [ ] Tool definition registered in both `getToolDefinitions()` and `buildRunnableTools()`
- [ ] Executor returns enriched availability data (slots with staff names, services list, staff list, pre-selections)
- [ ] System prompt includes calendar fallback guidance
- [ ] `ChatToolStatus` handles `show_calendar` tool name
- [ ] No regression in existing tests

## Verification

- `pnpm --filter web exec vitest run` — all existing tests pass
- `pnpm --filter web build` — builds without errors
- `pnpm --filter mobile build` — builds without errors (ChatToolStatus change)
- Code review: `show_calendar` case in `executeToolCall` switch/case returns `{ success: true, data: { dates, services, staff, preSelected } }`

## Observability Impact

- Signals added/changed: `show_calendar` tool calls and results are automatically persisted to `chat_messages.tool_calls` and `chat_messages.tool_results` columns (existing streaming persistence in `/api/chat`)
- How a future agent inspects this: Query `chat_messages` where `tool_calls::jsonb @> '[{"name":"show_calendar"}]'` to see all calendar fallback triggers and what data was returned
- Failure state exposed: `{ success: false, error, code }` return from executor on failures (e.g., no availability data); errors flow through existing `tool_result` streaming event

## Inputs

- `apps/web/src/lib/server/ai/tool-schemas.ts` — existing zod v3 schema patterns (D065 nullable/optional)
- `apps/web/src/lib/server/ai/tools.ts` — existing `executeToolCall` switch/case and handler patterns
- `apps/web/src/lib/server/ai/index.ts` — existing `buildRunnableTools()` with zodFunction wrappers
- `apps/web/src/lib/server/ai/system-prompt.ts` — existing prompt structure with sections
- `apps/web/src/lib/server/scheduling/index.ts` — `getAvailableSlots()` signature
- `apps/web/src/lib/server/services/index.ts` — `getServices()` signature
- `apps/web/src/lib/server/staff/index.ts` — `getStaff()` signature

## Expected Output

- `apps/web/src/lib/server/ai/tool-schemas.ts` — `showCalendarParams` schema exported
- `apps/web/src/lib/server/ai/tools.ts` — `show_calendar` case in executor, `handleShowCalendar` handler
- `apps/web/src/lib/server/ai/index.ts` — `show_calendar` in `buildRunnableTools()`
- `apps/web/src/lib/server/ai/system-prompt.ts` — `## Calendar Fallback` section in system prompt
- `apps/mobile/src/lib/components/chat/ChatToolStatus.svelte` — `show_calendar` in toolDescriptions map
