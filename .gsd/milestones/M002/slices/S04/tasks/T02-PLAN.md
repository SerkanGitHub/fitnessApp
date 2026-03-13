---
estimated_steps: 5
estimated_files: 7
---

# T02: Build CalendarSlotPicker component and wire into chat page

**Slice:** S04 — Visual Calendar Fallback
**Milestone:** M002

## Description

Build the core visual calendar UI — a mobile-first bottom-sheet (Drawer) containing a date picker, service/staff filter dropdowns, and a time slot grid. Wire it into the chat page so it opens when the AI calls `show_calendar` (via tool_result detection) and also when the user taps a calendar icon button in the chat input bar.

## Steps

1. **Add direct dependencies** to `apps/mobile`: `pnpm --filter mobile add @internationalized/date bits-ui`. These are needed for the Calendar component's `DateValue` types and `CalendarPrimitive` for custom day rendering (matching admin app pattern from D045/D048).

2. **Create `CalendarSlotPicker.svelte`** in `apps/mobile/src/lib/components/chat/`. Component structure:
   - Props: `open` (bindable boolean), `tenantId` (string), `deviceToken` (string | null), `preSelectedServiceId?`, `preSelectedStaffId?`, `preSelectedDate?`, `services` (array from tool result), `staff` (array from tool result), `locale` (string), `onbook` callback `(params: { staffId, serviceId, staffName, serviceName, date, startTime, endTime }) => void`.
   - Uses Drawer from `@repo/ui/components/ui/drawer` as the container (bottom sheet with swipe-to-dismiss).
   - Inside Drawer: shadcn Calendar for date selection with `isDateDisabled` rejecting past dates (use `today(getLocalTimeZone())` from `@internationalized/date`). Calendar locale set from prop.
   - Below calendar: Select dropdowns for service and staff (staff filtered by selected service via the services/staff arrays from tool result data — no additional API call needed for the filter itself).
   - Below filters: ScrollArea with time slot grid. Slots fetched from `GET /api/availability?date=YYYY-MM-DD&serviceId=...&staffId=...` via `mobileFetchJSON` when date (or filters) change. Display as a grid of Button elements showing times (e.g., "09:00", "09:15", "14:30"). Use Skeleton for loading state.
   - Slot tap → call `onbook` callback with the slot details.

3. **Add calendar state and handlers to `+page.svelte`**. Add state: `calendarOpen`, `calendarContext` (pre-selections from AI tool result). In the streaming event handler, detect `tool_result` where `event.name === 'show_calendar'` → extract `result.data` → set `calendarContext` with services, staff, pre-selections → set `calendarOpen = true`. Add `handleCalendarBook` callback that sends a booking message to the chat (detailed in T03). Render `CalendarSlotPicker` at the bottom of the page template with bindings.

4. **Add calendar icon button to `ChatInput.svelte`**. Add a secondary icon button (CalendarDays icon from `@lucide/svelte`) next to the send button. When tapped, calls an `oncalendar` callback prop. In `+page.svelte`, wire `oncalendar` to open the calendar drawer with empty pre-selections (user-triggered, no AI context). This requires fetching services and staff lists via `mobileFetchJSON` when the button is tapped (or cached on first load).

5. **Format time slots for display**. Use `toLocaleTimeString()` with the appropriate locale for time formatting. Format: `HH:MM` (24-hour for de/fr/it/es, 12-hour for en based on locale). Group slots by staff member if multiple staff are available, or show a flat grid if a specific staff member is selected.

## Must-Haves

- [ ] `@internationalized/date` and `bits-ui` added as direct deps of `apps/mobile`
- [ ] CalendarSlotPicker renders in a Drawer with date picker, service/staff selects, and time slot grid
- [ ] Past dates disabled in calendar
- [ ] Slots fetched on-demand from `GET /api/availability` when date or filters change
- [ ] Loading skeleton shown while slots are fetching
- [ ] AI-triggered: `show_calendar` tool_result opens drawer with pre-selections
- [ ] User-triggered: calendar icon button in ChatInput opens drawer
- [ ] Calendar locale matches app locale

## Verification

- `pnpm --filter mobile build` — builds without errors
- Manual: open chat → type "zeig mir den Kalender" → AI calls `show_calendar` → drawer slides up with calendar and time slots
- Manual: tap calendar icon button in chat input → drawer opens → select a date → slots load
- Manual: try to select a past date → cannot (disabled)

## Observability Impact

- Signals added/changed: Client-side `console.error` on availability API failures; loading/error states visible in component UI
- How a future agent inspects this: Browser/simulator devtools → Network tab shows `GET /api/availability` requests with parameters and responses; component state visible in Svelte devtools
- Failure state exposed: API error → error message shown in slot grid area; empty slots → "no availability" message

## Inputs

- T01 output: `show_calendar` tool registered and returning `{ dates, services, staff, preSelected }` data
- `apps/mobile/src/routes/chat/+page.svelte` — existing streaming event handler (T01 adds `show_calendar` to ChatToolStatus)
- `apps/mobile/src/lib/api.ts` — `mobileFetchJSON()` for availability API calls
- `apps/mobile/src/lib/customer-context.ts` — `CustomerContextValue` for auth state check
- `packages/ui/components/ui/calendar` — Calendar component
- `packages/ui/components/ui/drawer` — Drawer component
- Admin calendar pattern in `apps/web/src/routes/admin/appointments/+page.svelte` — reference for `@internationalized/date` usage

## Expected Output

- `apps/mobile/src/lib/components/chat/CalendarSlotPicker.svelte` — new component (main deliverable)
- `apps/mobile/src/lib/components/chat/ChatInput.svelte` — calendar icon button added
- `apps/mobile/src/lib/components/chat/types.ts` — updated if needed for calendar context type
- `apps/mobile/src/routes/chat/+page.svelte` — calendar state, event detection, drawer rendering
- `apps/mobile/package.json` — new direct dependencies
