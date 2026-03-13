---
id: T02
parent: S01
milestone: M002
provides:
  - AI chat module with 4 tool definitions (list_services, list_staff, check_availability, create_appointment)
  - handleChatTurn() async generator for streaming AI conversation turns
  - System prompt builder with no-hallucination rules, multilingual support, date resolution
  - OpenAI client singleton configured for gpt-4o
  - Tool executor that dispatches to M1 service layer directly
key_files:
  - apps/web/src/lib/server/ai/tool-schemas.ts
  - apps/web/src/lib/server/ai/tools.ts
  - apps/web/src/lib/server/ai/system-prompt.ts
  - apps/web/src/lib/server/ai/client.ts
  - apps/web/src/lib/server/ai/index.ts
  - apps/web/src/lib/server/ai/types.ts
key_decisions:
  - "D065: Zod v3 optional fields must use .nullable().optional() for OpenAI structured outputs"
patterns_established:
  - "zod/v3 schemas in tool-schemas.ts are isolated from rest of codebase (zod v4); optional fields use .nullable().optional() pattern"
  - "Tool executor returns { success: true, data } or { success: false, error, code? } — never throws; AI explains errors to user"
  - "bridgeRunnerToGenerator pattern converts OpenAI SDK event emitters to AsyncGenerator via push-pull queue"
  - "_toolName injected into tool result JSON for event routing, stripped before client exposure"
observability_surfaces:
  - "Every tool call emits { type: 'tool_call', name, args } event with tool name and parsed arguments"
  - "Every tool result emits { type: 'tool_result', name, result } with the service layer response"
  - "OpenAI API errors emit { type: 'error', message, code } with classified error types (RATE_LIMIT, TIMEOUT, AUTH_ERROR, OPENAI_ERROR)"
  - "Service layer errors (SLOT_CONFLICT, INTERNAL_ERROR) surfaced as structured tool results with error codes"
duration: 1 context window
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T02: Build AI module — system prompt, tool definitions, tool executor, and streaming orchestration

**Built the complete AI chat module with 4 OpenAI function-calling tools, streaming orchestration via `runTools()`, and a system prompt enforcing no-hallucination rules.**

## What Happened

Created 6 files in `apps/web/src/lib/server/ai/`:

1. **tool-schemas.ts** — Zod v3 parameter schemas for all 4 tools. Uses `zod/v3` import required by `zodFunction()`. Discovery: OpenAI SDK v6.27.0 rejects `.optional()` without `.nullable()` for structured outputs. All optional fields use `.nullable().optional()` pattern (recorded as D065).

2. **tools.ts** — Tool definitions via `zodFunction()` and executor that dispatches to M1 service layer functions directly (D051). `getToolDefinitions()` returns 4 tool definitions. `executeToolCall()` handles `list_services`, `list_staff`, `check_availability`, `create_appointment` with structured error responses. `SlotConflictError` is caught specifically; all other errors are caught generically. Results are enriched with human-readable names (staff names on slots, service names on appointments).

3. **system-prompt.ts** — `buildSystemPrompt(tenantName, currentDate, locale?)` generates the CUTTIME booking assistant prompt. Includes: role definition, multilingual detection, strict D059 no-hallucination rules, date resolution guidance, conversation flow steps (service → staff → when → confirm → name → book), customer name collection reminder. Also exports `resolveRelativeDate()` helper for converting "Thursday"/"Donnerstag" to YYYY-MM-DD.

4. **client.ts** — OpenAI client singleton using `$env/dynamic/private` for OPENAI_API_KEY. Exports `getOpenAIClient()` and `CHAT_MODEL` constant ('gpt-4o').

5. **types.ts** — TypeScript types for all 5 streaming event shapes: `TextEvent`, `ToolCallEvent`, `ToolResultEvent`, `DoneEvent`, `ErrorEvent`, and the `ChatStreamEvent` discriminated union.

6. **index.ts** — Main orchestration. `handleChatTurn()` is an async generator that: builds system prompt, applies 20-message sliding window (D053), constructs runnable tools with function implementations, calls `runTools()` with streaming, and bridges SDK event emitter callbacks to AsyncGenerator via a push-pull queue pattern. The tool functions inject `_toolName` metadata into results for event routing, which is stripped before client exposure. Error handling classifies OpenAI errors by type (rate limit, timeout, auth, generic).

## Verification

- `pnpm --filter web check` — 16 pre-existing errors, 0 from AI module files
- `pnpm --filter web build` — builds successfully (adapter-node ✔ done)
- `pnpm --filter @repo/db test` — 147 tests pass (no regression)
- `pnpm --filter mobile build` — builds successfully
- `zodFunction()` runtime test — all 4 schemas produce valid JSON Schema without throwing
- `resolveRelativeDate()` tested: today/heute, tomorrow/morgen, day names (EN/DE) all resolve correctly
- Module exports verified via tsx: `getToolDefinitions` returns 4 tools, `buildSystemPrompt` includes tenant name / date / no-hallucination rules, `handleChatTurn` is exported as function

## Diagnostics

- **Tool call visibility**: Every AI tool invocation emits `{ type: 'tool_call', name, args }` before execution and `{ type: 'tool_result', name, result }` after. A future agent can trace the AI's decision chain by reading these events from the `/api/chat` streaming response (wired in T03).
- **Error classification**: OpenAI failures include error codes: `RATE_LIMIT`, `TIMEOUT`, `AUTH_ERROR`, `CLIENT_INIT_ERROR`, `OPENAI_ERROR`, `ABORTED`. Service layer errors include `SLOT_CONFLICT`, `UNKNOWN_TOOL`, `INTERNAL_ERROR`.
- **Sliding window**: Messages are trimmed to 20 non-system messages. If conversations seem to lose context, increase `MAX_CONTEXT_MESSAGES` in `index.ts`.
- **System prompt inspection**: Call `buildSystemPrompt('Test', '2026-03-12', 'de')` to see the full prompt content.

## Deviations

- **`.nullable().optional()` pattern** — Plan specified `.optional()` for tool parameters. OpenAI SDK v6.27.0 requires `.nullable()` for structured outputs. Tool executor coalesces `null` to `undefined` before passing to service layer. Recorded as D065.
- **No separate `getToolDefinitions()` for route use** — Tools are defined inline in `buildRunnableTools()` within `index.ts` (with function implementations) rather than as a separate definitions-only export. The `tools.ts` `getToolDefinitions()` is still available for inspection/testing but the streaming orchestration uses its own tool builders that include the executor callbacks. This is necessary because `runTools()` needs the `function` property on each tool.

## Known Issues

- None. The module is ready for T03 to wire the `/api/chat` endpoint.

## Files Created/Modified

- `apps/web/src/lib/server/ai/tool-schemas.ts` — Zod v3 parameter schemas for 4 tools
- `apps/web/src/lib/server/ai/tools.ts` — Tool definitions + executor dispatching to M1 service layer
- `apps/web/src/lib/server/ai/system-prompt.ts` — System prompt builder + relative date resolver
- `apps/web/src/lib/server/ai/client.ts` — OpenAI client singleton (gpt-4o)
- `apps/web/src/lib/server/ai/index.ts` — `handleChatTurn()` streaming orchestration
- `apps/web/src/lib/server/ai/types.ts` — TypeScript types for streaming events
- `.gsd/DECISIONS.md` — Added D065 (zod v3 nullable pattern)
