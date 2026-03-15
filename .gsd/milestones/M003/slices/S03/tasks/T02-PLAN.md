---
estimated_steps: 7
estimated_files: 8
---

# T02: API endpoints, AI booking integration, admin no-show button, and notifications

**Slice:** S03 — No-Show Reputation & Deposit Escalation
**Milestone:** M003

## Description

Wire the reputation service into the runtime: create API endpoints for marking no-show and managing customer reputation, integrate `isDepositRequired` into the AI booking flow, add no-show warning notification template and dispatch function, and add a "Mark No-Show" action button to the admin appointments page. This task makes the reputation system operational end-to-end.

## Steps

1. **Create `PATCH /api/appointments/[id]/status` endpoint** — Validate tenant ID, appointment UUID, and status body via `updateAppointmentStatusSchema`. Verify current status allows transition to `no_show` (only from `scheduled`, `confirmed`, `in_progress`). Update appointment status. If new status is `no_show`, call `recordNoShow(db, tenantId, appointment.customerId)`. If threshold was just crossed, fire `notifyNoShowWarning` (fire-and-forget). Return updated appointment.

2. **Create `GET /api/customers` endpoint** — Tenant-scoped list of customers with reputation fields (`noShowCount`, `lastNoShowAt`, `depositRequiredOverride`). Include basic customer info (id, name, phone). Support optional `?withNoShowOnly=true` filter. Return `{ data: customers[] }`.

3. **Create `PATCH /api/customers/[id]/reputation` endpoint** — Accept `{ action: 'reset' }` body. Call `resetReputation(db, tenantId, customerId)`. Optionally accept `{ action: 'reset', clearOverride: true }` to also clear `depositRequiredOverride`. Return updated customer reputation status.

4. **Add no-show warning notification template** — Add `no_show_warning` type to `templates.ts` NotificationType union and template map (de + en). Create `notifyNoShowWarning(db, tenantId, customerId)` in `index.ts` that sends push + SMS warning the customer they now require deposits.

5. **Modify AI `handleCreateAppointment` to use `isDepositRequired`** — Replace the condition `tenantRow?.depositRequired && tenantRow.depositAmountCents >= 50` with a call to `isDepositRequired(db, tenantId, effectiveCustomerId)` that checks both tenant default AND customer reputation override. Still requires `depositAmountCents >= 50` (Stripe minimum). For anonymous bookings (no customerId), fall through to tenant default only.

6. **Update system prompt** — Add a "No-Show Deposit Escalation" section to `buildSystemPrompt` explaining that some customers may be required to pay a deposit due to no-show history, and the AI should inform them transparently.

7. **Add "Mark No-Show" button to admin appointments page** — Add a button (using `AlertCircle` or `UserX` icon) to actionable appointments. On click, show a confirmation AlertDialog. On confirm, call `PATCH /api/appointments/[id]/status` with `{ status: 'no_show' }`. Toast success/error. Refetch appointments after.

## Must-Haves

- [ ] Status transition validation — 400 error when attempting no_show from cancelled/completed/no_show
- [ ] `recordNoShow` called only when status transitions to `no_show` and appointment has a `customerId`
- [ ] `isDepositRequired` replaces the simple `tenantRow.depositRequired` check in handleCreateAppointment
- [ ] No-show warning notification fires when threshold is crossed (fire-and-forget)
- [ ] "Mark No-Show" button visible only for actionable appointments (scheduled/confirmed/in_progress)
- [ ] All API endpoints follow existing patterns (requireTenantId, validateBody, result-tuple)

## Verification

- `pnpm turbo build` — all 3 packages build
- Inspect `handleCreateAppointment` — deposit condition now uses `isDepositRequired`
- Inspect `PATCH /api/appointments/[id]/status` — validates transitions, calls recordNoShow
- Inspect admin appointments page — "Mark No-Show" button renders alongside reschedule/cancel

## Observability Impact

- Signals added: `[reputation]` logs from recordNoShow calls via status endpoint. `[notifications]` log for no-show warning dispatch. Status endpoint logs `[appointments] Marked no-show: appointmentId=<id> customerId=<id>`.
- How a future agent inspects this: Check `[reputation]` logs for threshold events. Query appointments table for `status = 'no_show'` entries.
- Failure state exposed: 400 response with descriptive message for invalid status transitions.

## Inputs

- `apps/web/src/lib/server/customers/reputation.ts` — from T01 (recordNoShow, isDepositRequired)
- `apps/web/src/lib/validation/schemas.ts` — from T01 (updateAppointmentStatusSchema)
- `apps/web/src/lib/server/ai/tools.ts` — current handleCreateAppointment with deposit check
- `apps/web/src/lib/server/notifications/templates.ts` — current 9 notification types
- `apps/web/src/lib/server/notifications/index.ts` — notification orchestration pattern
- `apps/web/src/routes/admin/appointments/+page.svelte` — current admin appointments page with reschedule/cancel buttons

## Expected Output

- `apps/web/src/routes/api/appointments/[id]/status/+server.ts` — PATCH endpoint for status transitions
- `apps/web/src/routes/api/customers/+server.ts` — GET endpoint for customer list
- `apps/web/src/routes/api/customers/[id]/reputation/+server.ts` — PATCH endpoint for reputation reset
- `apps/web/src/lib/server/ai/tools.ts` — modified handleCreateAppointment with isDepositRequired
- `apps/web/src/lib/server/ai/system-prompt.ts` — added no-show escalation section
- `apps/web/src/lib/server/notifications/templates.ts` — added no_show_warning type
- `apps/web/src/lib/server/notifications/index.ts` — added notifyNoShowWarning function
- `apps/web/src/routes/admin/appointments/+page.svelte` — added "Mark No-Show" button + dialog
