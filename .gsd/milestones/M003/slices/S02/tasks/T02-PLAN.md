---
estimated_steps: 8
estimated_files: 11
---

# T02: Schema extensions, Stripe wrapper, payment service, and contract tests

**Slice:** S02 — Stripe Deposits & Cancellation Policy
**Milestone:** M003

## Description

Build the entire data and service foundation for the deposit payment flow. Creates the `deposits` table, extends `tenants` with deposit configuration columns, adds `stripeCustomerId` to customers, builds the Stripe SDK wrapper with dev-mode bypass, implements the payment service (createDepositIntent, refundDeposit, forfeitDeposit), implements cancellation policy logic (canCancelFree), and writes comprehensive contract tests.

## Steps

1. Create `packages/db/src/schema/deposits.ts` — `deposits` table with columns: id (uuid PK), tenantId (FK tenants), customerId (FK customers), appointmentId (FK appointments), stripePaymentIntentId (text, unique), amount (integer, cents), currency (text, default 'eur'), status (text: pending/captured/refunded/forfeited/failed), capturedAt, refundedAt, forfeitedAt, createdAt. Add indexes on tenantId, appointmentId, stripePaymentIntentId.
2. Extend `packages/db/src/schema/tenants.ts` — add `depositAmountCents` (integer, default 0), `cancellationCutoffHours` (integer, default 24), `depositRequired` (boolean, default false).
3. Extend `packages/db/src/schema/customers.ts` — add `stripeCustomerId` (text, nullable).
4. Update `packages/db/src/schema/relations.ts` with depositsRelations and reverse relations on tenants/customers/appointments. Export from `index.ts`.
5. Create `apps/web/src/lib/server/payments/stripe.ts` — Stripe SDK wrapper following push.ts pattern. Lazy init from `STRIPE_SECRET_KEY` env var. Dev bypass returns mock PaymentIntent/refund objects. Functions: `createPaymentIntent(amount, currency, customerId?, metadata?)`, `refundPaymentIntent(paymentIntentId)`, `constructWebhookEvent(rawBody, signature)`.
6. Create `apps/web/src/lib/server/payments/index.ts` — payment service layer. Functions: `createDepositIntent(db, tenantId, customerId, appointmentId, amount)` creates Stripe PaymentIntent + deposits row; `refundDeposit(db, depositId)` calls Stripe refund + updates status; `forfeitDeposit(db, depositId)` updates status to forfeited; `canCancelFree(appointmentStartTime, cutoffHours)` compares start time against `now + cutoffHours`.
7. Add validation schemas to `apps/web/src/lib/validation/schemas.ts`: `depositSettingsSchema` (depositAmountCents min 50, cancellationCutoffHours min 1, depositRequired boolean), `createIntentSchema` (appointmentId uuid).
8. Generate Drizzle migration via `pnpm --filter @repo/db drizzle-kit generate`. Update test setup to include deposits in TRUNCATE. Write `deposit-layer.test.ts` (deposit CRUD, status transitions, unique stripePaymentIntentId constraint) and `payment-service.test.ts` (canCancelFree with before/after cutoff scenarios, createDepositIntent in dev mode, refund/forfeit status updates).

## Must-Haves

- [ ] `deposits` table with all columns, indexes, unique constraint on stripePaymentIntentId
- [ ] Tenant settings columns: depositAmountCents, cancellationCutoffHours, depositRequired
- [ ] `stripeCustomerId` on customers table
- [ ] Stripe wrapper with dev-mode bypass (D083)
- [ ] Payment service functions: createDepositIntent, refundDeposit, forfeitDeposit, canCancelFree
- [ ] Validation schemas for deposit settings and create-intent
- [ ] Drizzle migration generated and applied
- [ ] Contract tests for deposit CRUD and payment service logic

## Verification

- `pnpm test --filter @repo/db` — all existing tests pass + new deposit-layer and payment-service tests
- Migration applies cleanly to test database
- `canCancelFree` correctly returns true for appointment 48h away with 24h cutoff, false for appointment 12h away with 24h cutoff

## Observability Impact

- Signals added: `[payments]` prefixed console logs in stripe.ts for dev bypass, init errors, and payment operations
- How a future agent inspects this: `SELECT * FROM deposits WHERE appointment_id = '<id>'` shows deposit lifecycle
- Failure state exposed: deposit `status` column transitions (pending → captured → refunded/forfeited/failed)

## Inputs

- T01 output: clean codebase with passing builds and tests
- Existing patterns: `push.ts` (lazy init, dev bypass), `twilio.ts` (external service wrapper), `notification-layer.test.ts` (test structure)
- D079: immediate capture, not manual holds
- D015: EUR currency, amounts in cents
- Stripe minimum: 50 cents for EUR

## Expected Output

- `packages/db/src/schema/deposits.ts` — deposits table definition
- `packages/db/src/schema/tenants.ts` — extended with 3 deposit settings columns
- `packages/db/src/schema/customers.ts` — extended with stripeCustomerId
- `packages/db/src/schema/relations.ts` — depositsRelations added
- `packages/db/src/schema/index.ts` — re-exports deposits
- `apps/web/src/lib/server/payments/stripe.ts` — Stripe SDK wrapper
- `apps/web/src/lib/server/payments/index.ts` — payment service layer
- `apps/web/src/lib/validation/schemas.ts` — deposit schemas added
- `packages/db/drizzle/` — new migration SQL
- `packages/db/src/__tests__/deposit-layer.test.ts` — deposit CRUD tests
- `packages/db/src/__tests__/payment-service.test.ts` — payment service tests
