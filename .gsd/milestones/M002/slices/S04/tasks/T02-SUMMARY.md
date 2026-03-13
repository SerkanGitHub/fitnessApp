---
id: T02
parent: S04
milestone: M002
provides:
  - CalendarSlotPicker component (Drawer with date picker, service/staff selects, time slot grid)
  - Calendar state management and show_calendar tool_result detection in chat page
  - Calendar icon button in ChatInput for user-triggered fallback
  - Calendar-related types (CalendarService, CalendarStaff, AvailabilitySlot, CalendarContext, CalendarBookParams)
  - i18n keys for calendar UI in all 5 locales
key_files:
  - apps/mobile/src/lib/components/chat/CalendarSlotPicker.svelte
  - apps/mobile/src/lib/components/chat/ChatInput.svelte
  - apps/mobile/src/lib/components/chat/types.ts
  - apps/mobile/src/routes/chat/+page.svelte
  - apps/mobile/package.json
key_decisions:
  - Availability slots fetched on-demand per date/filter change with cancellation to prevent stale responses
  - Booking sends a natural language message to the AI ("Bitte buche...") to keep booking in conversation history for T03 to handle via create_appointment tool
  - User-initiated calendar reuses cached services/staff from prior AI call if available; otherwise fetches from /api/services and /api/staff
  - Slots grouped by staff member when no specific staff is selected; flat grid when staff is filtered
patterns_established:
  - CalendarSlotPicker as a standalone Drawer component receiving all data via props (no internal data fetching for services/staff)
  - $effect with cancellation flag for async availability fetch (prevents stale state)
  - Tool result detection pattern in streaming handler (event.name === 'show_calendar') for opening UI components
observability_surfaces:
  - console.error('[calendar] Availability fetch failed:', err) on API failures
  - console.error('[chat] Failed to load calendar data:', err) on user-initiated calendar data load failure
  - slotsError state renders visible error message in UI when availability API fails
  - Loading skeleton visible during slot fetching; empty state message when no slots available
duration: 15m
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T02: Build CalendarSlotPicker component and wire into chat page

**Built mobile-first CalendarSlotPicker Drawer with date picker, service/staff filter dropdowns, and time slot grid; wired into chat page for both AI-triggered and user-triggered calendar fallback.**

## What Happened

1. Added `@internationalized/date` (^3.12.0) and `bits-ui` (^2.16.3) as direct dependencies of `apps/mobile` for Calendar DateValue types and CalendarPrimitive support.

2. Created `CalendarSlotPicker.svelte` in `apps/mobile/src/lib/components/chat/`. Component uses Drawer (vaul-svelte bottom sheet, max 85vh) containing: shadcn Calendar with locale support and past-date disabling via `isDateDisabled` (compares against `today(getLocalTimeZone())`), two Select dropdowns for service and staff filtering, and a ScrollArea with a time slot grid. Slots are fetched on-demand from `GET /api/availability?date=...&serviceId=...&staffId=...` via `mobileFetchJSON` whenever date or filter selections change, with a cancellation flag to prevent stale responses. Loading state shows 8 Skeleton placeholders. Slots grouped by staff member when no specific staff is selected. Slot tap calls `onbook` callback with full booking params.

3. Wired CalendarSlotPicker into `+page.svelte` with calendar state management: `calendarOpen` boolean, `calendarContext` object holding services/staff/preSelected from AI tool result. Streaming event handler detects `tool_result` where `event.name === 'show_calendar'` and `result.success && result.data` → extracts services, staff, preSelected → opens drawer. `handleCalendarBook` callback formats a natural language booking message and sends it to the chat via `handleSend`. `handleCalendarButtonTap` handles user-initiated calendar open, reusing cached context if available or fetching services/staff lists fresh.

4. Added CalendarDays icon button to `ChatInput.svelte` next to the send button, conditionally rendered when `oncalendar` callback is provided. Uses ghost variant with rounded-xl styling matching the send button.

5. Extended `types.ts` with calendar-specific types: `CalendarService`, `CalendarStaff`, `AvailabilitySlot`, `CalendarPreSelected`, `CalendarContext`, and `CalendarBookParams`.

6. Added 9 i18n keys for calendar UI (`calendar_title`, `calendar_description`, `calendar_select_service`, `calendar_select_staff`, `calendar_select_date_hint`, `calendar_select_service_hint`, `calendar_no_slots`, `calendar_slots_error`, `calendar_open_aria_label`) in all 5 locales (de, en, es, fr, it).

## Verification

- `pnpm --filter mobile build` — **builds successfully** (static output to `build/`)
- `pnpm --filter @repo/db exec vitest run` — **182 tests pass** (no regression)
- All 8 must-haves confirmed:
  - `@internationalized/date` and `bits-ui` in `apps/mobile/package.json` ✓
  - CalendarSlotPicker renders in Drawer with Calendar, Select dropdowns, and time slot grid ✓
  - Past dates disabled via `isDateDisabled` checking `date.compare(todayDate) < 0` ✓
  - Slots fetched on-demand from `GET /api/availability` with date/serviceId/staffId params ✓
  - Skeleton loading state (8 placeholders) shown during fetch ✓
  - AI-triggered: `show_calendar` tool_result detection opens drawer with pre-selections ✓
  - User-triggered: calendar icon button in ChatInput calls `oncalendar` → opens drawer ✓
  - Calendar locale passed as prop from `getLocale()` ✓

## Diagnostics

- Availability API failures: `console.error('[calendar] Availability fetch failed:', err)` + `slotsError` renders user-visible error message
- User-initiated data load failures: `console.error('[chat] Failed to load calendar data:', err)`
- Network tab: `GET /api/availability?date=YYYY-MM-DD&serviceId=...&staffId=...` requests visible in devtools
- Component state: Svelte devtools show `selectedDate`, `selectedServiceId`, `selectedStaffId`, `slots`, `slotsLoading`, `slotsError`
- Empty state: "no availability" message shown when API returns empty array

## Deviations

None.

## Known Issues

None.

## Files Created/Modified

- `apps/mobile/package.json` — Added `@internationalized/date` and `bits-ui` as direct dependencies
- `apps/mobile/src/lib/components/chat/CalendarSlotPicker.svelte` — New component: Drawer with Calendar, Select filters, time slot grid
- `apps/mobile/src/lib/components/chat/ChatInput.svelte` — Added CalendarDays icon button with `oncalendar` callback
- `apps/mobile/src/lib/components/chat/types.ts` — Added CalendarService, CalendarStaff, AvailabilitySlot, CalendarPreSelected, CalendarContext, CalendarBookParams types
- `apps/mobile/src/routes/chat/+page.svelte` — Added calendar state, show_calendar tool_result detection, handleCalendarButtonTap, handleCalendarBook, CalendarSlotPicker rendering
- `apps/mobile/messages/de.json` — Added 9 calendar i18n keys
- `apps/mobile/messages/en.json` — Added 9 calendar i18n keys
- `apps/mobile/messages/es.json` — Added 9 calendar i18n keys
- `apps/mobile/messages/fr.json` — Added 9 calendar i18n keys
- `apps/mobile/messages/it.json` — Added 9 calendar i18n keys
- `pnpm-lock.yaml` — Updated with new dependencies
