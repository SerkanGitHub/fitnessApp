---
estimated_steps: 5
estimated_files: 6
---

# T02: Build AI module — system prompt, tool definitions, tool executor, and streaming orchestration

**Slice:** S01 — AI Chat Booking — End-to-End
**Milestone:** M002

## Description

The core AI integration that translates natural language into structured booking actions. Implements OpenAI function calling with 4 tools (`list_services`, `list_staff`, `check_availability`, `create_appointment`) that call the M1 service layer directly (D051). Uses `zodFunction()` with `zod/v3` compatibility for tool parameter schemas. The streaming orchestration via `runTools()` handles multi-turn tool execution automatically. This is the highest-risk component — if function calling doesn't work reliably, the slice fails.

## Steps

1. Create `apps/web/src/lib/server/ai/tool-schemas.ts`: Import `z` from `zod/v3`. Define parameter schemas for all 4 tools: `listServicesParams` (no params → empty object), `listStaffParams` (`{ serviceId?: string }`), `checkAvailabilityParams` (`{ date: string, serviceId?: string, staffId?: string }`), `createAppointmentParams` (`{ staffId: string, serviceId: string, startTime: string, endTime: string, customerName: string, customerPhone?: string, bufferMinutes?: number }`). Export all schemas.
2. Create `apps/web/src/lib/server/ai/tools.ts`: Import `zodFunction` from `openai/helpers/zod`. Import tool schemas. Import M1 service layer functions (`getServices`, `getStaff`, `getStaffForService`, `getAvailableSlots`, `createAppointment`). Define `getToolDefinitions()` returning array of `zodFunction()` tool definitions. Define `executeToolCall(db, tenantId, toolName, args)` function that dispatches to the correct service layer function, enriches results with human-readable names (e.g., staff name on slots), and wraps errors in structured responses rather than throwing. Handle `SlotConflictError` specifically.
3. Create `apps/web/src/lib/server/ai/system-prompt.ts`: Export `buildSystemPrompt(tenantName, currentDate, locale?)` function. Include: role definition ("CUTTIME booking assistant"), language detection instruction, strict D059 no-hallucination rules, date resolution guidance (relative dates → YYYY-MM-DD), conversation flow guidance (service → staff preference → when → confirm → book), customer name collection reminder (required for `createAppointment`). Keep the prompt concise but complete.
4. Create `apps/web/src/lib/server/ai/client.ts`: Initialize OpenAI client from `OPENAI_API_KEY` env var (via `$env/dynamic/private` or `process.env`). Export singleton getter `getOpenAIClient()`. Use `gpt-4o` model. Export model name constant.
5. Create `apps/web/src/lib/server/ai/index.ts`: Export `handleChatTurn(db, tenantId, messages, tenantName, locale?)` async generator function. Implementation: build system prompt, apply 20-message sliding window (D053) to messages, call `client.chat.completions.runTools()` with streaming, tool definitions, and tool executor. Yield typed events: `{ type: 'text', content }`, `{ type: 'tool_call', name, args }`, `{ type: 'tool_result', name, result }`, `{ type: 'done' }`, `{ type: 'error', message }`. Handle OpenAI API errors (rate limit, timeout) gracefully with error events. Define TypeScript types for all event shapes.

## Must-Haves

- [ ] Tool schemas using `zod/v3` import, compatible with `zodFunction()`
- [ ] 4 tool definitions: `list_services`, `list_staff`, `check_availability`, `create_appointment`
- [ ] Tool executor calls M1 service layer functions directly (not HTTP)
- [ ] System prompt enforces D059 (no hallucination), multilingual detection, guided flow
- [ ] 20-message sliding window (D053)
- [ ] `handleChatTurn()` returns async iterable of typed streaming events
- [ ] Error handling for OpenAI API failures and service layer errors
- [ ] Date resolution helper for relative dates ("Thursday" → next Thursday YYYY-MM-DD)

## Verification

- `pnpm --filter web check` — TypeScript compiles without errors
- Import test: the module's exports are resolvable from a SvelteKit server route
- `zodFunction()` calls don't throw — schemas produce valid JSON Schema
- `pnpm --filter web build` — builds successfully

## Observability Impact

- Signals added/changed: Every tool call emits a `{ type: 'tool_call' }` event with the tool name and arguments. Every tool result emits `{ type: 'tool_result' }` with the return data. Errors from OpenAI or the service layer emit `{ type: 'error' }` with a message. This gives complete visibility into the AI reasoning chain.
- How a future agent inspects this: Read the streaming events from the `/api/chat` endpoint (wired in T03). Tool call arguments show exactly what the AI decided; tool results show what the service layer returned.
- Failure state exposed: OpenAI API errors include the error type (rate_limit, timeout, invalid_request). Service layer errors include the error code (SLOT_CONFLICT, APPOINTMENT_NOT_FOUND). Both are surfaced as structured events, not swallowed.

## Inputs

- `apps/web/src/lib/server/scheduling/index.ts` — `getAvailableSlots(db, tenantId, date, serviceId?, staffId?)` returns `AvailableSlot[]`
- `apps/web/src/lib/server/appointments/index.ts` — `createAppointment(db, tenantId, input)` with `CreateAppointmentInput`
- `apps/web/src/lib/server/services/index.ts` — `getServices(db, tenantId)`, `getServiceById(db, tenantId, id)`
- `apps/web/src/lib/server/staff/index.ts` — `getStaff(db, tenantId)`, `getStaffForService(db, tenantId, serviceId)`
- S01 Research — tool definitions spec, system prompt design, streaming protocol, zod/v3 compat strategy
- T01 output — `openai` package installed

## Expected Output

- `apps/web/src/lib/server/ai/tool-schemas.ts` — zod/v3 parameter schemas for 4 tools
- `apps/web/src/lib/server/ai/tools.ts` — tool definitions + executor
- `apps/web/src/lib/server/ai/system-prompt.ts` — system prompt builder
- `apps/web/src/lib/server/ai/client.ts` — OpenAI client singleton
- `apps/web/src/lib/server/ai/index.ts` — `handleChatTurn()` streaming orchestration
- `apps/web/src/lib/server/ai/types.ts` — TypeScript types for streaming events (if separate from index)
