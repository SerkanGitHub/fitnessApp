---
id: T02
parent: S03
milestone: M003
provides:
  - PATCH /api/appointments/[id]/status endpoint with no_show transition validation
  - GET /api/customers endpoint with reputation fields and withNoShowOnly filter
  - PATCH /api/customers/[id]/reputation endpoint for reputation reset
  - no_show_warning notification type and notifyNoShowWarning dispatch function
  - isDepositRequired integration in AI handleCreateAppointment (replaces simple depositRequired check)
  - No-Show Deposit Escalation section in system prompt
  - Mark No-Show button + confirmation dialog on admin appointments page
key_files:
  - apps/web/src/routes/api/appointments/[id]/status/+server.ts
  - apps/web/src/routes/api/customers/+server.ts
  - apps/web/src/routes/api/customers/[id]/reputation/+server.ts
  - apps/web/src/lib/server/ai/tools.ts
  - apps/web/src/lib/server/ai/system-prompt.ts
  - apps/web/src/lib/server/notifications/templates.ts
  - apps/web/src/lib/server/notifications/index.ts
  - apps/web/src/routes/admin/appointments/+page.svelte
key_decisions:
  - Status transition validation uses a Set of allowed source statuses (scheduled, confirmed, in_progress) — extensible for future transitions
  - notifyNoShowWarning uses minimal NotificationParams (empty serviceName/staffName/date/time) since the warning is customer-scoped, not appointment-scoped
  - GET /api/customers uses in-memory filter for withNoShowOnly rather than SQL WHERE clause — simpler for small customer sets, avoids dynamic query composition
patterns_established:
  - Status endpoint pattern (PATCH with transition validation + side-effects) can be reused for other status transitions
  - Fire-and-forget notification dispatch pattern from status endpoint matches existing booking/reschedule/cancel notification pattern
observability_surfaces:
  - "[appointments] Marked no-show: appointmentId=<id> customerId=<id>" — logged on every no_show status transition
  - "[notifications] Created no-show warning for customer <id>" — logged when threshold-crossing warning fires
  - "[reputation]" prefixed logs from recordNoShow via status endpoint
  - 400 response with descriptive message for invalid status transitions
duration: 18m
verification_result: partial
completed_at: 2026-03-14
blocker_discovered: false
---

# T02: API endpoints, AI booking integration, admin no-show button, and notifications

**Wired the reputation service into the runtime: 3 API endpoints, reputation-aware AI deposit check, no-show notification template, system prompt escalation section, and admin Mark No-Show button with confirmation dialog.**

## What Happened

1. **Created PATCH /api/appointments/[id]/status** — Validates tenant ID, appointment UUID, and status body. Enforces transition rules: no_show only from scheduled/confirmed/in_progress (400 otherwise). Updates appointment status. Calls recordNoShow if transitioning to no_show and appointment has customerId. Fires notifyNoShowWarning fire-and-forget when threshold is just crossed.

2. **Created GET /api/customers** — Tenant-scoped customer list returning id, name, phone, noShowCount, lastNoShowAt, depositRequiredOverride. Supports `?withNoShowOnly=true` filter via in-memory filtering.

3. **Created PATCH /api/customers/[id]/reputation** — Accepts resetReputationSchema body. Calls resetReputation to zero out counters. Optionally clears depositRequiredOverride when `clearOverride: true`. Returns updated reputation status.

4. **Added no_show_warning notification type** — Added to NotificationType union and template map (de: "Hinweis zur Anzahlungspflicht", en: "Deposit Requirement Notice"). Created notifyNoShowWarning function that sends push + SMS to the customer warning about deposit requirement.

5. **Modified handleCreateAppointment deposit check** — Replaced `tenantRow?.depositRequired && tenantRow.depositAmountCents >= 50` with `isDepositRequired(db, tenantId, effectiveCustomerId)` which checks both tenant-level global setting and customer-level depositRequiredOverride. Still requires depositAmountCents >= 50 (Stripe minimum). Anonymous bookings fall through to tenant default only (handled by isDepositRequired accepting null customerId).

6. **Updated system prompt** — Added "No-Show Deposit Escalation" section explaining that some customers may require deposits due to no-show history, instructing the AI to inform them transparently without blame.

7. **Added Mark No-Show button** — UserX icon button (orange color) appears between reschedule and cancel buttons for actionable appointments. Confirmation AlertDialog explains the consequence (no-show record). On confirm, calls PATCH /api/appointments/[id]/status with {status: 'no_show'}. Toast success/error. Refetches appointments.

8. **Added i18n keys** — 5 new keys for no-show UI (admin_appointments_no_show_action/title/confirm/success/not_found) in both de.json and en.json. Total: 181 keys, synced.

## Verification

- ✅ `pnpm turbo build` — all 3 packages build successfully
- ✅ Status transition validation — ALLOWED_NO_SHOW_FROM Set guards no_show from cancelled/completed/no_show
- ✅ recordNoShow called only when status transitions to no_show AND appointment has customerId
- ✅ isDepositRequired replaces simple tenantRow.depositRequired check in handleCreateAppointment
- ✅ No-show warning notification fires when threshold is crossed (fire-and-forget)
- ✅ Mark No-Show button visible only for actionable appointments (via isActionable guard)
- ✅ All API endpoints follow existing patterns (requireTenantId, validateBody/validateUuid, result-tuple)
- ✅ No merge conflicts (`grep -rl '<<<<<<'` returns empty)
- ✅ Web i18n: de.json and en.json both have 181 keys, identical key sets
- ✅ Observability signals present: [appointments] no-show log, [notifications] warning dispatch log, [reputation] logs from service

### Slice-level verification status (intermediate task):
- ⏳ `pnpm test --filter @repo/db` — needs live PostgreSQL
- ✅ `pnpm turbo build` — all 3 packages build successfully
- ✅ `grep -rl '<<<<<<'` — no merge conflicts
- ✅ Web i18n: 181 keys in both de.json and en.json, synced
- ⏳ Mobile i18n — T03 scope
- ⏳ Contract tests — need live DB to execute

## Diagnostics

- `[appointments] Marked no-show: appointmentId=<id> customerId=<id>` — filter server logs for no-show events
- `[notifications] Created no-show warning for customer <id>` — filter for warning dispatch
- `[reputation]` prefixed logs — filter for all reputation operations triggered by status endpoint
- PATCH /api/appointments/[id]/status returns 400 with descriptive error for invalid transitions
- GET /api/customers?withNoShowOnly=true — inspect customers with no-show history

## Deviations

None.

## Known Issues

- Tests cannot be executed without a running PostgreSQL instance. API endpoints and notification dispatch follow established patterns and build cleanly.

## Files Created/Modified

- `apps/web/src/routes/api/appointments/[id]/status/+server.ts` — created PATCH endpoint for status transitions with no_show side-effects
- `apps/web/src/routes/api/customers/+server.ts` — created GET endpoint for tenant-scoped customer list with reputation fields
- `apps/web/src/routes/api/customers/[id]/reputation/+server.ts` — created PATCH endpoint for reputation reset
- `apps/web/src/lib/server/ai/tools.ts` — modified handleCreateAppointment to use isDepositRequired from reputation service
- `apps/web/src/lib/server/ai/system-prompt.ts` — added No-Show Deposit Escalation section to system prompt
- `apps/web/src/lib/server/notifications/templates.ts` — added no_show_warning type to union and template map (de + en)
- `apps/web/src/lib/server/notifications/index.ts` — added notifyNoShowWarning function (push + SMS, fire-and-forget)
- `apps/web/src/routes/admin/appointments/+page.svelte` — added Mark No-Show button, confirmation dialog, handler
- `apps/web/messages/de.json` — added 5 no-show i18n keys (181 total)
- `apps/web/messages/en.json` — added 5 no-show i18n keys (181 total)
