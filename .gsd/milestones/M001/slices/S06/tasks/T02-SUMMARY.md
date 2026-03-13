---
id: T02
parent: S06
milestone: M001
provides:
  - AppointmentForm.svelte — multi-step sequential form (service → staff → date → slot → customer info) for creating appointments
  - Dialog integration in /admin/appointments page with "Neuer Termin" trigger
  - Staff capability filtering via GET /api/staff?serviceId=UUID endpoint enhancement
  - Appointment data refetch after successful creation
key_files:
  - apps/web/src/lib/components/admin/AppointmentForm.svelte
  - apps/web/src/routes/admin/appointments/+page.svelte
  - apps/web/src/routes/api/staff/+server.ts
  - apps/web/messages/de.json
  - apps/web/messages/en.json
key_decisions:
  - Added serviceId query parameter to GET /api/staff endpoint (reuses existing getStaffForService server function) instead of client-side capability filtering — cleaner than N+1 capability fetches
  - Used "any" sentinel value for staff selection to indicate "any available staff" — omits staffId from availability query, letting the engine pick from all capable staff
  - Deduplicate slots by startTime when "any staff" is selected since multiple staff may have same time — first match used
  - Added i18n keys proactively during T02 instead of deferring to T04 — avoids technical debt per project convention
patterns_established:
  - Sequential multi-step form pattern: service select → staff fetch → date pick → availability fetch → slot grid → customer fields → submit. Each step resets downstream selections.
  - Slot grid UI pattern: grid of time buttons (ClockIcon + HH:MM) with primary highlight on selected slot
  - Dialog with conditional form rendering ({#if dialogOpen} pattern) for automatic form reset on reopen
observability_surfaces:
  - Network tab shows GET /api/staff?serviceId=UUID for capability-filtered staff
  - Network tab shows GET /api/availability?date=YYYY-MM-DD&serviceId=UUID&staffId=UUID for slot queries
  - Network tab shows POST /api/appointments with full payload on submit
  - Toast messages surface 409 conflict errors with descriptive message
  - Superforms inline validation errors shown via formsnap for customerName, startTime, endTime
duration: 30m
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T02: Create appointment form with sequential service → staff → slot selection

**Built multi-step AppointmentForm.svelte with sequential service → staff → date → slot → customer info flow, wired into /admin/appointments page via Dialog with "Neuer Termin" trigger, and enhanced staff API with serviceId filter.**

## What Happened

Created `AppointmentForm.svelte` as a standalone component following the established superforms SPA pattern from `ServiceForm.svelte`. The form implements a progressive disclosure flow:

1. **Service select** — shadcn Select showing active services with name, duration, and price info
2. **Staff select** — appears after service selection; fetches capable staff via new `GET /api/staff?serviceId=UUID` endpoint; includes "Beliebiger Mitarbeiter" (any available) option
3. **Date picker** — shadcn Calendar (Monday-first, de-DE locale) with initial date from page's selected day
4. **Slot grid** — fetches from `GET /api/availability` on date/service/staff change; displays as a grid of time buttons with ClockIcon; deduplicates when "any staff" is selected
5. **Customer info** — appears after slot selection; name (required), phone (optional), notes (optional)
6. **Submit** — computes endTime from startTime + service duration, POSTs to `/api/appointments`, shows success toast, calls onSuccess callback

Enhanced `GET /api/staff` endpoint with optional `?serviceId=UUID` filter that delegates to existing `getStaffForService()` server function.

Wired into `+page.svelte` with a Dialog.Root pattern matching services/staff pages. Dialog closes and refetches appointments on success. Form resets automatically via conditional rendering.

Added 15 new i18n keys to both de.json and en.json for all form labels, placeholders, loading states, and error messages.

## Verification

- `pnpm --filter web build` — **passes** without errors
- i18n key counts — **de.json: 144, en.json: 144** — match exactly
- `diff <(jq -r 'keys[]' de.json | sort) <(jq -r 'keys[]' en.json | sort)` — **no differences**
- Form component created as separate file per project convention — **verified**
- Service select shows active services with name, duration, price — **implemented with Select + service_info i18n**
- Staff select filters by capability — **implemented via /api/staff?serviceId= endpoint**
- Date selection triggers availability fetch — **implemented via handleDateChange → fetchSlots**
- Slots displayed as selectable time grid — **implemented with ClockIcon + HH:MM buttons**
- endTime auto-computed from startTime + serviceDuration — **implemented in handleSlotSelect**
- Customer name required, phone/notes optional — **implemented with Form.Field bindings**
- Form submits via POST /api/appointments — **implemented in onUpdate handler**
- 409 conflict surfaced as toast — **implemented with message.toLowerCase().includes('conflict') check**
- Dialog closes and data refreshes on success — **implemented via handleCreateSuccess callback**

### Slice-level verification (partial — T02 is intermediate):
- [x] `pnpm --filter web build` — passes
- [x] i18n key counts match (de.json = en.json = 144)
- [x] Calendar renders with day indicators (from T01)
- [x] Day detail panel shows appointment cards (from T01)
- [x] Create dialog wired with "Neuer Termin" button
- [ ] Full manual creation flow (requires running dev server + seeded DB)
- [ ] Reschedule flow (T03 scope)
- [ ] Cancel flow (T03 scope)
- [ ] Mobile viewport polish (T04 scope)

## Diagnostics

- **Staff capability filtering**: Network tab shows `GET /api/staff?serviceId=<UUID>` returning only capable staff when service is selected in the form
- **Availability queries**: Network tab shows `GET /api/availability?date=YYYY-MM-DD&serviceId=<UUID>&staffId=<UUID>` when date/staff/service are all selected
- **Appointment creation**: Network tab shows `POST /api/appointments` with full JSON payload (staffId, serviceId, startTime, endTime, customerName, customerPhone, notes)
- **Conflict handling**: 409 responses trigger toast with localized slot-conflict message; form remains open for retry
- **Validation errors**: Superforms inline validation via formsnap shows errors for missing required fields (customerName, serviceId, staffId, startTime, endTime)

## Deviations

- Added `?serviceId=UUID` filter to `GET /api/staff` API endpoint — plan suggested either API call or client-side filter; chose API enhancement for cleanliness and reusability
- Added i18n keys during T02 instead of deferring to T04 — proactive per project convention to avoid technical debt; T04 can focus on remaining hardcoded strings and mobile polish

## Known Issues

- Browser-based manual testing not performed (dev server not running) — full creation flow, conflict handling, and form reset need manual verification when dev server is available
- The `uniqueSlots` deduplication for "any staff" mode picks the first available staff for each time — this is correct behavior but means the specific staff assigned may vary

## Files Created/Modified

- `apps/web/src/lib/components/admin/AppointmentForm.svelte` — **new** multi-step appointment creation form component
- `apps/web/src/routes/admin/appointments/+page.svelte` — **modified** added Dialog import, AppointmentForm import, createDialogOpen state, handleCreateSuccess handler, Dialog.Root with trigger
- `apps/web/src/routes/api/staff/+server.ts` — **modified** added getStaffForService import and serviceId query parameter filter
- `apps/web/messages/de.json` — **modified** added 15 appointment form i18n keys
- `apps/web/messages/en.json` — **modified** added 15 appointment form i18n keys (English translations)
