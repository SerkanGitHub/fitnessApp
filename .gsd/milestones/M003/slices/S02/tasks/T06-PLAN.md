---
estimated_steps: 3
estimated_files: 3
---

# T06: AI cancellation policy enforcement with deposit awareness

**Slice:** S02 — Stripe Deposits & Cancellation Policy
**Milestone:** M003

## Description

Extend the AI chat cancellation handler to enforce the cancellation policy when a deposit exists. Before cancelling, check if the appointment has a captured deposit. If yes, evaluate `canCancelFree()` — before cutoff triggers a refund, after cutoff triggers a forfeit. The appointment is still cancelled in both cases, but the customer is informed about the deposit outcome. Fire appropriate deposit notifications via the S01 notification service.

## Steps

1. In `apps/web/src/lib/server/ai/tools.ts` `handleCancelAppointment`: after the existing ownership check and before calling `cancelAppointment()`, query the `deposits` table for the appointment (status = 'captured'). If a deposit exists, load tenant settings for `cancellationCutoffHours`, call `canCancelFree(appointment.startTime, cutoffHours)`. If free cancellation: call `refundDeposit(db, deposit.id)`, set `depositRefunded: true` in result. If late cancellation: call `forfeitDeposit(db, deposit.id)`, set `depositForfeited: true` in result. Still proceed with `cancelAppointment()` in both cases.
2. Extend the tool result type and system prompt context so the AI can message the customer appropriately: "Your deposit of X EUR has been refunded" or "Your deposit of X EUR has been forfeited due to late cancellation". Add deposit outcome to the tool result object.
3. Fire deposit notifications via S01 service: call `notifyDepositRefunded()` or `notifyDepositForfeited()` (from T03) as fire-and-forget alongside the existing cancellation notification.

## Must-Haves

- [ ] Cancellation handler queries deposits table for captured deposit
- [ ] Before-cutoff cancellation triggers refund via `refundDeposit()`
- [ ] After-cutoff cancellation triggers forfeit via `forfeitDeposit()`
- [ ] Appointment still cancelled regardless of deposit outcome
- [ ] Tool result includes `depositRefunded` / `depositForfeited` boolean flags
- [ ] Deposit notifications dispatched (refund or forfeit)

## Verification

- Trace logic: appointment 48h away, 24h cutoff, captured deposit → `canCancelFree` returns true → refundDeposit called → result has `depositRefunded: true`
- Trace logic: appointment 6h away, 24h cutoff, captured deposit → `canCancelFree` returns false → forfeitDeposit called → result has `depositForfeited: true`
- Trace logic: appointment with no deposit → unchanged cancellation behavior, no deposit flags in result

## Inputs

- T02 output: `canCancelFree()`, `refundDeposit()`, `forfeitDeposit()` from payments/index.ts, deposits schema
- T03 output: `notifyDepositRefunded()`, `notifyDepositForfeited()` from notifications/index.ts
- Existing: `handleCancelAppointment` in tools.ts with ownership check (D075) and past-appointment guard (D074)
- S01: fire-and-forget notification pattern (`Promise.resolve().then(async () => {...}).catch()`)

## Observability Impact

- **New log signals:**
  - `[payments] Deposit refund on cancel: depositId=<id> appointmentId=<id>` — emitted when free cancellation triggers refundDeposit
  - `[payments] Deposit forfeit on cancel: depositId=<id> appointmentId=<id>` — emitted when late cancellation triggers forfeitDeposit
  - `[payments] No captured deposit for appointment=<id>` — emitted when appointment has no deposit to process
- **Tool result fields:** `depositRefunded: boolean`, `depositForfeited: boolean`, `depositAmountCents: number` added to cancel_appointment result data when a deposit exists
- **Inspection:** `SELECT d.status, d.refunded_at, d.forfeited_at FROM deposits d WHERE d.appointment_id = '<id>'` shows deposit outcome after cancellation
- **Failure visibility:** If refundDeposit/forfeitDeposit fails, the error is logged with `[payments]` prefix. Cancellation still proceeds (non-fatal). Notification dispatch errors are caught by the fire-and-forget pattern with `[notifications] trigger error` log.

## Expected Output

- `apps/web/src/lib/server/ai/tools.ts` — handleCancelAppointment extended with deposit/policy logic
- `apps/web/src/lib/server/ai/tool-schemas.ts` — tool result type updated if needed
- `apps/web/src/lib/server/ai/system-prompt.ts` — system prompt mentions deposit/cancellation policy context (optional, only if needed for AI messaging)
