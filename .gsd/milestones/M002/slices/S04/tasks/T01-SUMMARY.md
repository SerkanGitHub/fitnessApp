---
id: T01
parent: S04
milestone: M002
provides:
  - show_calendar AI tool (schema, definition, executor, system prompt guidance)
  - ChatToolStatus mapping for show_calendar in mobile app
  - i18n key chat_tool_show_calendar in all 5 locales
key_files:
  - apps/web/src/lib/server/ai/tool-schemas.ts
  - apps/web/src/lib/server/ai/tools.ts
  - apps/web/src/lib/server/ai/index.ts
  - apps/web/src/lib/server/ai/system-prompt.ts
  - apps/mobile/src/lib/components/chat/ChatToolStatus.svelte
key_decisions:
  - show_calendar fetches 3 days of availability (base date + 2) in parallel for immediate calendar population
  - Handler returns full services and staff lists so the client has everything needed for filter dropdowns without additional API calls
  - preSelected object passes through known serviceId/staffId/date so the client can pre-fill filters
patterns_established:
  - Calendar fallback tool pattern: enriched data return with dates array, services/staff lists, and preSelected context
observability_surfaces:
  - show_calendar tool calls and results automatically persisted to chat_messages.tool_calls and chat_messages.tool_results columns (existing streaming persistence)
  - Query: chat_messages WHERE tool_calls::jsonb @> '[{"name":"show_calendar"}]'
  - Failure: { success: false, error, code: 'INTERNAL_ERROR' } on unexpected errors (caught by outer try/catch in executeToolCall)
duration: 20m
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T01: Add `show_calendar` AI tool (server-side) and update system prompt

**Added `show_calendar` AI tool with zod v3 schema, executor returning enriched 3-day availability + services/staff lists, and system prompt guidance for calendar fallback triggers.**

## What Happened

1. Added `showCalendarParams` zod v3 schema in `tool-schemas.ts` with optional `serviceId`, `staffId`, and `date` parameters, all using `.nullable().optional()` per D065.

2. Registered `show_calendar` tool definition in both `getToolDefinitions()` (tools.ts) and `buildRunnableTools()` (index.ts) with description covering explicit requests, ambiguous conversation cycles, and complex constraint scenarios.

3. Added `handleShowCalendar` executor in `tools.ts`. It resolves date (defaults to today), fetches availability for 3 consecutive days in parallel along with full services and staff lists, enriches slots with staff names via a pre-built name map, and returns structured `{ dates, services, staff, preSelected }`.

4. Updated system prompt in `system-prompt.ts` with a `## Calendar Fallback` section instructing the AI when to call `show_calendar`: explicit user request (with examples in 5 languages), 2-3 failed suggestion/rejection cycles, or complex visual-selection constraints. Instructs to pass known serviceId/staffId and to briefly tell the user about the calendar after calling.

5. Added `show_calendar` entry to `ChatToolStatus.svelte` toolDescriptions map using `m.chat_tool_show_calendar()`. Added the i18n key `chat_tool_show_calendar` to all 5 locale files (de: "Lade Kalender...", en: "Loading calendar...", es: "Cargando calendario...", fr: "Chargement du calendrier...", it: "Caricamento calendario...").

## Verification

- `pnpm --filter @repo/db exec vitest run` — **182 tests pass** (no regression)
- `pnpm --filter web build` — builds successfully
- `pnpm --filter mobile build` — builds successfully
- Code review: `show_calendar` case in `executeToolCall` switch returns `{ success: true, data: { dates, services, staff, preSelected } }` matching expected shape

## Diagnostics

- Tool calls inspectable via `chat_messages` table: `SELECT * FROM chat_messages WHERE tool_calls::jsonb @> '[{"name":"show_calendar"}]'`
- Tool results include `_toolName: 'show_calendar'` for streaming event parsing
- Errors follow existing `{ success: false, error, code }` pattern, caught by outer try/catch

## Deviations

None.

## Known Issues

None.

## Files Created/Modified

- `apps/web/src/lib/server/ai/tool-schemas.ts` — Added `showCalendarParams` zod v3 schema
- `apps/web/src/lib/server/ai/tools.ts` — Added `show_calendar` case in executor, `handleShowCalendar` handler
- `apps/web/src/lib/server/ai/index.ts` — Added `show_calendar` in `buildRunnableTools()`
- `apps/web/src/lib/server/ai/system-prompt.ts` — Added `## Calendar Fallback` section
- `apps/mobile/src/lib/components/chat/ChatToolStatus.svelte` — Added `show_calendar` to toolDescriptions
- `apps/mobile/messages/de.json` — Added `chat_tool_show_calendar` key
- `apps/mobile/messages/en.json` — Added `chat_tool_show_calendar` key
- `apps/mobile/messages/es.json` — Added `chat_tool_show_calendar` key
- `apps/mobile/messages/fr.json` — Added `chat_tool_show_calendar` key
- `apps/mobile/messages/it.json` — Added `chat_tool_show_calendar` key
