# S01: AI Chat Booking — End-to-End

**Goal:** A user can type a natural language booking request in the mobile chat UI, the AI resolves it via OpenAI function calling against the real service layer, and a confirmed appointment exists in the database — proven on mobile via Capacitor.
**Demo:** Open the mobile app, type "Ich brauche einen Haarschnitt am Donnerstag Nachmittag", see the AI stream a response checking availability and suggesting slots, confirm a choice, and verify the appointment row in the database.

## Must-Haves

- `/api/chat` POST endpoint accepting `{ message, sessionId?, locale? }` returning streaming response with `{ type, ... }` line-delimited JSON
- OpenAI function calling with 4 tools: `list_services`, `list_staff`, `check_availability`, `create_appointment` — calling M1 service layer directly (D051)
- Tool parameter schemas using `zod/v3` compatibility export via `zodFunction()` (kept in a dedicated file)
- System prompt enforcing D059 (no hallucination), multilingual detection (R019), and guided conversation flow
- 20-message sliding window for conversation context (D053)
- `chat_sessions` + `chat_messages` DB tables with tenant scoping
- Chat UI in `apps/mobile/` with message bubbles, streaming text, typing indicator, composed from shadcn-svelte primitives (D060)
- `mobileFetch()` wrapper injecting `x-tenant-id` with configurable `PUBLIC_API_BASE_URL` (D057)
- CORS headers on `/api/*` routes for Capacitor WebView origins
- Capacitor config updated to `com.cuttime.app` / `CUTTIME`; iOS project scaffolded
- i18n keys for chat UI in all 5 locales (de, en, es, fr, it) with `de` as base locale
- 147 existing M1 tests still pass (no regression)

## Proof Level

- This slice proves: integration (real OpenAI API → real service layer → real database, exercised via streaming chat endpoint + mobile UI)
- Real runtime required: yes — OpenAI API calls, PostgreSQL, Capacitor iOS build
- Human/UAT required: yes — conversation quality in German/English, premium chat aesthetic, mobile feel

## Verification

- `pnpm --filter @repo/db test` — 147 existing tests still pass
- `pnpm --filter web build` — web app builds without errors
- `pnpm --filter mobile build` — mobile SPA builds without errors
- Manual: `curl -X POST http://localhost:5174/api/chat -H 'x-tenant-id: <UUID>' -H 'Content-Type: application/json' -d '{"message":"Welche Services bietet ihr an?"}' --no-buffer` — returns streaming response with `{ type: "text", ... }` lines and tool results
- Manual: Open mobile app, send a booking message, see streaming AI response, confirm a slot, verify appointment in DB
- i18n: `cd apps/mobile/messages && for f in *.json; do echo -n "$f: " && jq 'keys | length' "$f"; done` — all 5 locale files have equal key counts

## Observability / Diagnostics

- Runtime signals: Each streaming response includes `{ type: "error", message }` events on OpenAI failures or service layer errors. Tool call names and timing are emitted as `{ type: "tool_call" }` and `{ type: "tool_result" }` events, giving visibility into the AI's reasoning chain.
- Inspection surfaces: `chat_sessions` and `chat_messages` DB tables — a future agent can query the full conversation history, tool calls (jsonb), and tool results (jsonb) for any session. The `/api/chat` endpoint logs errors to stderr.
- Failure visibility: OpenAI API errors (rate limit, timeout, invalid response) are caught and sent as `{ type: "error" }` events to the client. Service layer errors (e.g., `SlotConflictError`) are caught in the tool executor and returned as tool results with error details, letting the AI explain the failure to the user.
- Redaction constraints: `OPENAI_API_KEY` never leaves the server. Customer names/phones in chat messages are stored in the DB but never logged to stdout/stderr.

## Integration Closure

- Upstream surfaces consumed: M1 service layer (`getAvailableSlots()`, `createAppointment()`, `getServices()`, `getStaff()`, `getStaffForService()`), M1 API patterns (`requireTenantId()`, response envelope), `@repo/db` schema + client + tenant helpers, `packages/ui/` components (Card, Avatar, ScrollArea, Skeleton, Button, Input)
- New wiring introduced in this slice: `/api/chat` streaming endpoint → OpenAI SDK → service layer; `mobileFetch()` wrapper → web API; CORS middleware in `hooks.server.ts`; `chat_sessions` + `chat_messages` DB tables; Capacitor iOS scaffolding
- What remains before the milestone is truly usable end-to-end: S02 (customer identity/OTP — currently anonymous guest), S03 (reschedule/cancel), S04 (visual calendar fallback)

## Tasks

- [x] **T01: Add chat DB schema, install OpenAI SDK, and configure Capacitor** `est:1h`
  - Why: Foundation — DB tables for conversation persistence, OpenAI dependency, Capacitor app identity update, mobile i18n locale fix, and CORS middleware are prerequisites for everything else.
  - Files: `packages/db/src/schema/chat.ts`, `packages/db/src/schema/relations.ts`, `packages/db/src/schema/index.ts`, `apps/web/src/hooks.server.ts`, `apps/mobile/capacitor.config.ts`, `apps/mobile/project.inlang/settings.json`
  - Do: Create `chat_sessions` + `chat_messages` tables per research schema spec. Add relations. Export from barrel. Run `drizzle-kit push`. Install `openai` in `apps/web`. Add CORS handler to `hooks.server.ts` for `/api/*` routes allowing Capacitor origins. Update Capacitor config to `com.cuttime.app` / `CUTTIME`. Fix mobile i18n: set `baseLocale: "de"`, add `es`, `fr`, `it` to locales array, create empty locale files. Scaffold Capacitor iOS with `npx cap add ios`.
  - Verify: `pnpm --filter @repo/db test` passes 147 tests. DB tables exist (`drizzle-kit push` succeeds). `apps/mobile/ios/` directory exists. Mobile i18n settings have 5 locales.
  - Done when: Chat tables in DB, OpenAI SDK installed, CORS active, Capacitor configured with iOS scaffolded, mobile i18n fixed.

- [x] **T02: Build AI module — system prompt, tool definitions, tool executor, and streaming orchestration** `est:2h`
  - Why: The core AI integration — translates natural language into structured booking actions via OpenAI function calling. This is the highest-risk component in M002.
  - Files: `apps/web/src/lib/server/ai/tool-schemas.ts`, `apps/web/src/lib/server/ai/tools.ts`, `apps/web/src/lib/server/ai/system-prompt.ts`, `apps/web/src/lib/server/ai/client.ts`, `apps/web/src/lib/server/ai/index.ts`
  - Do: Create `tool-schemas.ts` importing from `zod/v3` with parameter schemas for all 4 tools. Create `tools.ts` with `zodFunction()` definitions and tool executor functions calling M1 service layer directly. Create `system-prompt.ts` with template function accepting tenant name, current date, locale — enforcing D059 (no hallucination), multilingual response, and guided booking flow. Create `client.ts` wrapping OpenAI SDK initialization from `OPENAI_API_KEY` env var. Create `index.ts` with `handleChatTurn()` function that takes conversation messages, runs `client.chat.completions.runTools()` with streaming, and yields `{ type, ... }` events. Implement 20-message sliding window (D053). Handle date resolution for relative dates ("Donnerstag" → next Thursday YYYY-MM-DD).
  - Verify: TypeScript compiles (`pnpm --filter web check`). Tool schemas produce valid JSON Schema via `zodFunction()`. Module exports are importable.
  - Done when: `handleChatTurn()` accepts messages and produces a streaming async iterable of typed events including text chunks, tool calls, tool results, and done/error signals.

- [x] **T03: Build `/api/chat` streaming endpoint with session persistence** `est:1h`
  - Why: Connects the AI module to an HTTP API that the mobile client can call. Persists conversations for context management and future S02 customer linking.
  - Files: `apps/web/src/routes/api/chat/+server.ts`, `apps/web/src/lib/server/ai/session.ts`
  - Do: Create `session.ts` with functions: `getOrCreateSession(db, tenantId, sessionId?, locale?)`, `getSessionMessages(db, sessionId, limit)`, `saveMessage(db, sessionId, tenantId, message)`. Create POST handler in `/api/chat/+server.ts`: extract tenant ID via `requireTenantId()`, validate body `{ message, sessionId?, locale? }`, get/create session, load last 20 messages, call `handleChatTurn()`, stream response as line-delimited JSON via `ReadableStream` + `TextEncoder`, save user message and assistant response + tool calls to DB after completion.
  - Verify: `curl -X POST http://localhost:5174/api/chat -H 'x-tenant-id: <UUID>' -H 'Content-Type: application/json' -d '{"message":"Welche Services bietet ihr an?"}' --no-buffer` returns streaming events. Session and messages appear in DB.
  - Done when: Chat endpoint streams AI responses, persists conversations, handles errors gracefully, and works with seeded tenant data.

- [x] **T04: Build `mobileFetch()` wrapper and tenant resolution for mobile app** `est:30m`
  - Why: The mobile SPA needs a way to call the web API with tenant context, analogous to `adminFetch()`. This is the communication bridge between mobile and server.
  - Files: `apps/mobile/src/lib/api.ts`, `apps/mobile/src/routes/+layout.ts`
  - Do: Create `mobileFetch()` modeled on `adminFetch()` but with absolute URL using `PUBLIC_API_BASE_URL` env var. Add streaming response helper `mobileFetchStream()` that returns an async iterator of parsed JSON lines. Add tenant resolution using the same `resolveTenant()` pattern (by-slug). Configure `PUBLIC_API_BASE_URL` in mobile app's `.env` (default `http://localhost:5174`). Set up tenant context in layout load function using a store or context.
  - Verify: TypeScript compiles. `mobileFetch('/api/services', tenantId)` would correctly construct `http://localhost:5174/api/services` with `x-tenant-id` header.
  - Done when: `mobileFetch()`, `mobileFetchStream()`, and tenant resolution are exported and ready for the chat UI to consume.

- [x] **T05: Build chat UI with streaming display, message bubbles, and typing indicator** `est:2h`
  - Why: The user-facing chat interface — must feel premium (R021) and handle streaming responses smoothly. This is where the user experiences the AI booking conversation.
  - Files: `apps/mobile/src/routes/chat/+page.svelte`, `apps/mobile/src/lib/components/chat/ChatMessage.svelte`, `apps/mobile/src/lib/components/chat/ChatInput.svelte`, `apps/mobile/src/lib/components/chat/ChatToolStatus.svelte`, `apps/mobile/src/routes/+page.svelte`, `apps/mobile/src/routes/+layout.svelte`
  - Do: Create `/chat` route as the main chat page. Build `ChatMessage.svelte` component rendering user/assistant messages with Avatar + Card styling, distinct bubble alignment (user right, assistant left). Build `ChatInput.svelte` with textarea + send button. Build `ChatToolStatus.svelte` showing tool call progress ("Prüfe Verfügbarkeit..."). Wire chat page: send message via `mobileFetchStream()`, parse streaming events, update message list reactively with Svelte 5 runes (`$state`, `$derived`). Implement auto-scroll to bottom on new messages. Add typing/streaming indicator using Skeleton. Redirect home page (`/`) to `/chat`. Update layout for mobile-optimized chat experience.
  - Verify: `pnpm --filter mobile build` succeeds. Chat page renders with input, sends messages, displays streaming response text and tool status indicators.
  - Done when: A user can type a message, see it appear as a bubble, see the AI response stream in character-by-character with tool call indicators, and scroll through conversation history.

- [x] **T06: Add i18n keys for chat UI in all 5 locales** `est:45m`
  - Why: All user-facing strings must be translated (R019). Base locale is `de`, with `en`, `es`, `fr`, `it` translations.
  - Files: `apps/mobile/messages/de.json`, `apps/mobile/messages/en.json`, `apps/mobile/messages/es.json`, `apps/mobile/messages/fr.json`, `apps/mobile/messages/it.json`, chat UI components (to replace hardcoded strings with `m.*()` calls)
  - Do: Audit chat UI components for all user-visible strings (~20-30 keys): chat input placeholder, send button label, tool status messages ("Prüfe Verfügbarkeit...", "Erstelle Termin..."), error messages, welcome message, empty state. Add all keys to `de.json` first (source of truth). Translate to `en.json`, `es.json`, `fr.json`, `it.json`. Replace hardcoded strings in components with paraglide `m.*()` function calls. Run `pnpm paraglide:compile` if needed.
  - Verify: All 5 locale files have equal key counts. `pnpm --filter mobile build` succeeds. No hardcoded German/English strings remain in chat components.
  - Done when: Chat UI is fully internationalized with all 5 locales synchronized.

- [x] **T07: End-to-end integration test — mobile chat to real booking via Capacitor** `est:1h`
  - Why: Proves the complete slice goal: natural language in → real appointment out, on mobile. Retires the primary M002 risk (OpenAI function calling reliability).
  - Files: `apps/mobile/src/routes/chat/+page.svelte` (minor fixes), `apps/web/src/lib/server/ai/` (tuning), `apps/mobile/capacitor.config.ts`
  - Do: Start web dev server. Build mobile app. Run on iOS simulator via `npx cap run ios`. Execute full conversation flow: send "Ich brauche einen Haarschnitt am Donnerstag Nachmittag", observe AI calling `list_services` → `check_availability`, select a suggested slot, confirm booking, verify appointment exists in database. Test English conversation too. Fix any issues discovered during integration (CORS, streaming parsing, date resolution, tool executor errors). Capture evidence of working flow.
  - Verify: Appointment row exists in `appointments` table after chat booking. Conversation persisted in `chat_sessions` + `chat_messages`. AI responded in same language as input. Mobile UI renders correctly on iOS simulator.
  - Done when: A complete booking conversation works end-to-end on iOS simulator, in both German and English, producing a real appointment in the database.

## Files Likely Touched

- `packages/db/src/schema/chat.ts` (new)
- `packages/db/src/schema/relations.ts` (extend)
- `packages/db/src/schema/index.ts` (extend)
- `apps/web/src/hooks.server.ts` (CORS)
- `apps/web/src/lib/server/ai/tool-schemas.ts` (new)
- `apps/web/src/lib/server/ai/tools.ts` (new)
- `apps/web/src/lib/server/ai/system-prompt.ts` (new)
- `apps/web/src/lib/server/ai/client.ts` (new)
- `apps/web/src/lib/server/ai/session.ts` (new)
- `apps/web/src/lib/server/ai/index.ts` (new)
- `apps/web/src/routes/api/chat/+server.ts` (new)
- `apps/mobile/src/lib/api.ts` (new)
- `apps/mobile/src/lib/components/chat/ChatMessage.svelte` (new)
- `apps/mobile/src/lib/components/chat/ChatInput.svelte` (new)
- `apps/mobile/src/lib/components/chat/ChatToolStatus.svelte` (new)
- `apps/mobile/src/routes/chat/+page.svelte` (new)
- `apps/mobile/src/routes/+page.svelte` (modify — redirect to /chat)
- `apps/mobile/src/routes/+layout.svelte` (modify)
- `apps/mobile/src/routes/+layout.ts` (modify — tenant resolution)
- `apps/mobile/capacitor.config.ts` (modify)
- `apps/mobile/project.inlang/settings.json` (modify)
- `apps/mobile/messages/de.json` (extend)
- `apps/mobile/messages/en.json` (extend)
- `apps/mobile/messages/es.json` (new)
- `apps/mobile/messages/fr.json` (new)
- `apps/mobile/messages/it.json` (new)
