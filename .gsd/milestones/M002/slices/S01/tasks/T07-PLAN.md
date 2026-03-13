---
estimated_steps: 5
estimated_files: 4
---

# T07: End-to-end integration test — mobile chat to real booking via Capacitor

**Slice:** S01 — AI Chat Booking — End-to-End
**Milestone:** M002

## Description

Proves the complete slice goal: natural language input → real appointment in the database, exercised on mobile via Capacitor. This is the acceptance test for S01 and retires the primary M002 risk (OpenAI function calling reliability for German input). Any bugs discovered during integration are fixed in-place.

## Steps

1. Ensure prerequisites: web dev server running with seeded data (`pnpm --filter web dev`), `OPENAI_API_KEY` configured, database has seed tenant + services + staff + studio hours + shifts. Build the mobile app: `pnpm --filter mobile build`.
2. Sync and run on iOS simulator: `cd apps/mobile && npx cap sync ios && npx cap run ios`. If Xcode is not available or iOS sim fails, fall back to browser-based testing (`pnpm --filter mobile dev` + open in browser) — document the limitation. The core integration (mobile fetch → API → AI → booking) works the same in browser.
3. Execute the German booking flow: Type "Ich brauche einen Haarschnitt am Donnerstag Nachmittag". Observe: AI calls `list_services` to find the haircut service, calls `check_availability` with the resolved Thursday date, presents available slots with staff names, asks for confirmation. Provide customer name when asked. Confirm the booking. Verify: `SELECT * FROM appointments ORDER BY created_at DESC LIMIT 1` shows the new appointment with correct service, staff, and time.
4. Execute the English booking flow: Start a new conversation. Type "I'd like to book a haircut for Friday morning". Observe: AI responds in English, follows the same tool-calling flow. Verify appointment created.
5. Fix any issues discovered: common problems include CORS headers not matching Capacitor origin, streaming parser dropping incomplete chunks, date resolution producing wrong date for relative references, tool executor not handling edge cases (no available slots, unknown service). After fixes, re-verify both flows. Document any AI behavior quirks or tuning applied to the system prompt.

## Must-Haves

- [ ] German booking conversation completes with real appointment in DB
- [ ] English booking conversation completes with real appointment in DB
- [ ] AI responds in the same language as the user's input
- [ ] Streaming text displays incrementally in the chat UI
- [ ] Tool call indicators visible during AI tool execution
- [ ] Session persisted in `chat_sessions`, messages in `chat_messages`
- [ ] No regressions: `pnpm --filter @repo/db test` passes 147 tests
- [ ] Mobile app runs (iOS simulator or browser fallback)

## Verification

- DB query: `SELECT a.id, a.customer_name, s.name as service, st.name as staff, a.start_time FROM appointments a JOIN services s ON a.service_id = s.id JOIN staff st ON a.staff_id = st.id ORDER BY a.created_at DESC LIMIT 2` — shows 2 appointments from the test conversations
- DB query: `SELECT count(*) FROM chat_sessions` — at least 2 sessions
- DB query: `SELECT role, content FROM chat_messages WHERE session_id = '...' ORDER BY created_at` — shows user/assistant message pairs with tool calls
- `pnpm --filter @repo/db test` — 147 tests pass
- `pnpm --filter web build` — builds
- `pnpm --filter mobile build` — builds

## Observability Impact

- Signals added/changed: None new — this task validates that all observability from T01-T06 works in practice. Chat sessions, messages, tool calls, and tool results should all be queryable.
- How a future agent inspects this: The DB tables populated by this integration test serve as reference data. A future agent can examine the `chat_messages.tool_calls` and `chat_messages.tool_results` jsonb columns to understand what a real booking conversation looks like.
- Failure state exposed: If the AI fails to book, the `chat_messages` table shows exactly where the conversation went wrong — which tool was called, what it returned, and what the AI said next.

## Inputs

- All T01-T06 outputs — complete stack from DB to UI
- Seed data in database (tenant, services, staff, hours, shifts from M001)
- `OPENAI_API_KEY` configured in `apps/web/.env`

## Expected Output

- At least 2 real appointments in the database created via chat conversation
- At least 2 chat sessions with full message history persisted
- Any bug fixes applied to: `apps/web/src/lib/server/ai/` (prompt tuning, tool executor fixes), `apps/mobile/src/routes/chat/+page.svelte` (streaming parse fixes), `apps/web/src/hooks.server.ts` (CORS fixes)
- Confidence that OpenAI function calling works reliably for German and English salon booking conversations
