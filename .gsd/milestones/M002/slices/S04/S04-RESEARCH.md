# S04: Visual Calendar Fallback — Research

**Date:** 2026-03-12

## Summary

S04 adds a visual calendar slot picker that appears inline in the chat when the AI can't resolve a booking conversationally. This is the final slice of M002 and covers requirement R009 (Visual Calendar Fallback). The core technical challenge is modest: the scheduling engine (`getAvailableSlots`) and all UI primitives (shadcn Calendar, Drawer, Button, Badge, ScrollArea) already exist. The real work is (1) adding a new `show_calendar` AI tool that triggers the fallback, (2) building a mobile-friendly calendar + time slot picker component that renders inline or as a bottom-sheet in the chat, (3) wiring slot selection back to the existing `create_appointment` flow, and (4) i18n for the new UI strings across 5 locales.

The risk is low because every data layer function is already proven: `getAvailableSlots()` powers the admin's appointment page, `createAppointment()` is exercised by both the admin UI and the AI's `create_appointment` tool, and the chat UI's streaming protocol already supports structured events. The main new complexity is the UI composition — presenting a calendar with time slots in a mobile-first bottom sheet that feels native and premium, and handling the two-way handoff between the AI conversation and the visual picker.

**Primary recommendation:** Build the calendar slot picker as a standalone Svelte component in `apps/mobile/src/lib/components/chat/`, triggered by a new `show_calendar` streaming event type. The AI tool returns structured data (available dates, services, staff) that the chat page renders as an interactive component instead of a text bubble. Slot selection creates a booking using the same `mobileFetchJSON` → `/api/appointments` POST path (or a new dedicated endpoint that reuses the service layer). Keep the bottom-sheet (Drawer) pattern from `vaul-svelte` which is already installed and battle-tested in the admin UI.

## Targeted Requirements

| ID | Class | Role | What S04 Must Deliver |
|---|---|---|---|
| R009 | primary-user-loop | Primary owner | Interactive calendar with available slots appears when AI can't resolve; selecting a slot creates a real booking |

Supporting requirements touched:
- R001 (AI Booking) — calendar fallback is an extension of the conversational booking flow
- R021 (Premium UI) — calendar fallback must match the premium aesthetic established in chat UI

## Recommendation

### Architecture: New AI tool + structured streaming event + client-side component

1. **New `show_calendar` AI tool** — Add to `tool-schemas.ts` and `tools.ts`. The tool accepts optional `serviceId`, `staffId`, and `date` parameters. It calls `getAvailableSlots()` for the requested date (and optionally the next 2-3 days) and returns structured availability data. The system prompt instructs the AI to call this tool when the customer says "show me the calendar" / "zeig mir den Kalender" or when the conversation loop hasn't converged after 2-3 turns.

2. **New `calendar` streaming event type** — Extend `ChatStreamEvent` with a `{ type: 'calendar', data: CalendarFallbackData }` event. When the tool result for `show_calendar` comes back, the `/api/chat` endpoint (or client-side) detects it and emits this structured event. The client renders an interactive component instead of plain text.

3. **CalendarSlotPicker component** — A new component in `apps/mobile/src/lib/components/chat/` that renders inside a Drawer (bottom sheet). Shows a shadcn Calendar for date selection, then a time-slot grid for the selected date, with optional service/staff filters. Selecting a slot triggers booking confirmation.

4. **Booking via existing flow** — Slot selection calls `mobileFetchJSON('/api/appointments', ...)` or reuses the chat's `create_appointment` tool flow. The simpler approach is a direct API call to `POST /api/appointments` since the user has already visually confirmed their choice. Customer identity is injected from the existing `customerContext`.

5. **i18n** — Add calendar-specific keys to all 5 locale files (de, en, es, fr, it).

### Alternative considered: Client-side-only calendar (no AI tool)

A simpler approach would add a "calendar" button to the chat input bar that opens the slot picker directly, bypassing the AI entirely. This is easier but loses the conversational context (AI can pre-filter by service/staff from the conversation) and doesn't fulfill the "AI triggers fallback" requirement. **Rejected** — the AI-triggered approach is richer and matches R009's intent.

### Alternative considered: Full-page calendar route instead of inline/drawer

Navigate to a `/calendar` route for the slot picker instead of rendering inline in chat. This is simpler state-management-wise but breaks the conversational flow — the user loses chat context. **Rejected** — inline Drawer preserves context and feels more native on mobile.

## Don't Hand-Roll

| Problem | Existing Solution | Why Use It |
|---------|------------------|------------|
| Calendar date picker | `packages/ui/calendar` (bits-ui Calendar) | Already used in admin appointments page; proven with `@internationalized/date`; supports locale, custom day snippets |
| Bottom sheet / drawer | `packages/ui/drawer` (vaul-svelte) | Already installed; handles swipe-to-dismiss, snap points, mobile-native feel; used by shadcn-svelte ecosystem |
| Available slot computation | `getAvailableSlots()` in `apps/web/src/lib/server/scheduling/` | Proven engine with 5-layer constraint intersection; used by admin UI and AI tools already |
| Appointment creation | `POST /api/appointments` endpoint + `createAppointment()` service layer | Full booking with advisory locking, conflict detection, buffer time handling |
| API communication | `mobileFetchJSON()` in `apps/mobile/src/lib/api.ts` | Handles tenant ID injection, device token auth, JSON parsing, error handling |
| Time slot display | Tailwind + shadcn Button/Badge primitives | No slot-picker library needed; a simple grid of time buttons is sufficient |
| Service/staff dropdowns | shadcn Select component (`packages/ui/select`) | Already available in UI package; suitable for filter dropdowns |

## Existing Code and Patterns

### Server-side (apps/web)

- `apps/web/src/lib/server/scheduling/index.ts` — `getAvailableSlots(db, tenantId, date, serviceId?, staffId?)` returns `{ staffId, startTime: Date, endTime: Date }[]`. This is the single source of truth for slot availability. The calendar component will call this via the API.
- `apps/web/src/routes/api/availability/+server.ts` — `GET /api/availability?date=YYYY-MM-DD&serviceId=...&staffId=...` returns `{ data: AvailableSlot[] }`. Already exists and validated. The mobile calendar can call this directly instead of going through the AI.
- `apps/web/src/lib/server/ai/tool-schemas.ts` — Zod v3 schemas for all AI tools. New `show_calendar` tool schema goes here following the exact same pattern (import from `zod/v3`, use `.nullable().optional()` for optional fields per D065).
- `apps/web/src/lib/server/ai/tools.ts` — Tool executor with `executeToolCall()` switch/case. New `show_calendar` case dispatches to `getAvailableSlots()` and `getServices()`/`getStaff()` to return enriched data.
- `apps/web/src/lib/server/ai/index.ts` — `buildRunnableTools()` assembles tools with function implementations. Add `show_calendar` here.
- `apps/web/src/lib/server/ai/system-prompt.ts` — System prompt builder. Add guidance for when to invoke `show_calendar` (user request, complex constraints, AI indecision after 2+ turns).
- `apps/web/src/lib/server/ai/types.ts` — `ChatStreamEvent` union type. The `tool_result` event already carries structured data — the client can detect `show_calendar` results and render the calendar component.
- `apps/web/src/routes/api/chat/+server.ts` — Streaming chat endpoint. No changes needed — `show_calendar` tool results flow through the existing `tool_result` event path.

### Client-side (apps/mobile)

- `apps/mobile/src/routes/chat/+page.svelte` — Main chat page. Handles streaming events via `mobileFetchStream()`. The `tool_result` case needs to detect `show_calendar` results and trigger the calendar UI (either inline or via Drawer).
- `apps/mobile/src/lib/components/chat/types.ts` — `StreamEvent` type. May need a new discriminated event type for calendar data, or the existing `tool_result` can be interpreted client-side.
- `apps/mobile/src/lib/components/chat/ChatMessage.svelte` — Message bubble renderer. The calendar should NOT render as a regular message — it should be a distinct inline component or overlay.
- `apps/mobile/src/lib/components/chat/ChatToolStatus.svelte` — Tool status indicators. Add `show_calendar` mapping.
- `apps/mobile/src/lib/api.ts` — `mobileFetchJSON()` for direct API calls (availability, booking). `mobileFetchStream()` for chat.
- `apps/mobile/src/lib/customer-context.ts` — Customer identity for booking. `customerCtx.customer.id`, `customerCtx.deviceToken` needed for authenticated booking.
- `apps/mobile/src/lib/tenant-context.ts` — Tenant context for API calls.

### Admin calendar pattern to follow

- `apps/web/src/routes/admin/appointments/+page.svelte` — Uses `Calendar` from `@repo/ui/components/ui/calendar` with `@internationalized/date` for date values. Uses `today()`, `getLocalTimeZone()`, `type DateValue` for date handling. This is the pattern to replicate in mobile.
- The admin calendar uses `bits-ui` `CalendarPrimitive` for custom day snippets (dot indicators). The mobile calendar may want simpler day rendering (availability vs. no availability) using the same pattern.

### UI components available

- `packages/ui/calendar` — Full calendar with day/month navigation, locale support
- `packages/ui/drawer` — Bottom sheet (vaul-svelte) with swipe, snap points
- `packages/ui/button` — For time slot selection buttons
- `packages/ui/badge` — For service/staff labels
- `packages/ui/scroll-area` — For scrollable time slot list
- `packages/ui/select` — For service/staff filter dropdowns
- `packages/ui/separator` — For visual dividers
- `packages/ui/skeleton` — For loading states while fetching slots

## Constraints

- **Mobile app is SPA** — No server routes. All API calls go to `apps/web`. The calendar must fetch availability from `GET /api/availability` via `mobileFetchJSON()`.
- **`@internationalized/date` not a direct dep of `apps/mobile`** — The admin app added it as a direct dep (D045). The mobile app will likely need it too for `CalendarDate`, `today()`, `getLocalTimeZone()`. Must add via `pnpm --filter mobile add @internationalized/date`. Same for `bits-ui` if custom day snippets are needed (D048 precedent).
- **Zod v3 for tool schemas** — The `show_calendar` tool schema must use `zod/v3` import, not the project's zod v4 (established in tool-schemas.ts header).
- **Customer auth required for booking** — The calendar booking path must check `customerCtx.isAuthenticated` before allowing slot selection → booking. Anonymous users can view slots but not book.
- **Streaming protocol is line-delimited JSON (D063)** — No SSE. The `show_calendar` tool result arrives as a standard `tool_result` event with structured data.
- **Single-tenant (D058)** — Mobile app uses `salon-bella` slug. Tenant ID is resolved in layout and injected via context.
- **Locales: de (base), en, es, fr, it** — All new i18n keys must be added to all 5 locale files.
- **No existing `/api/appointments` POST endpoint for customer-facing use** — The admin uses the form → API pattern. For the calendar fallback, either (a) extend `POST /api/appointments` to accept customer context headers, or (b) create the booking through a new chat message that triggers `create_appointment` tool. Option (b) keeps all bookings flowing through the AI layer for consistency.

## Common Pitfalls

- **Fetching too many dates at once** — Calling `GET /api/availability` for a full month (30 dates) would be 30 API calls. Fetch on-demand: load the selected date's slots, prefetch +1 day. Only fetch when the user taps a date.
- **Calendar date ↔ API date format mismatch** — `@internationalized/date` uses `CalendarDate` objects. The API expects `YYYY-MM-DD` strings. Use the same `formatDate()` helper pattern from the admin page: `${dv.year}-${String(dv.month).padStart(2, '0')}-${String(dv.day).padStart(2, '0')}`.
- **Time display timezone issues** — `getAvailableSlots()` returns UTC Date objects. The API serializes them as ISO strings. The mobile client must display them in the user's local timezone. Use `toLocaleTimeString()` consistently (the admin app does this).
- **Drawer z-index conflicts with chat UI** — The Drawer overlays the chat. Ensure the Drawer's z-index is above the chat ScrollArea. vaul-svelte handles this by default (z-50 in drawer-content.svelte), but verify with the actual mobile rendering.
- **Forgetting bufferMinutes in direct booking** — If booking through `POST /api/appointments` directly (not through AI tool), must include `bufferMinutes` (default 0, per D033). The AI tool handles this automatically.
- **Not disabling past dates in the calendar** — The calendar should only allow selecting today or future dates. Use bits-ui Calendar's `isDateDisabled` prop to prevent past date selection.
- **Stale availability data** — Slots can be booked between when the user views them and when they select one. The booking endpoint returns `SLOT_CONFLICT` error (409) if this happens. Show a user-friendly message and reload slots.
- **Calendar locale mismatch** — The shadcn Calendar accepts a `locale` prop (e.g., `"de-DE"`). Must pass the correct locale from the customer's context or app settings for proper day/month names.

## Open Risks

- **AI tool triggering reliability** — The AI must correctly decide when to call `show_calendar` vs. continuing conversation. The system prompt guidance helps, but the AI might over-trigger (showing calendar when a simple text response would suffice) or under-trigger (continuing a frustrating conversation loop). Mitigated by also providing a manual "calendar" button the user can tap.
- **Slot selection → booking flow complexity** — After a user selects a slot from the calendar, we need to know the service and staff to create the appointment. If the AI conversation hasn't established these yet, the calendar needs its own service/staff selector. This adds UI complexity but is necessary for standalone usability.
- **Performance on low-end devices** — The shadcn Calendar + Drawer + slot grid rendered inside a chat ScrollArea may be heavy on older mobile devices. Monitor rendering performance. If needed, simplify the day rendering (no custom snippets).
- **`POST /api/appointments` auth model** — The existing endpoint uses `x-tenant-id` header (admin-facing). Customer-facing booking through the calendar needs to also set `customerId`. Two options: (a) add a new customer-facing booking endpoint, or (b) route through the chat (send a synthetic message triggering `create_appointment` tool). Option (b) is cleaner for conversation history but adds latency. Option (a) is faster but creates a second booking path.
- **No new endpoint needed if booking goes through chat** — The cleanest architecture: after the user selects a slot in the calendar, send a structured message back to the chat that triggers `create_appointment` via the AI. This keeps all bookings in the conversation history and avoids a separate API path. The tradeoff is the user has to wait for the AI round-trip (~1-2s).

## Skills Discovered

| Technology | Skill | Status |
|------------|-------|--------|
| shadcn-svelte | `exceptionless/exceptionless@shadcn-svelte-components` (120 installs) | available — may help with advanced calendar composition patterns |
| Capacitor | `cap-go/capacitor-skills@capacitor-best-practices` (297 installs) | available — useful for mobile rendering/performance patterns |
| Capacitor | `cap-go/capacitor-skills@capacitor-plugins` (132 installs) | available — haptics feedback on slot selection |

**Recommendation:** None are critical for S04. The shadcn components are well-understood from M001/S06 and the admin calendar. Capacitor haptics for slot selection feedback is a nice-to-have polish item. The user may install `exceptionless/exceptionless@shadcn-svelte-components` if they want more advanced component composition patterns.

## Sources

- Existing admin appointments page (`apps/web/src/routes/admin/appointments/+page.svelte`) — proven Calendar + `@internationalized/date` integration pattern
- shadcn-svelte Calendar component (`packages/ui/src/components/ui/calendar/calendar.svelte`) — bits-ui CalendarPrimitive with custom day snippet support
- vaul-svelte Drawer component (`packages/ui/src/components/ui/drawer/`) — bottom sheet with swipe-to-dismiss, snap points, portal rendering
- M002 AI infrastructure (`apps/web/src/lib/server/ai/`) — tool definitions, executor, streaming protocol, system prompt
- M002 mobile chat UI (`apps/mobile/src/lib/components/chat/`) — streaming event handling, message rendering, tool status display
- `GET /api/availability` endpoint — existing API for slot fetching with service/staff filters
