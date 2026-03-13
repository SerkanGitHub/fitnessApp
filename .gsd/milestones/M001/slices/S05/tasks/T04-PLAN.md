---
estimated_steps: 5
estimated_files: 6
---

# T04: Staff detail page — capabilities and shifts management

**Slice:** S05 — Admin Dashboard — Services & Staff
**Milestone:** M001

## Description

Build the staff detail page at `/admin/staff/[id]`. This page shows the selected staff member's info and provides two management sections: (1) Capabilities — which services this staff member can perform, with add/remove controls; (2) Shifts — the weekly shift schedule with per-day time blocks. Capabilities use POST/DELETE to `/api/staff/[id]/capabilities`. Shifts use PUT to `/api/staff/[id]/shifts` with replace-all semantics (D026).

## Steps

1. **Create `+page.ts` load function** — Fetch in parallel: staff member by ID (`GET /api/staff/[id]`), their capabilities (`GET /api/staff/[id]/capabilities`), their shifts (`GET /api/staff/[id]/shifts`), and all services (`GET /api/services`) for the capability assignment dropdown. Redirect to `/admin/staff` if staff member not found.

2. **Build staff detail page** (`+page.svelte`) — Header showing staff name with back navigation to `/admin/staff`. Two-section layout (use `Card` or `Tabs`): Capabilities section and Shifts section. Each section renders its respective extracted component.

3. **Extract `CapabilityManager.svelte`** — Props: `staffId`, `capabilities` (current list), `allServices` (for the dropdown), `tenantId`. Shows assigned services as badges/chips with a remove button (X icon) on each. A `Select` dropdown filters to unassigned services only. "Hinzufügen" (Add) button calls `POST /api/staff/[id]/capabilities` with selected `serviceId`. Remove calls `DELETE /api/staff/[id]/capabilities` with `{ serviceId }`. Toast on add/remove. On success, update the local capabilities list reactively (re-fetch or optimistic update).

4. **Extract `ShiftEditor.svelte`** — Props: `staffId`, `shifts` (current list), `tenantId`. Shows shifts grouped by day of week (Montag through Sonntag). Each day row shows existing shift blocks (start–end) with a remove button and an "add shift" button. Adding a shift shows time inputs (start/end). "Speichern" (Save) button submits the complete shift array via `PUT /api/staff/[id]/shifts` (replace-all per D026). Day labels use i18n. Toast on save success/error.

5. **Add i18n keys** — Staff detail page strings to `de.json` and `en.json`: section titles, day names, capability labels, shift labels, button labels, success/error messages.

## Must-Haves

- [ ] Staff detail page loads staff info, capabilities, and shifts
- [ ] Capabilities section shows assigned services and allows add/remove
- [ ] Capability dropdown only shows unassigned services
- [ ] Shifts section shows weekly schedule grouped by day
- [ ] Shifts can be added/removed per day with time inputs
- [ ] Shift save submits all shifts atomically (PUT replace-all)
- [ ] Toast feedback on capability add/remove and shift save
- [ ] Back navigation to staff list
- [ ] i18n keys in both `de.json` and `en.json`

## Verification

- Dev server: navigate to `/admin/staff/[anna-id]` — see Anna's info, capabilities (Herrenschnitt, Damenschnitt, Färben from seed), and shifts (Mon-Fri 9-18 from seed)
- Remove Färben capability — disappears from badges, appears in dropdown
- Add it back — reappears in badges
- Remove a Monday shift, add a new one (10:00-14:00), save — persists on page reload
- Navigate back to staff list — correct
- `pnpm --filter web build` passes

## Observability Impact

- Signals added/changed: Toast for capability and shift mutations. Network requests to `/api/staff/[id]/capabilities` and `/api/staff/[id]/shifts` visible in devtools.
- How a future agent inspects this: Check the staff detail page for a known staff ID, verify capabilities list and shift display, inspect network calls.
- Failure state exposed: API errors (e.g., duplicate capability 409, invalid reference 400) surfaced in toasts with server error messages.

## Inputs

- `apps/web/src/routes/admin/staff/+page.svelte` — links here via row click
- `apps/web/src/lib/admin/api.ts` — admin fetch wrapper
- `apps/web/src/lib/validation/schemas.ts` — `assignCapabilitySchema`, `setStaffShiftsSchema`, `staffShiftSchema`
- `apps/web/src/routes/api/staff/[id]/capabilities/+server.ts` — GET, POST, DELETE
- `apps/web/src/routes/api/staff/[id]/shifts/+server.ts` — GET, PUT

## Expected Output

- `apps/web/src/routes/admin/staff/[id]/+page.ts` — load function (staff, capabilities, shifts, services)
- `apps/web/src/routes/admin/staff/[id]/+page.svelte` — staff detail page
- `apps/web/src/lib/components/admin/CapabilityManager.svelte` — capability add/remove UI
- `apps/web/src/lib/components/admin/ShiftEditor.svelte` — shift management UI
- `apps/web/messages/de.json` — updated with staff detail i18n keys
- `apps/web/messages/en.json` — updated with staff detail i18n keys
