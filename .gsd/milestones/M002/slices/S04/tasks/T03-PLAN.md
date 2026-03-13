---
estimated_steps: 5
estimated_files: 3
---

# T03: Wire slot selection to booking and handle edge cases

**Slice:** S04 — Visual Calendar Fallback
**Milestone:** M002

## Description

Close the loop from visual slot selection to a real booking in the database. When a user taps a time slot in the CalendarSlotPicker, send a structured message through the chat that triggers `create_appointment` via the AI — this keeps all bookings in the conversation history for traceability. Handle edge cases: anonymous users can't book, stale slots (SLOT_CONFLICT), no availability, and in-flight booking protection.

## Steps

1. **Implement `handleCalendarBook` in `+page.svelte`**. When a slot is selected, the callback receives `{ staffId, serviceId, staffName, serviceName, date, startTime, endTime }`. Close the drawer, then send a booking message to the chat using the existing `handleSend()` function. The message should be a natural-language booking request the AI can parse, e.g., `"Bitte buche {serviceName} bei {staffName} am {date} um {time}"` (or English equivalent based on locale). The AI will then call `create_appointment` with the exact parameters — keeping the booking in conversation history per the research recommendation.

2. **Add auth guard in CalendarSlotPicker**. Check `customerCtx.isAuthenticated` (passed as prop or read from context). If not authenticated: show the time slots (browsing is allowed), but when a slot is tapped, display an inline message (using a dedicated area in the drawer) indicating that phone verification is required before booking. Do not send the booking message. Include a "verify phone" prompt that the user can understand.

3. **Handle SLOT_CONFLICT after booking attempt**. After sending the booking message, the AI's `create_appointment` tool may return `SLOT_CONFLICT` (the slot was booked between viewing and selecting). When this happens: the error appears as a regular AI message in chat (existing error handling). Additionally, if the calendar drawer is still relevant (user may re-open it), re-fetch availability for the same date to show updated slots. Add a reactive trigger: when a `tool_result` for `create_appointment` has `success: false` and `code: 'SLOT_CONFLICT'`, the calendar can detect this for a reload signal.

4. **Handle empty availability**. In CalendarSlotPicker, when `GET /api/availability` returns an empty `data` array for the selected date: show a "no available slots" message with a suggestion to try another date. Style it clearly so it's not confused with a loading state.

5. **Add in-flight booking protection**. When a slot is tapped and the booking message is being processed (chat `isLoading` is true), disable all slot buttons in the CalendarSlotPicker to prevent double-booking. Re-enable after the booking completes (success or failure). Also close the drawer automatically after the booking message is sent (the user sees the result in the chat).

## Must-Haves

- [ ] Slot selection sends a booking message through the chat (triggers `create_appointment` via AI)
- [ ] Booking appears in conversation history (chat_messages table)
- [ ] Anonymous user sees auth-required message instead of booking
- [ ] Stale slot handled: AI returns error, user sees message in chat
- [ ] Empty availability: clear "no slots" message in calendar
- [ ] In-flight protection: slots disabled while booking is processing
- [ ] Drawer closes after booking message is sent

## Verification

- Manual: authenticate → open calendar → select slot → booking message appears in chat → AI confirms appointment → appointment in DB (`select * from appointments order by created_at desc limit 1`)
- Manual: use app without authenticating → open calendar → see slots → tap a slot → auth-required message shown (no booking sent)
- Manual: (simulate stale slot) book a slot via admin while calendar is open → tap same slot in calendar → AI returns conflict error in chat
- Manual: select a date with no availability → "no slots" message shown
- `pnpm --filter mobile build` — builds without errors

## Observability Impact

- Signals added/changed: Calendar-initiated booking messages are indistinguishable from typed messages in `chat_messages` — the AI handles them identically. The booking's origin (calendar vs. typed) is implicit in the message text pattern.
- How a future agent inspects this: Check `chat_messages` for messages matching the structured booking pattern (e.g., containing "Bitte buche"); the subsequent `create_appointment` tool_result confirms success/failure.
- Failure state exposed: `SLOT_CONFLICT` code visible in tool_result; `NOT_AUTHENTICATED` code if auth guard is somehow bypassed server-side.

## Inputs

- T02 output: CalendarSlotPicker component with `onbook` callback prop
- `apps/mobile/src/routes/chat/+page.svelte` — `handleSend()` function for sending messages, `isLoading` state
- `apps/mobile/src/lib/customer-context.ts` — `isAuthenticated` check
- Existing AI tool handling: `create_appointment` tool returns `SLOT_CONFLICT` code on conflict

## Expected Output

- `apps/mobile/src/routes/chat/+page.svelte` — `handleCalendarBook` wired, in-flight and conflict handling
- `apps/mobile/src/lib/components/chat/CalendarSlotPicker.svelte` — auth guard, empty state, disabled state during booking
