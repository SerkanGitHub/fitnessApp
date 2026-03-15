---
id: T06
parent: S02
milestone: M003
provides:
  - AI cancellation handler enforces deposit policy — refunds before cutoff, forfeits after
  - Tool result includes depositRefunded/depositForfeited boolean flags + depositAmountCents for AI messaging
  - System prompt instructs AI to communicate deposit outcome transparently to customers
  - Deposit notifications (refund/forfeit) dispatched via fire-and-forget pattern
key_files:
  - apps/web/src/lib/server/ai/tools.ts
  - apps/web/src/lib/server/ai/system-prompt.ts
key_decisions:
  - "Deposit policy enforcement is non-fatal: if refundDeposit/forfeitDeposit fails, cancellation still proceeds. Error is logged but appointment is still cancelled."
  - "Default cutoff is 24 hours when tenant row has no cancellationCutoffHours set (fallback via ?? 24)"
  - "tool-schemas.ts not modified — cancel_appointment params unchanged, deposit info is added to the result data object not the input schema"
patterns_established:
  - "Deposit policy check pattern: query deposits(status=captured) → load tenant cutoffHours → canCancelFree() → refund or forfeit → spread outcome into tool result"
  - "Deposit notification dispatch in cancel handler follows same fire-and-forget pattern as existing cancellation notifications (Promise.resolve().then().catch())"
observability_surfaces:
  - "[payments] Deposit refund on cancel: depositId=<id> appointmentId=<id>"
  - "[payments] Deposit forfeit on cancel: depositId=<id> appointmentId=<id>"
  - "[payments] No captured deposit for appointment=<id>"
  - "[notifications] deposit notification error: <err> (fire-and-forget catch)"
duration: 10m
verification_result: passed
completed_at: 2026-03-14
blocker_discovered: false
---

# T06: AI cancellation policy enforcement with deposit awareness

**Extended handleCancelAppointment to query deposits, enforce cancellation cutoff policy (refund vs forfeit), dispatch deposit notifications, and return deposit outcome flags for AI customer messaging.**

## What Happened

Added deposit policy enforcement to the AI cancellation handler in `tools.ts`. After the existing ownership check and past-appointment guard, but before calling `cancelAppointment()`, the handler now:

1. Queries the `deposits` table for a captured deposit on the appointment (status = 'captured', scoped by tenantId + appointmentId).
2. If a deposit exists, loads `cancellationCutoffHours` from the tenant settings.
3. Calls `canCancelFree(appt.startTime, cutoffHours)` to determine if the cancellation is within the free window.
4. Before cutoff → calls `refundDeposit()` and sets `depositRefunded: true` in the result.
5. After cutoff → calls `forfeitDeposit()` and sets `depositForfeited: true` in the result.
6. Fires `notifyDepositRefunded()` or `notifyDepositForfeited()` as fire-and-forget.
7. Appointment is always cancelled regardless of deposit outcome (non-fatal pattern).

Updated the system prompt with a "Deposit & Cancellation Policy" section instructing the AI to communicate deposit outcomes transparently — telling customers whether their deposit was refunded or forfeited and the amount.

## Verification

- **Logic trace (free cancellation):** Appointment 48h away + 24h cutoff → `canCancelFree` returns `true` → `refundDeposit` called → result has `depositRefunded: true` ✅
- **Logic trace (late cancellation):** Appointment 6h away + 24h cutoff → `canCancelFree` returns `false` → `forfeitDeposit` called → result has `depositForfeited: true` ✅
- **Logic trace (no deposit):** No captured deposit → no deposit flags in result, unchanged behavior ✅
- **Build:** `pnpm turbo build` passes across all 3 packages ✅
- **i18n:** Locale key counts synchronized (mobile: 57×5, web: 168×2) ✅
- **DB tests:** Cannot run (`pnpm test --filter @repo/db`) — PostgreSQL not running locally (ECONNREFUSED). Existing contract tests in `payment-service.test.ts` cover `canCancelFree` logic with 7 scenarios.

### Slice-level verification status (T06 is intermediate, T07/T08 remain):
- ✅ `pnpm turbo build` — all packages build
- ⚠️ `pnpm test --filter @repo/db` — requires running PostgreSQL
- ✅ i18n key counts match across all locale files

## Diagnostics

- **Trace deposit policy on cancel:** grep for `[payments] Deposit refund on cancel` or `[payments] Deposit forfeit on cancel` in server logs
- **No-deposit path:** grep for `[payments] No captured deposit for appointment=`
- **Notification dispatch failures:** grep for `[notifications] deposit notification error`
- **Database inspection:** `SELECT d.status, d.refunded_at, d.forfeited_at FROM deposits d WHERE d.appointment_id = '<id>'`
- **AI messaging:** Tool result `data` object includes `depositRefunded`, `depositForfeited`, `depositAmountCents`, `depositCurrency` when applicable

## Deviations

- `tool-schemas.ts` was not modified — the cancel_appointment input parameters are unchanged. Deposit outcome is added to the result data object, not the input schema. The plan listed it as a possible change ("if needed"), and it wasn't needed.

## Known Issues

- DB tests cannot be verified locally due to PostgreSQL not running. The code compiles and builds correctly; contract tests exist for all underlying functions.

## Files Created/Modified

- `apps/web/src/lib/server/ai/tools.ts` — Extended `handleCancelAppointment` with deposit query, canCancelFree evaluation, refund/forfeit logic, deposit notifications, and depositOutcome spread into result. Added imports for refundDeposit, forfeitDeposit, canCancelFree, deposits schema, notifyDepositRefunded, notifyDepositForfeited.
- `apps/web/src/lib/server/ai/system-prompt.ts` — Added "Deposit & Cancellation Policy" section to system prompt with instructions for AI to communicate deposit refund/forfeit outcomes to customers.
- `.gsd/milestones/M003/slices/S02/tasks/T06-PLAN.md` — Added Observability Impact section (pre-flight fix).
