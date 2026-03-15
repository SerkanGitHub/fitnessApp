---
estimated_steps: 4
estimated_files: 5
---

# T03: Payment API endpoints, Stripe webhook, and notification templates

**Slice:** S02 — Stripe Deposits & Cancellation Policy
**Milestone:** M003

## Description

Create the two HTTP endpoints that connect the mobile app and Stripe to the payment service layer. The create-intent endpoint lets the mobile app request a PaymentIntent for a deposit-required booking. The Stripe webhook endpoint processes payment status changes with raw-body signature verification and idempotent event handling. Also extends the notification service with deposit-specific templates and orchestration functions.

## Steps

1. Create `apps/web/src/routes/api/payments/create-intent/+server.ts` — POST handler that: extracts tenantId via `requireTenantId()`, validates body with `createIntentSchema` (appointmentId), looks up appointment to verify it exists and belongs to tenant, checks tenant `depositRequired` and `depositAmountCents`, resolves or creates Stripe Customer for the booking customer (`stripeCustomerId` lazy creation), calls `createDepositIntent()`, returns `{ data: { clientSecret, amount, currency, depositId } }`. Device-token auth via `x-device-token` header to identify customer.
2. Create `apps/web/src/routes/api/webhooks/stripe/+server.ts` — POST handler that: reads raw body via `event.request.text()` (D085), gets `stripe-signature` header, calls `constructWebhookEvent()` for verification (dev bypass skips), processes `payment_intent.succeeded` (update deposit status to `captured`, set `capturedAt`, fire deposit confirmation notification) and `payment_intent.payment_failed` (update deposit status to `failed`), deduplicates by checking if deposit with that stripePaymentIntentId already has the target status. Returns 200 for processed events, 200 for unknown event types (Stripe best practice).
3. Extend `apps/web/src/lib/server/notifications/templates.ts` — add 3 new notification types: `deposit_confirmation` ("Your deposit of {amount} for {serviceName} has been confirmed"), `deposit_refunded` ("Your deposit of {amount} for {serviceName} has been refunded"), `deposit_forfeited` ("Your deposit of {amount} for {serviceName} was forfeited due to late cancellation"). Both de and en locales.
4. Extend `apps/web/src/lib/server/notifications/index.ts` — add `notifyDepositConfirmation()`, `notifyDepositRefunded()`, `notifyDepositForfeited()` functions following the existing `notifyBookingConfirmation()` pattern (fire-and-forget, push+SMS).

## Must-Haves

- [ ] POST `/api/payments/create-intent` validates input, checks tenant deposit config, returns clientSecret
- [ ] POST `/api/webhooks/stripe` reads raw body, verifies signature (prod) or bypasses (dev), processes events idempotently
- [ ] Webhook handles `payment_intent.succeeded` and `payment_intent.payment_failed` events
- [ ] 3 new notification templates (deposit_confirmation, deposit_refunded, deposit_forfeited) in de + en
- [ ] 3 new notification orchestration functions for deposit events

## Verification

- Dev-mode curl: `curl -X POST http://localhost:5174/api/payments/create-intent -H 'x-tenant-id: <id>' -H 'x-device-token: <token>' -H 'content-type: application/json' -d '{"appointmentId":"<uuid>"}'` returns 200 with clientSecret
- Webhook endpoint accepts POST with text body and returns 200
- Notification templates render correctly with parameter interpolation

## Observability Impact

- Signals added: `[stripe-webhook]` prefixed logs for event type, event ID, processing result. `[payments]` logs for create-intent success/failure.
- How a future agent inspects this: Check `deposits` table status after webhook fires. Console logs show event processing path.
- Failure state exposed: Webhook returns 200 even on processing errors (Stripe retries on non-2xx). Errors logged with event ID for correlation.

## Inputs

- T02 output: `payments/stripe.ts` (constructWebhookEvent), `payments/index.ts` (createDepositIntent), deposits table, tenant settings columns
- Existing patterns: `requireTenantId()`, `validateBody()` from `api/utils.ts`
- D085: raw body via `event.request.text()` before any JSON parsing
- Existing notification service: `notifyBookingConfirmation()` pattern

## Expected Output

- `apps/web/src/routes/api/payments/create-intent/+server.ts` — create-intent endpoint
- `apps/web/src/routes/api/webhooks/stripe/+server.ts` — webhook endpoint
- `apps/web/src/lib/server/notifications/templates.ts` — 3 new template types
- `apps/web/src/lib/server/notifications/index.ts` — 3 new notification functions
- `apps/web/package.json` — `stripe` dependency added (if not already in T02)
