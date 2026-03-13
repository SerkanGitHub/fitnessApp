---
id: T03
parent: S04
milestone: M002
provides:
  - Calendar slot selection → booking message → create_appointment via AI flow
  - Auth guard preventing unauthenticated booking in CalendarSlotPicker
  - SLOT_CONFLICT detection with automatic availability reload signal
  - In-flight booking protection (disabled slots during chat processing)
  - Enhanced empty availability state with suggestion to try another date
key_files:
  - apps/mobile/src/routes/chat/+page.svelte
  - apps/mobile/src/lib/components/chat/CalendarSlotPicker.svelte
  - apps/mobile/messages/de.json
key_decisions:
  - Auth guard is client-side in CalendarSlotPicker (shows inline banner on slot tap when !isAuthenticated) — server-side create_appointment already has NOT_AUTHENTICATED guard as backup
  - SLOT_CONFLICT handled via reloadSignal counter prop — CalendarSlotPicker watches it and bumps fetchVersion to re-trigger the availability $effect without duplicating date/filter dependencies
  - Used destructive color tokens for auth-required banner instead of nonexistent warning tokens — the design system only has primary/secondary/destructive/muted/accent
patterns_established:
  - reloadSignal counter pattern for parent-to-child reactive data refresh signals without re-rendering entire component
  - Booking messages sent as natural language ("Bitte buche: ...") through handleSend() to keep bookings in conversation history — AI parses and calls create_appointment
observability_surfaces:
  - Calendar-initiated bookings appear in chat_messages as user messages matching pattern "Bitte buche: {service} bei {staff} am {date} um {time}"
  - SLOT_CONFLICT visible in tool_result events (success: false, code: 'SLOT_CONFLICT')
  - Auth guard bypass attempts caught server-side by create_appointment's NOT_AUTHENTICATED code
duration: 20min
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T03: Wire slot selection to booking and handle edge cases

**Wired calendar slot selection to AI booking via chat message, added auth guard, SLOT_CONFLICT reload, empty-state enhancement, and in-flight protection.**

## What Happened

Implemented the full loop from visual slot selection to real booking:

1. **handleCalendarBook** in `+page.svelte` closes the drawer and sends a structured German booking message (`"Bitte buche: {service} bei {staff} am {date} um {time}"`) through `handleSend()`. The AI parses this and calls `create_appointment`, keeping the booking in conversation history.

2. **Auth guard** in CalendarSlotPicker via new `isAuthenticated` prop. Unauthenticated users can browse slots freely, but tapping a slot shows an inline destructive-styled banner with `calendar_auth_required` message instead of triggering a booking.

3. **SLOT_CONFLICT handling** — the `tool_result` handler in `+page.svelte` detects `create_appointment` failures with `code: 'SLOT_CONFLICT'` and increments `calendarReloadSignal`. CalendarSlotPicker watches this via a `reloadSignal` prop and bumps an internal `fetchVersion` counter, which the availability fetch `$effect` depends on — triggering a re-fetch for the same date/filters.

4. **Empty availability enhancement** — the "no slots" state now shows two lines: the existing `calendar_no_slots` message plus a new `calendar_no_slots_try_other` suggestion ("Try a different date or adjust your filters").

5. **In-flight protection** — `bookingDisabled={isLoading}` prop disables all slot buttons while the chat is processing. `handleSlotTap` also early-returns if `bookingDisabled`. The drawer closes immediately after sending the booking message.

6. **i18n** — Added 2 new keys (`calendar_auth_required`, `calendar_no_slots_try_other`) to all 5 locales (de, en, es, fr, it), compiled paraglide successfully.

## Verification

- `pnpm --filter mobile build` — passes cleanly
- `pnpm --filter db exec vitest run` — all 182 tests pass (no regression)
- i18n key sync verified: all 5 locale files at 44 keys with matching key sets
- Manual verification requires running app with backend (deferred to user — dev server not started per project guidelines)

### Slice verification checks:
- [x] `pnpm --filter mobile build` — mobile app builds without errors
- [x] `pnpm --filter db exec vitest run` — 182 tests pass (no regression; web app has no vitest setup)
- [ ] Manual: "zeig mir den Kalender" → show_calendar → drawer opens (needs running app)
- [ ] Manual: tap slot → booking message in chat → appointment in DB (needs running app)
- [ ] Manual: calendar icon button → drawer opens (needs running app)
- [ ] Manual: past date disabled (needs running app)
- [ ] Manual: anonymous user → auth-required message (needs running app)

## Diagnostics

- Calendar-initiated bookings: `SELECT * FROM chat_messages WHERE content LIKE 'Bitte buche:%' ORDER BY created_at DESC`
- SLOT_CONFLICT inspection: tool_result events with `{ success: false, code: 'SLOT_CONFLICT' }` in streaming responses
- Auth guard: client-side `showAuthMessage` state visible in Svelte devtools; server-side fallback via `NOT_AUTHENTICATED` code in create_appointment tool_result

## Deviations

- Used `bg-destructive/10` + `text-destructive` for auth-required banner instead of `warning` tokens — the design system (`packages/ui/src/globals.css`) has no `--warning` CSS variable defined. Destructive tokens are the closest available semantic match.

## Known Issues

None.

## Files Created/Modified

- `apps/mobile/src/routes/chat/+page.svelte` — Added `calendarReloadSignal` state, SLOT_CONFLICT detection in tool_result handler, passed `isAuthenticated`/`bookingDisabled`/`reloadSignal` props to CalendarSlotPicker
- `apps/mobile/src/lib/components/chat/CalendarSlotPicker.svelte` — Added `isAuthenticated`, `bookingDisabled`, `reloadSignal` props; auth guard in `handleSlotTap`; `showAuthMessage` state with inline banner; `fetchVersion` counter for reload signal; `disabled` on slot buttons; enhanced empty-state with suggestion
- `apps/mobile/messages/de.json` — Added `calendar_auth_required`, `calendar_no_slots_try_other`
- `apps/mobile/messages/en.json` — Added `calendar_auth_required`, `calendar_no_slots_try_other`
- `apps/mobile/messages/es.json` — Added `calendar_auth_required`, `calendar_no_slots_try_other`
- `apps/mobile/messages/fr.json` — Added `calendar_auth_required`, `calendar_no_slots_try_other`
- `apps/mobile/messages/it.json` — Added `calendar_auth_required`, `calendar_no_slots_try_other`
