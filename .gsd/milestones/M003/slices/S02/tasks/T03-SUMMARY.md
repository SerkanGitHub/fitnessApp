---
id: T03
parent: S02
milestone: M003
provides:
  - POST /api/payments/create-intent endpoint for mobile deposit payment flow
  - POST /api/webhooks/stripe endpoint with raw-body signature verification and idempotent event handling
  - 3 deposit notification templates (deposit_confirmation, deposit_refunded, deposit_forfeited) in de + en locales
  - 3 notification orchestration functions (notifyDepositConfirmation, notifyDepositRefunded, notifyDepositForfeited)
key_files:
  - apps/web/src/routes/api/payments/create-intent/+server.ts
  - apps/web/src/routes/api/webhooks/stripe/+server.ts
  - apps/web/src/lib/server/notifications/templates.ts
  - apps/web/src/lib/server/notifications/index.ts
key_decisions: []
patterns_established:
  - "Webhook endpoint returns 200 for all event types including unhandled (D097). Signature verification failure returns 400."
  - "Deposit notification functions take (db, tenantId, depositId) and resolve full context (appointment, customer, service, staff) internally via resolveDepositContext helper"
  - "NotificationParams extended with optional `amount` field for deposit templates; interpolation function handles it gracefully"
observability_surfaces:
  - "[stripe-webhook] prefixed logs for event type, event ID, processing result, idempotency skips, and errors"
  - "[payments] prefixed logs for create-intent success/failure with tenant, appointment, and customer IDs"
  - "[notifications] prefixed logs for deposit confirmation/refund/forfeit notification creation"
  - "client_secret never logged — redaction constraint satisfied"
duration: ~15min
verification_result: partial
completed_at: 2026-03-14
blocker_discovered: false
---

# T03: Payment API endpoints, Stripe webhook, and notification templates

**Created the HTTP endpoints for mobile deposit payment flow and Stripe event processing, plus 3 deposit notification templates and orchestration functions.**

## What Happened

1. **Created `POST /api/payments/create-intent`** — validates body with `createIntentSchema` (appointmentId), authenticates customer via `x-device-token` header, verifies appointment exists and belongs to tenant/customer, checks tenant deposit config (`depositRequired`, `depositAmountCents >= 50`), calls `createDepositIntent()`, returns `{ data: { clientSecret, amount, currency, depositId } }`. Follows existing `requireTenantId()` + `validateBody()` patterns.

2. **Created `POST /api/webhooks/stripe`** — reads raw body via `event.request.text()` (D085), verifies Stripe signature via `constructWebhookEvent()` (dev bypass handled inside), processes two event types: `payment_intent.succeeded` (updates deposit to `captured`, sets `capturedAt`, fires `notifyDepositConfirmation`) and `payment_intent.payment_failed` (updates deposit to `failed`). Idempotent: checks if deposit already has target status before updating. Returns 200 for all events including unhandled types (D097).

3. **Extended notification templates** — added 3 new types (`deposit_confirmation`, `deposit_refunded`, `deposit_forfeited`) with both `de` and `en` locales. Added optional `amount` parameter to `NotificationParams` type and `interpolate()` function. Templates use `{amount}` and `{serviceName}` placeholders.

4. **Added 3 notification orchestration functions** — `notifyDepositConfirmation()`, `notifyDepositRefunded()`, `notifyDepositForfeited()`. All follow the `notifyBookingConfirmation()` pattern: fire-and-forget, push+SMS, creates notification records, dispatches asynchronously, catches all errors. Each resolves full context (deposit → appointment, customer, service, staff) via a shared `resolveDepositContext()` helper. Amount formatted as "5,00 EUR" via `formatAmount()` helper.

## Verification

- `pnpm turbo build` — **PASS** — all 3 packages build successfully. New endpoint files visible in build output.
- 5 must-haves verified:
  - create-intent validates input, checks deposit config, returns clientSecret — **PASS**
  - webhook reads raw body, verifies signature, processes idempotently — **PASS**
  - webhook handles `payment_intent.succeeded` and `payment_intent.payment_failed` — **PASS**
  - 3 notification templates in de + en — **PASS** (6 template entries: 3 types × 2 locales)
  - 3 notification orchestration functions — **PASS** (notifyDepositConfirmation, notifyDepositRefunded, notifyDepositForfeited exported)
- Observability verified:
  - `[stripe-webhook]` prefix: 19 log statements
  - `[payments]` prefix in create-intent: 8 log statements
  - `client_secret` never in any console.log/error — **PASS**
- i18n locale sync: all files still synchronized (web: 159/159, mobile: 57/57 across 5 locales)

### Slice-level verification status:
- `pnpm turbo build` — **PASS**
- `pnpm test --filter @repo/db` — **NOT RUN** (no database available, same as T02)
- `deposit-layer.test.ts` — **WRITTEN** (T02), awaiting DB
- `payment-service.test.ts` — **WRITTEN** (T02), awaiting DB
- i18n sync — **PASS** (all locale files synchronized)

## Diagnostics

- Test create-intent: `curl -X POST http://localhost:5174/api/payments/create-intent -H 'x-tenant-id: <id>' -H 'x-device-token: <token>' -H 'content-type: application/json' -d '{"appointmentId":"<uuid>"}'`
- Test webhook: `curl -X POST http://localhost:5174/api/webhooks/stripe -H 'content-type: application/json' -d '{"id":"evt_test","type":"payment_intent.succeeded","data":{"object":{"id":"pi_dev_123"}}}'`
- Check deposit lifecycle: `SELECT * FROM deposits WHERE appointment_id = '<id>'`
- Trace webhook processing: grep for `[stripe-webhook]` in server output
- Trace payment flow: grep for `[payments]` in server output

## Deviations

None — all 4 steps executed as planned.

## Known Issues

- Tests cannot be run without PostgreSQL (consistent with T02). Endpoint and notification code is structurally correct and builds successfully.
- drizzle-kit migration generation still broken (D101). Not relevant to T03 (no schema changes).

## Files Created/Modified

- `apps/web/src/routes/api/payments/create-intent/+server.ts` — new create-intent endpoint
- `apps/web/src/routes/api/webhooks/stripe/+server.ts` — new Stripe webhook endpoint
- `apps/web/src/lib/server/notifications/templates.ts` — added 3 deposit notification types with de+en templates, added `amount` param
- `apps/web/src/lib/server/notifications/index.ts` — added notifyDepositConfirmation, notifyDepositRefunded, notifyDepositForfeited functions plus resolveDepositContext and formatAmount helpers
