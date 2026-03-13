# S04: Visual Calendar Fallback

**Goal:** When the AI can't resolve a booking conversationally (complex constraints, user preference, or explicit request), an interactive calendar with available time slots appears inline in the chat, and selecting a slot creates a real booking.
**Demo:** A user in the mobile chat says "zeig mir den Kalender" or the AI decides to show the calendar after ambiguous turns → a bottom-sheet drawer slides up with a date picker and available time slots → the user selects a date, picks a service/staff if not already established, taps a slot → the booking is confirmed and appears in the database — all exercised on the running app.

## Must-Haves

- `show_calendar` AI tool defined in zod v3 schema, registered in tool definitions, wired into executor
- System prompt updated with guidance on when to trigger calendar fallback
- `show_calendar` tool result detected client-side and renders interactive calendar instead of text
- Calendar date picker (shadcn Calendar) in a Drawer (vaul-svelte bottom sheet) — mobile-first
- Time slot grid fetched from `GET /api/availability` for the selected date
- Service and staff selectors when not pre-established from conversation context
- Slot selection → booking creation via `POST` to `/api/chat` (triggers `create_appointment` tool for conversation history consistency)
- Manual "calendar" button in chat input bar for user-triggered fallback
- Past dates disabled in calendar; stale slot conflict handled gracefully (SLOT_CONFLICT → reload)
- Calendar locale matches app locale (de-DE, en-US, etc.)
- `show_calendar` tool status shown in ChatToolStatus component
- i18n keys for all new UI strings in all 5 locales (de, en, es, fr, it)
- Customer auth check: anonymous users can view slots but not book

## Proof Level

- This slice proves: integration (AI tool → streaming event → client-side rendering → availability API → booking creation)
- Real runtime required: yes (requires running web API + mobile app; AI tool execution, availability API, and booking creation are exercised against real DB)
- Human/UAT required: yes (calendar UX feel, drawer behavior on mobile, visual polish are human-judged; AI trigger reliability needs conversational testing)

## Verification

- `pnpm --filter web exec vitest run` — all 147+ existing M001 tests pass (no regression)
- Manual: type "zeig mir den Kalender" in chat → `show_calendar` tool fires → drawer opens with calendar
- Manual: tap a date → time slots load from API → select a slot → booking confirmation appears in chat → appointment exists in DB
- Manual: tap calendar icon button in chat input → drawer opens (user-initiated fallback)
- Manual: select past date → disabled, cannot be tapped
- Manual: anonymous user (not authenticated) → can view slots but "book" action shows auth-required message
- `pnpm --filter mobile build` — mobile app builds without errors

## Observability / Diagnostics

- Runtime signals: `show_calendar` tool calls and results logged to `chat_messages` table as jsonb (existing pattern); `[chat] Stream error` console logs on API failures; `GET /api/availability` returns structured `{ data, error }` envelope
- Inspection surfaces: `chat_messages` table — tool_calls and tool_results columns show `show_calendar` invocations with parameters; `GET /api/availability?date=...` can be called directly to verify slot data; browser/simulator devtools show streaming events
- Failure visibility: `SLOT_CONFLICT` (409) error code on stale slot booking attempt; `NOT_AUTHENTICATED` error code when anonymous user tries to book via calendar; tool_result `{ success: false, error, code }` pattern for AI tool failures
- Redaction constraints: customer phone numbers masked in server logs (existing pattern); no new PII surfaces

## Integration Closure

- Upstream surfaces consumed:
  - `apps/web/src/lib/server/ai/tool-schemas.ts` — existing zod v3 tool schema pattern
  - `apps/web/src/lib/server/ai/tools.ts` — `executeToolCall()` dispatch pattern
  - `apps/web/src/lib/server/ai/index.ts` — `buildRunnableTools()` pattern
  - `apps/web/src/lib/server/ai/system-prompt.ts` — `buildSystemPrompt()` for fallback guidance
  - `apps/web/src/lib/server/scheduling/index.ts` — `getAvailableSlots()`
  - `apps/web/src/routes/api/availability/+server.ts` — existing availability API
  - `apps/mobile/src/routes/chat/+page.svelte` — chat page streaming event handler
  - `apps/mobile/src/lib/components/chat/types.ts` — `StreamEvent` type
  - `apps/mobile/src/lib/api.ts` — `mobileFetchJSON()`, `mobileFetchStream()`
  - `apps/mobile/src/lib/customer-context.ts` — `CustomerContextValue`
  - `packages/ui/` — Calendar, Drawer, Button, Badge, ScrollArea, Select, Skeleton, Separator
- New wiring introduced in this slice:
  - `show_calendar` AI tool (schema → definition → executor → system prompt)
  - Client-side `tool_result` handler for `show_calendar` → opens CalendarSlotPicker in Drawer
  - CalendarSlotPicker component → `GET /api/availability` → slot display → booking via chat message
  - Calendar icon button in ChatInput → direct calendar open (no AI round-trip)
  - `@internationalized/date` + `bits-ui` as direct deps of `apps/mobile`
- What remains before the milestone is truly usable end-to-end: **nothing** — S04 is the final slice of M002. After this, all acceptance criteria are met.

## Tasks

- [x] **T01: Add `show_calendar` AI tool (server-side) and update system prompt** `est:1h`
  - Why: The AI needs a tool to trigger the calendar fallback. This is the server-side foundation — schema, definition, executor, and prompt guidance.
  - Files: `apps/web/src/lib/server/ai/tool-schemas.ts`, `apps/web/src/lib/server/ai/tools.ts`, `apps/web/src/lib/server/ai/index.ts`, `apps/web/src/lib/server/ai/system-prompt.ts`, `apps/web/src/lib/server/ai/types.ts`
  - Do: Add `showCalendarParams` zod v3 schema (optional serviceId, staffId, date). Add `show_calendar` tool definition in `getToolDefinitions()` and `buildRunnableTools()`. Add executor handler that calls `getAvailableSlots()` + `getServices()` + `getStaff()` and returns enriched availability data. Update system prompt with calendar fallback guidance (trigger when user asks, or after 2+ ambiguous turns). Update `ChatToolStatus` mapping for `show_calendar`.
  - Verify: `pnpm --filter web exec vitest run` passes (no regression). `pnpm --filter web build` succeeds.
  - Done when: `show_calendar` tool is registered, executable, and returns structured availability data. System prompt instructs AI when to use it.

- [x] **T02: Build CalendarSlotPicker component and wire into chat page** `est:2h`
  - Why: The core UI — a mobile-first bottom-sheet calendar with date picker, service/staff filters, and time slot grid. This is the user-visible product of S04.
  - Files: `apps/mobile/src/lib/components/chat/CalendarSlotPicker.svelte`, `apps/mobile/src/lib/components/chat/types.ts`, `apps/mobile/src/routes/chat/+page.svelte`, `apps/mobile/src/lib/components/chat/ChatInput.svelte`, `apps/mobile/src/lib/components/chat/ChatToolStatus.svelte`, `apps/mobile/package.json`
  - Do: Add `@internationalized/date` and `bits-ui` as direct deps of `apps/mobile`. Create `CalendarSlotPicker.svelte` — a Drawer containing: shadcn Calendar for date selection (past dates disabled via `isDateDisabled`), service Select dropdown, staff Select dropdown (filtered by service), time slot grid (fetched from `GET /api/availability` via `mobileFetchJSON`), loading skeleton while fetching, slot selection triggers booking flow. Wire into `+page.svelte`: detect `show_calendar` tool_result in streaming handler → open drawer with pre-filled context from tool args. Add calendar icon button to `ChatInput` for manual trigger. Add `show_calendar` to `ChatToolStatus` tool descriptions. Extend `StreamEvent` type or use existing `tool_result` detection. Handle calendar locale from app settings.
  - Verify: `pnpm --filter mobile build` succeeds. Manual: calendar drawer opens from both AI trigger and manual button, shows dates and time slots.
  - Done when: CalendarSlotPicker renders in a Drawer, fetches real availability data, and displays selectable time slots for the chosen date.

- [x] **T03: Wire slot selection to booking and handle edge cases** `est:1h`
  - Why: Selecting a slot must create a real appointment. This task closes the loop from visual selection → booking confirmation in the chat, plus handles error cases (stale slots, anonymous users, no availability).
  - Files: `apps/mobile/src/lib/components/chat/CalendarSlotPicker.svelte`, `apps/mobile/src/routes/chat/+page.svelte`
  - Do: On slot selection, send a structured message to the chat (e.g. "Bitte buche [service] bei [staff] am [date] um [time]") that triggers `create_appointment` via the AI — keeps booking in conversation history (per research recommendation). Add auth guard: if `!customerCtx.isAuthenticated`, show inline message directing to phone verification instead of booking. Handle SLOT_CONFLICT: if the AI returns slot conflict, show toast/message and reload slots for that date. Handle empty slots: show "no availability" message with suggestion to try another date. Close drawer after successful booking. Disable "book" interaction while a booking is in flight.
  - Verify: Manual: select slot → booking appears in chat as confirmed appointment → appointment exists in DB. Anonymous user → sees auth-required message. Stale slot → error message + slots reload.
  - Done when: Full flow works: calendar → slot selection → booking confirmation in chat → real DB appointment. Error paths handled gracefully.

- [x] **T04: Add i18n keys for calendar fallback UI in all 5 locales** `est:45m`
  - Why: All new UI strings must be translated per project i18n requirements (de base locale, plus en, es, fr, it).
  - Files: `apps/mobile/messages/de.json`, `apps/mobile/messages/en.json`, `apps/mobile/messages/es.json`, `apps/mobile/messages/fr.json`, `apps/mobile/messages/it.json`
  - Do: Audit all hardcoded strings in CalendarSlotPicker, ChatToolStatus (show_calendar entry), ChatInput (calendar button aria-label), and any error messages. Add keys to `de.json` first (source of truth), then translate to en, es, fr, it. Keys to add: `calendar_title`, `calendar_select_date`, `calendar_select_service`, `calendar_select_staff`, `calendar_available_slots`, `calendar_no_slots`, `calendar_book_slot`, `calendar_loading`, `calendar_slot_conflict`, `calendar_auth_required`, `calendar_any_staff`, `chat_tool_show_calendar`, `chat_calendar_button_aria_label`, and any others discovered during audit. Verify key counts match across all 5 files. Run `pnpm paraglide:compile` if needed.
  - Verify: `for file in apps/mobile/messages/*.json; do echo -n "$file: " && jq 'keys | length' "$file"; done` — all 5 files have same count. `pnpm --filter mobile build` succeeds.
  - Done when: All calendar-related strings use i18n keys. All 5 locale files are synchronized with proper translations.

## Files Likely Touched

- `apps/web/src/lib/server/ai/tool-schemas.ts`
- `apps/web/src/lib/server/ai/tools.ts`
- `apps/web/src/lib/server/ai/index.ts`
- `apps/web/src/lib/server/ai/system-prompt.ts`
- `apps/mobile/src/lib/components/chat/CalendarSlotPicker.svelte` (new)
- `apps/mobile/src/lib/components/chat/types.ts`
- `apps/mobile/src/lib/components/chat/ChatToolStatus.svelte`
- `apps/mobile/src/lib/components/chat/ChatInput.svelte`
- `apps/mobile/src/routes/chat/+page.svelte`
- `apps/mobile/package.json`
- `apps/mobile/messages/de.json`
- `apps/mobile/messages/en.json`
- `apps/mobile/messages/es.json`
- `apps/mobile/messages/fr.json`
- `apps/mobile/messages/it.json`
