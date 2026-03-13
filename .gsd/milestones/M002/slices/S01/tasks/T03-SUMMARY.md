---
id: T03
parent: S01
milestone: M002
provides:
  - POST /api/chat streaming endpoint with line-delimited JSON events
  - Chat session CRUD (getOrCreateSession, getSessionMessages, saveUserMessage, saveAssistantMessage)
  - Full conversation persistence (user + assistant messages with tool calls/results as jsonb)
key_files:
  - apps/web/src/lib/server/ai/session.ts
  - apps/web/src/routes/api/chat/+server.ts
key_decisions:
  - "Session ID emitted as first streaming event { type: 'session', sessionId } so client can track conversations without a separate create-session call"
  - "Assistant message saved after stream completes (even on error) — partial content is preserved for diagnostics"
  - "getSessionMessages uses DESC + reverse pattern to get last N messages in chronological order efficiently"
patterns_established:
  - "Streaming endpoint returns ReadableStream with newline-delimited JSON; each line is JSON.stringify(event) + '\\n'"
  - "Session management uses tenantDb() for all queries — same tenant isolation pattern as services/staff/appointments"
  - "Error before stream starts → JSON envelope response; error during stream → { type: 'error' } event"
observability_surfaces:
  - "chat_sessions table: query by tenant_id to see all sessions, check status and locale"
  - "chat_messages table: query by session_id ORDER BY created_at to replay full conversation including tool_calls and tool_results jsonb"
  - "Streaming error events include code field (CLIENT_INIT_ERROR, RATE_LIMIT, TIMEOUT, etc.) for classification"
  - "console.error('[chat] ...') for server-side error logging with structured prefix"
duration: 1 session
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T03: Build `/api/chat` streaming endpoint with session persistence

**Created POST `/api/chat` endpoint that streams AI responses as line-delimited JSON and persists all messages to the database with full tool call/result tracing.**

## What Happened

Built two files:

1. **`session.ts`** — Session management CRUD layer with 4 functions:
   - `getOrCreateSession()` — loads existing session by ID+tenant or creates new active session
   - `getSessionMessages()` — fetches last N messages in chronological order (DESC + reverse pattern)
   - `saveUserMessage()` — persists user input before AI call
   - `saveAssistantMessage()` — persists AI response with optional toolCalls/toolResults jsonb

2. **`+server.ts`** — POST handler that:
   - Validates request body (`{ message, sessionId?, locale? }`) with zod v4
   - Resolves tenant name for system prompt
   - Creates/loads session, saves user message immediately
   - Streams AI response via `ReadableStream` with line-delimited JSON
   - Emits `{ type: 'session', sessionId }` first so client can track the conversation
   - Accumulates text/toolCalls/toolResults during streaming
   - Saves complete assistant message after stream ends (even partial on error)

Also attempted to configure OPENAI_API_KEY via `secure_env_collect` — user skipped, so the key is not yet in `.env`. The endpoint correctly handles this as a `CLIENT_INIT_ERROR` event.

## Verification

- ✅ `pnpm --filter @repo/db test` — 147 tests pass
- ✅ `pnpm --filter web build` — builds without errors
- ✅ `pnpm --filter mobile build` — builds without errors
- ✅ Error case: omit `x-tenant-id` → `{ "error": "Missing tenant ID" }` (401 implied by requireTenantId)
- ✅ Error case: empty message → `{ "error": "message: Message cannot be empty" }` (400)
- ✅ Error case: missing message field → `{ "error": "message: Invalid input: expected string, received undefined" }` (400)
- ✅ Streaming: `curl -X POST ... --no-buffer` returns `{ type: "session", sessionId }` then `{ type: "error", message, code: "CLIENT_INIT_ERROR" }` (expected since OPENAI_API_KEY not set)
- ✅ DB persistence: `chat_sessions` has new row with correct tenant_id and status 'active'; `chat_messages` has both user message (with content) and assistant message (empty, error path)
- ⏳ Full AI streaming with real OpenAI responses — blocked on OPENAI_API_KEY (to be configured before T04/T05 verification)
- ⏳ i18n key count check — not applicable to this task (no UI changes)

## Diagnostics

- **Session inspection**: `SELECT * FROM chat_sessions WHERE tenant_id = '<uuid>'` — shows all sessions
- **Message replay**: `SELECT * FROM chat_messages WHERE session_id = '<uuid>' ORDER BY created_at` — shows full conversation with tool_calls/tool_results jsonb
- **Error tracing**: Find failed sessions by checking for assistant messages with null/empty content, or look for error events in streaming responses
- **Server logs**: `[chat]` prefix on all console.error calls — grep for `[chat] Session creation failed`, `[chat] Failed to save user message`, `[chat] Streaming error`, `[chat] Failed to save assistant message`

## Deviations

- Added `{ type: 'session', sessionId }` as the first streaming event — not in original plan but necessary for the client to know which session to track. Also set `X-Chat-Session-Id` response header as secondary signal.
- Dev server requires `source .env && export DATABASE_URL` before `pnpm dev` because `packages/db/client.ts` reads `process.env.DATABASE_URL` directly (not via Vite's env system). This is a pre-existing pattern, not introduced by this task.

## Known Issues

- OPENAI_API_KEY not configured — user skipped `secure_env_collect`. Full AI streaming verification deferred until key is available. The endpoint handles this gracefully with a `CLIENT_INIT_ERROR` event.
- Dev server DATABASE_URL loading requires manual env export — pre-existing issue in the db package's `getDb()` singleton which reads `process.env` directly.

## Files Created/Modified

- `apps/web/src/lib/server/ai/session.ts` — Session management CRUD (getOrCreateSession, getSessionMessages, saveUserMessage, saveAssistantMessage)
- `apps/web/src/routes/api/chat/+server.ts` — POST streaming endpoint with request validation, session management, AI orchestration, and response persistence
