---
id: T03
parent: S06
milestone: M001
provides:
  - RescheduleForm.svelte — reschedule form with date/slot picker for same staff member
  - Reschedule dialog integration on appointment cards (CalendarClockIcon trigger)
  - Cancel AlertDialog confirmation flow with destructive action
  - Conditional action button visibility based on appointment status
  - Cancelled appointment muted/strikethrough visual treatment
key_files:
  - apps/web/src/lib/components/admin/RescheduleForm.svelte
  - apps/web/src/routes/admin/appointments/+page.svelte
  - apps/web/messages/de.json
  - apps/web/messages/en.json
key_decisions:
  - Reschedule fetches availability for the same staffId only (no staff change in reschedule flow) — keeps the form simple and avoids complex multi-step reselection
  - Cancel uses raw adminFetch (not adminFetchJSON) to inspect response status before parsing — allows handling 404 distinctly from other errors
patterns_established:
  - Actionable status set pattern — Set<status> check for showing/hiding action buttons (scheduled, confirmed, in_progress are actionable; cancelled, completed, no_show are not)
  - Cancelled appointment visual treatment — opacity-60 + line-through on content area + muted border/background
observability_surfaces:
  - POST /api/appointments/[id]/reschedule visible in network tab with full request/response payload
  - DELETE /api/appointments/[id] visible in network tab with status code
  - Toast messages surface exact error strings for 409 conflict, 404 not found, and generic errors
  - Appointment status in day view card reflects current state immediately after refetch
duration: 1 session
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T03: Reschedule and cancel appointment actions

**Added reschedule dialog with date/slot picker and cancel AlertDialog confirmation to appointment cards, with conditional visibility and cancelled appointment styling.**

## What Happened

1. Created `RescheduleForm.svelte` as a standalone component following the superforms SPA pattern. The form shows current appointment context (service, staff, date, time) as read-only info, then a date picker defaulting to the appointment's current date, and an availability slot grid fetched from `GET /api/availability`. On submit, calls `POST /api/appointments/[id]/reschedule` with the new startTime/endTime. Handles 409 conflict and 404 not-found as distinct toast errors.

2. Updated the appointments page (`+page.svelte`) with:
   - **Reschedule button** (CalendarClockIcon) on each actionable appointment card, opening a Dialog with the RescheduleForm pre-populated with appointment data
   - **Cancel button** (XIcon) with destructive styling, opening an AlertDialog with confirmation message including customer name, date, and time
   - **Conditional action visibility**: buttons only shown for `scheduled`, `confirmed`, `in_progress` statuses via an `actionableStatuses` Set
   - **Cancelled appointment styling**: muted opacity (60%), line-through on text content, subdued border/background

3. Added 15 new i18n keys to both `de.json` and `en.json` for reschedule and cancel flows. Key counts remain synchronized (159 each).

## Verification

- `pnpm --filter web build` — passes without errors (all imports, types, i18n keys resolve)
- i18n key count: `de.json` = 159, `en.json` = 159 (synchronized)
- Paraglide compilation: `pnpm paraglide:compile` — successful

### Slice-level checks (partial — intermediate task):
- [x] `pnpm --filter web build` — passes
- [x] i18n: key counts match across locales (159 = 159)
- [ ] Manual: calendar renders with day indicators (T01 — not retested)
- [ ] Manual: create new appointment via dialog (T02 — not retested)
- [ ] Manual: reschedule appointment flow (requires running server)
- [ ] Manual: cancel appointment flow (requires running server)
- [ ] Manual: mobile viewport usable (not tested)
- [ ] Manual: conflict toast error (requires running server)

## Diagnostics

- **Reschedule flow**: Network tab shows `POST /api/appointments/[id]/reschedule` with `{ startTime, endTime, staffId }` payload. 409 response triggers conflict toast. 404 triggers not-found toast.
- **Cancel flow**: Network tab shows `DELETE /api/appointments/[id]`. 404 response triggers not-found toast. Success triggers success toast.
- **Action visibility**: Inspect appointment card DOM — action buttons only rendered when status is in actionableStatuses set. Cancelled cards have `opacity-60` and `line-through` classes.

## Deviations

None.

## Known Issues

None.

## Files Created/Modified

- `apps/web/src/lib/components/admin/RescheduleForm.svelte` — new reschedule form component with date picker, availability slot grid, and superforms SPA submission
- `apps/web/src/routes/admin/appointments/+page.svelte` — updated with reschedule dialog, cancel AlertDialog, conditional action buttons, and cancelled appointment visual treatment
- `apps/web/messages/de.json` — added 15 i18n keys for reschedule/cancel flows
- `apps/web/messages/en.json` — added 15 i18n keys for reschedule/cancel flows
