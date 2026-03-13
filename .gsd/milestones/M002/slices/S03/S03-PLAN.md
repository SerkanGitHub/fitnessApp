# S03: Conversational Reschedule & Cancel

**Goal:** An authenticated customer can reschedule or cancel their upcoming appointments conversationally through the chat — "move my Thursday appointment to Friday" or "cancel my appointment" — with the AI finding their bookings, confirming the action, and executing it.
**Demo:** A returning customer (authenticated via device token) opens the chat, says "cancel my appointment" or "move my appointment to Friday," the AI lists their upcoming appointments, asks for confirmation, executes the change, and reports success. Edge cases (no upcoming appointments, past appointments, no availability for reschedule target) produce clear error messages.

## Must-Haves

- Fix `rescheduleAppointment()` to propagate `customerId` to the new appointment row
- Add `customerId` filter to `getAppointments()` so "my appointments" can be queried
- Three new AI tool schemas: `list_my_appointments`, `reschedule_appointment`, `cancel_appointment`
- Three new tool definitions in `buildRunnableTools()` and executor cases in `executeToolCall()`
- Updated system prompt with reschedule/cancel conversation flow and confirmation requirement
- Chat page passes `deviceToken` to `mobileFetchStream` so the server can resolve the customer
- `ChatToolStatus.svelte` displays status for the 3 new tools
- i18n keys for all 3 new tool statuses in all 5 locales (de, en, es, fr, it)
- Past appointment protection in tool handlers (startTime > now check)
- Contract tests for `customerId` filter on `getAppointments` and `customerId` propagation in `rescheduleAppointment`
- Existing 177 tests pass (no regression)

## Proof Level

- This slice proves: integration (new AI tools wired through the full stack — tool schemas → executor → service layer → DB — with contract tests for the data layer changes)
- Real runtime required: yes — manual conversation testing against OpenAI is the verification path for AI behavior quality (per D061)
- Human/UAT required: yes — conversation quality (confirmation flow, multi-appointment disambiguation, German/English) requires manual testing

## Verification

- `pnpm --filter db test` — all existing tests plus new tests for customerId filter and customerId propagation pass
- Manual: open chat as authenticated customer → say "Meine Termine" → AI calls `list_my_appointments` and shows upcoming appointments
- Manual: say "Termin absagen" → AI confirms which appointment → executes cancel → appointment status is `cancelled` in DB
- Manual: say "Verschiebe meinen Termin auf Freitag" → AI lists appointments, confirms, checks availability, reschedules → new appointment exists in DB with correct `customerId`
- Manual: as unauthenticated user, try reschedule → AI tells user to verify phone first

## Observability / Diagnostics

- Runtime signals: AI tool results include `{ success: true/false, error?, code? }` — same pattern as existing tools. Error codes: `NO_UPCOMING_APPOINTMENTS`, `APPOINTMENT_IN_PAST`, `NOT_AUTHENTICATED`, `SLOT_CONFLICT`, `APPOINTMENT_NOT_FOUND`.
- Inspection surfaces: `chat_messages` table stores full tool call + result history. Query by `sessionId` to replay any conversation. `appointments` table shows status changes (`scheduled` → `cancelled` for cancel; old row `cancelled` + new row `scheduled` for reschedule).
- Failure visibility: Tool result errors are surfaced directly to the AI, which explains them to the customer. Service layer exceptions (`AppointmentNotFoundError`, `SlotConflictError`) are caught and converted to structured error results.
- Redaction constraints: Customer phone numbers appear in appointment data — already present in existing tool results. No new PII exposure.

## Integration Closure

- Upstream surfaces consumed: S01 AI tool infrastructure (`tool-schemas.ts`, `tools.ts`, `index.ts`, `system-prompt.ts`), chat UI (`ChatToolStatus.svelte`, `+page.svelte`), streaming protocol; S02 customer identity (`customer-context.ts`, `getCustomerContext()`), `appointments.customerId` column; M001 service layer (`rescheduleAppointment()`, `cancelAppointment()`, `getAppointments()`, `getStaffById()`, `getServiceById()`)
- New wiring introduced in this slice: 3 new AI tools in tool system; deviceToken injection in chat page connecting S02 customer identity to S01 chat flow; customerId filter in appointment queries
- What remains before the milestone is truly usable end-to-end: S04 (visual calendar fallback) — the conversational booking modification flow is complete after S03, but the visual alternative when AI can't resolve is still missing

## Tasks

- [x] **T01: Fix customerId propagation and add customerId filter with tests** `est:45m`
  - Why: `rescheduleAppointment()` doesn't copy `customerId` to the new appointment, and `getAppointments()` can't filter by customer — both are prerequisites for "my appointments" functionality
  - Files: `apps/web/src/lib/server/appointments/index.ts`, `packages/db/src/__tests__/appointment-layer.test.ts`
  - Do: (1) Add `customerId: oldAppt.customerId` to the insert values in `rescheduleAppointment()`. (2) Add optional `customerId` to `GetAppointmentsOpts` and apply it as a filter condition in `getAppointments()`. (3) Write contract tests: one that creates an appointment with `customerId`, reschedules it, and asserts the new row has the same `customerId`; one that creates appointments for two customers and asserts `getAppointments({ customerId })` returns only the correct customer's appointments.
  - Verify: `pnpm --filter db test` — all existing + new tests pass
  - Done when: `rescheduleAppointment` preserves `customerId`, `getAppointments` supports `customerId` filter, and both are proven by green tests

- [x] **T02: Add 3 new AI tool schemas, definitions, executor cases, and system prompt update** `est:1h`
  - Why: Core slice functionality — defines the AI tools that enable reschedule/cancel conversation flow
  - Files: `apps/web/src/lib/server/ai/tool-schemas.ts`, `apps/web/src/lib/server/ai/tools.ts`, `apps/web/src/lib/server/ai/index.ts`, `apps/web/src/lib/server/ai/system-prompt.ts`
  - Do: (1) Add `listMyAppointmentsParams`, `rescheduleAppointmentParams`, `cancelAppointmentParams` zod v3 schemas in `tool-schemas.ts`. (2) Add 3 handler functions in `tools.ts` — `handleListMyAppointments` (queries by customerId, filters to `scheduled`/`confirmed`, filters out past, enriches with staff/service names), `handleRescheduleAppointment` (validates not past, calls `rescheduleAppointment`, enriches result), `handleCancelAppointment` (validates not past, calls `cancelAppointment`, enriches result). All three check `customerContext.customerId` exists and return `NOT_AUTHENTICATED` error if not. (3) Add 3 executor cases in `executeToolCall()` switch. (4) Add 3 entries in `buildRunnableTools()` following the existing pattern. (5) Update system prompt: add "Reschedule & Cancel" section to conversation flow — list appointments first, confirm which one, then execute. Instruct AI to never modify past/completed/cancelled appointments. Instruct AI to use `check_availability` before `reschedule_appointment` to verify the target slot.
  - Verify: TypeScript compiles (`pnpm --filter web check`), existing tests still pass (`pnpm --filter db test`)
  - Done when: All 3 tools are defined and wired, system prompt includes reschedule/cancel guidance, no regressions

- [x] **T03: Wire deviceToken in chat page, update ChatToolStatus, and add i18n keys for all locales** `est:45m`
  - Why: Connects the client-side to the new tools — without deviceToken the server can't resolve the customer, without i18n keys the tool statuses show raw names
  - Files: `apps/mobile/src/routes/chat/+page.svelte`, `apps/mobile/src/lib/components/chat/ChatToolStatus.svelte`, `apps/mobile/messages/de.json`, `apps/mobile/messages/en.json`, `apps/mobile/messages/es.json`, `apps/mobile/messages/fr.json`, `apps/mobile/messages/it.json`
  - Do: (1) In `+page.svelte`, import `getCustomerContext`, get `deviceToken`, pass it as 4th arg to `mobileFetchStream`. (2) In `ChatToolStatus.svelte`, add 3 new entries to `toolDescriptions`: `list_my_appointments`, `reschedule_appointment`, `cancel_appointment`. (3) Add i18n keys `chat_tool_list_my_appointments`, `chat_tool_reschedule_appointment`, `chat_tool_cancel_appointment` to all 5 locale files (de, en, es, fr, it). Verify key counts match across all locales.
  - Verify: `pnpm --filter mobile build` succeeds, i18n key counts match across all 5 locale files (`jq 'keys | length'`), all 177+ existing tests pass
  - Done when: Chat page sends deviceToken, tool status UI shows localized descriptions for all 7 tools, all locale files are synchronized

## Files Likely Touched

- `apps/web/src/lib/server/appointments/index.ts`
- `packages/db/src/__tests__/appointment-layer.test.ts`
- `apps/web/src/lib/server/ai/tool-schemas.ts`
- `apps/web/src/lib/server/ai/tools.ts`
- `apps/web/src/lib/server/ai/index.ts`
- `apps/web/src/lib/server/ai/system-prompt.ts`
- `apps/mobile/src/routes/chat/+page.svelte`
- `apps/mobile/src/lib/components/chat/ChatToolStatus.svelte`
- `apps/mobile/messages/de.json`
- `apps/mobile/messages/en.json`
- `apps/mobile/messages/es.json`
- `apps/mobile/messages/fr.json`
- `apps/mobile/messages/it.json`
