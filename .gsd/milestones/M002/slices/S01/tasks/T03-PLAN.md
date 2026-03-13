---
estimated_steps: 4
estimated_files: 3
---

# T03: Build `/api/chat` streaming endpoint with session persistence

**Slice:** S01 — AI Chat Booking — End-to-End
**Milestone:** M002

## Description

Connects the AI module (T02) to an HTTP endpoint that the mobile client can call. The endpoint accepts a message, loads or creates a chat session, feeds conversation history to the AI, and streams the response back as line-delimited JSON. All messages are persisted to the DB for context management and future S02 customer linking.

## Steps

1. Create `apps/web/src/lib/server/ai/session.ts` with session management functions:
   - `getOrCreateSession(db, tenantId, sessionId?, locale?)` — if sessionId provided and exists for this tenant, return it; otherwise create a new session with status `'active'`. Return session row.
   - `getSessionMessages(db, sessionId, limit = 20)` — query `chat_messages` ordered by `createdAt ASC`, limited to last N messages. Return array of `{ role, content, toolCalls, toolResults }`.
   - `saveUserMessage(db, sessionId, tenantId, content)` — insert a message with role `'user'`.
   - `saveAssistantMessage(db, sessionId, tenantId, content, toolCalls?, toolResults?)` — insert a message with role `'assistant'` and optional tool call/result jsonb.
   - Use `tenantDb()` pattern for all queries to ensure tenant isolation.
2. Create `apps/web/src/routes/api/chat/+server.ts` POST handler:
   - Extract tenant ID via `requireTenantId()`.
   - Parse and validate body: `{ message: string, sessionId?: string, locale?: string }` using a zod schema.
   - Resolve tenant name (needed for system prompt) by querying tenants table.
   - Call `getOrCreateSession()` and `getSessionMessages()`.
   - Save the user's message immediately.
   - Call `handleChatTurn()` with conversation history.
   - Return a `new Response(stream)` where `stream` is a `ReadableStream` that writes each event from `handleChatTurn()` as a JSON line (`JSON.stringify(event) + '\n'`).
   - After streaming completes, save the assistant's full response (accumulated text + tool calls + tool results) as a single message.
   - Set response headers: `Content-Type: text/plain; charset=utf-8`, `Cache-Control: no-cache`, `Connection: keep-alive`.
   - Handle errors before streaming starts with standard JSON envelope `{ error }`. Handle errors during streaming with `{ type: 'error' }` event.
3. Add the `OPENAI_API_KEY` to `apps/web/.env` (or prompt user to provide it via `secure_env_collect`). The key must be available as `process.env.OPENAI_API_KEY` or via SvelteKit's `$env/dynamic/private`.
4. Test the endpoint manually: start the dev server, use `curl` with `--no-buffer` to send a chat message, verify streaming events arrive line-by-line, verify session and messages are persisted in the DB.

## Must-Haves

- [ ] POST `/api/chat` accepts `{ message, sessionId?, locale? }` with tenant header
- [ ] Returns streaming `ReadableStream` with line-delimited JSON events
- [ ] Sessions created/loaded from DB with tenant isolation
- [ ] User message saved before AI call; assistant message saved after streaming completes
- [ ] 20-message history loaded from DB and passed to AI (D053)
- [ ] Error responses: JSON envelope before stream starts, `{ type: 'error' }` event during stream
- [ ] `OPENAI_API_KEY` configured server-side

## Verification

- `curl -X POST http://localhost:5174/api/chat -H 'x-tenant-id: <UUID>' -H 'Content-Type: application/json' -d '{"message":"Hallo, welche Dienstleistungen bietet ihr an?"}' --no-buffer` — returns streaming text events
- Query DB: `SELECT * FROM chat_sessions` shows new session; `SELECT * FROM chat_messages WHERE session_id = '...'` shows user + assistant messages
- Error case: omit `x-tenant-id` header → returns `{ "error": "Missing tenant ID" }` with 401
- Error case: empty message → returns 400 validation error

## Observability Impact

- Signals added/changed: Full conversation persistence — every user message and every assistant response (including tool calls/results as jsonb) is stored. This is the primary inspection surface for debugging AI behavior.
- How a future agent inspects this: Query `chat_messages` for a session to see the complete conversation thread. The `toolCalls` jsonb column shows what tools the AI invoked and with what arguments. The `toolResults` jsonb column shows what the service layer returned. Together, these allow replaying any AI decision.
- Failure state exposed: If the OpenAI API fails mid-stream, the error event is both sent to the client and the partial assistant message is saved (with whatever was accumulated). A future agent can find sessions where the last message is an error to identify failure patterns.

## Inputs

- `apps/web/src/lib/server/ai/index.ts` — `handleChatTurn()` from T02
- `packages/db/src/schema/chat.ts` — chat_sessions, chat_messages tables from T01
- `apps/web/src/lib/server/api/utils.ts` — `requireTenantId()`, `validateBody()`
- `packages/db/src/schema/tenants.ts` — tenants table for resolving tenant name

## Expected Output

- `apps/web/src/lib/server/ai/session.ts` — session management CRUD functions
- `apps/web/src/routes/api/chat/+server.ts` — streaming POST endpoint
- `apps/web/.env` — `OPENAI_API_KEY` configured (via secure_env_collect)
