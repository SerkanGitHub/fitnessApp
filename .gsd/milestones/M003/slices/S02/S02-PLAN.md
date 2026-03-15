# S02: Stripe Deposits & Cancellation Policy

**Goal:** A studio can configure deposit requirements and cancellation policy. Customers pay deposits via Stripe at booking time. Free cancellation before cutoff triggers a refund; late cancellation forfeits the deposit. The AI chat enforces the cancellation policy.
**Demo:** Admin enables deposit requirement (amount + cutoff hours). Customer books via chat → deposit required flag returned → Stripe payment form appears in mobile app → payment succeeds → deposit recorded. Customer cancels before cutoff → deposit refunded. Customer cancels after cutoff → deposit forfeited. All verified by contract tests and database state.

## Must-Haves

- Merge conflicts in all 33 files resolved, builds succeed, 203+ existing tests pass
- `deposits` table with full lifecycle (pending → captured → refunded/forfeited/failed)
- Tenant settings columns: `depositAmountCents`, `cancellationCutoffHours`, `depositRequired`
- `stripeCustomerId` column on customers table
- Stripe SDK wrapper with dev-mode bypass (D083 pattern)
- Payment service: `createDepositIntent`, `refundDeposit`, `forfeitDeposit`
- Cancellation policy: `canCancelFree(appointmentStartTime, cutoffHours)` → boolean
- `POST /api/payments/create-intent` endpoint for mobile
- `POST /api/webhooks/stripe` endpoint with raw body signature verification and idempotent processing
- Admin settings page with superForm for deposit amount, cutoff hours, deposit required toggle
- Mobile Stripe Elements payment form component
- AI `handleCancelAppointment` extended to check cancellation policy and deposit status
- Payment confirmation, refund, and forfeit notifications via S01 notification service
- Contract tests for deposit CRUD, cancellation policy logic, and payment service
- i18n keys in all 5 mobile locales and 2 web locales

## Proof Level

- This slice proves: contract + integration
- Real runtime required: yes (Stripe dev-mode bypass for tests; real Stripe for device verification)
- Human/UAT required: yes (Stripe Elements rendering in Capacitor WebView on real device)

## Verification

- `pnpm test --filter @repo/db` — 203+ existing tests pass (no regressions) plus new deposit/payment tests
- `packages/db/src/__tests__/deposit-layer.test.ts` — deposit CRUD, status transitions, unique constraint on stripePaymentIntentId, tenant settings columns
- `packages/db/src/__tests__/payment-service.test.ts` — createDepositIntent (dev-mode), refundDeposit, forfeitDeposit, canCancelFree with various cutoff scenarios
- `pnpm turbo build` — builds succeed across all packages (merge conflicts resolved)
- All i18n locale files synchronized — key count verification across all 7 files

## Observability / Diagnostics

- Runtime signals: `[payments]` prefixed console logs for deposit creation, capture, refund, forfeit. `[stripe-webhook]` prefix for webhook event processing with event ID and type.
- Inspection surfaces: `deposits` table queryable by tenantId, customerId, appointmentId, status. Stripe webhook events tracked by stripePaymentIntentId (natural dedup key).
- Failure visibility: Deposit `status` column tracks lifecycle (pending/captured/refunded/forfeited/failed). Webhook errors logged with Stripe event ID. Payment service returns typed results with error messages.
- Redaction constraints: Stripe client_secret must not be logged. Card details never touch server (Stripe Elements handles PCI).

## Integration Closure

- Upstream surfaces consumed: S01 notification service (`notifyBookingConfirmation` pattern extended for deposits), S01 pg-boss (available but not needed for immediate-capture flow), existing appointment service layer, existing AI tool executor, existing admin form patterns
- New wiring introduced: Stripe webhook endpoint (new route), payment service called from AI tool handler and API endpoints, admin settings page, mobile payment component triggered by chat tool result
- What remains before milestone is truly usable end-to-end: S03 (no-show reputation escalation to deposit flow), S04 (app store submission)

## Tasks

- [x] **T01: Resolve all merge conflicts and restore green builds** `est:45m`
  - Why: 33 files have unresolved merge conflict markers from the M003/S01 commit. `turbo` can't parse `apps/web/package.json`. No tests or builds can run. Must fix before any feature work.
  - Files: All 33 conflicted files (see research for full list), `pnpm-lock.yaml`
  - Do: For each conflicted file, keep the HEAD version (latest, includes all prior work). Fix JSON files first, then TypeScript/Svelte. Regenerate `pnpm-lock.yaml` via `pnpm install`. Run full test suite to verify.
  - Verify: `pnpm turbo build` succeeds. `pnpm test --filter @repo/db` passes 203+ tests. `grep -rl '<<<<<<' --include='*.ts' --include='*.json' --include='*.svelte' --include='*.js' . | grep -v node_modules` returns empty.
  - Done when: Zero merge conflict markers in source files, build passes, all 203+ existing tests pass.

- [x] **T02: Schema extensions, Stripe wrapper, payment service, and contract tests** `est:1h`
  - Why: Foundation for all payment features. Creates the data model (deposits table, tenant settings, stripeCustomerId), Stripe SDK wrapper with dev bypass, payment service functions, cancellation policy logic, and tests proving correctness.
  - Files: `packages/db/src/schema/deposits.ts`, `packages/db/src/schema/tenants.ts`, `packages/db/src/schema/customers.ts`, `packages/db/src/schema/relations.ts`, `packages/db/src/schema/index.ts`, `apps/web/src/lib/server/payments/stripe.ts`, `apps/web/src/lib/server/payments/index.ts`, `apps/web/src/lib/validation/schemas.ts`, `packages/db/src/__tests__/deposit-layer.test.ts`, `packages/db/src/__tests__/payment-service.test.ts`, `packages/db/src/__tests__/setup.ts`
  - Do: (1) Create `deposits` table with columns: id, tenantId, customerId, appointmentId, stripePaymentIntentId (unique), amount, currency, status enum (pending/captured/refunded/forfeited/failed), capturedAt, refundedAt, forfeitedAt, createdAt. Add FK relations. (2) Extend `tenants` with `depositAmountCents` (integer, default 0), `cancellationCutoffHours` (integer, default 24), `depositRequired` (boolean, default false). (3) Add `stripeCustomerId` to customers. (4) Build `stripe.ts` wrapper following push.ts/twilio.ts pattern — lazy Stripe SDK init from `STRIPE_SECRET_KEY`, dev bypass returning mock data. (5) Build `payments/index.ts` with `createDepositIntent()`, `refundDeposit()`, `forfeitDeposit()`, `canCancelFree()`. (6) Add validation schemas for deposit settings and create-intent request. (7) Generate Drizzle migration. (8) Write tests for deposit CRUD, status transitions, cancellation policy logic.
  - Verify: `pnpm test --filter @repo/db` passes all existing + new tests. Migration applies cleanly.
  - Done when: Deposits table exists with all columns. Payment service functions work in dev-mode bypass. `canCancelFree` returns correct results for before/after cutoff. All tests green.

- [x] **T03: Payment API endpoints, Stripe webhook, and notification templates** `est:45m`
  - Why: Provides the HTTP surface for mobile payment flow and Stripe event processing. Extends notification templates for deposit events.
  - Files: `apps/web/src/routes/api/payments/create-intent/+server.ts`, `apps/web/src/routes/api/webhooks/stripe/+server.ts`, `apps/web/src/lib/server/notifications/templates.ts`, `apps/web/src/lib/server/notifications/index.ts`
  - Do: (1) `POST /api/payments/create-intent` — validates body (appointmentId), checks tenant deposit settings, calls `createDepositIntent()`, returns `{ clientSecret, amount, currency }`. Uses `requireTenantId()` + `validateBody()` pattern. (2) `POST /api/webhooks/stripe` — reads raw body via `event.request.text()`, verifies signature with `stripe.webhooks.constructEvent()` (dev bypass skips verification), processes `payment_intent.succeeded` and `payment_intent.payment_failed` events, updates deposit status idempotently by stripePaymentIntentId. (3) Add `deposit_confirmation`, `deposit_refunded`, `deposit_forfeited` notification templates to templates.ts. (4) Add `notifyDepositConfirmation()`, `notifyDepositRefunded()`, `notifyDepositForfeited()` to notification service.
  - Verify: Dev-mode test: `curl -X POST /api/payments/create-intent` with valid body returns clientSecret. Webhook endpoint accepts POST with raw body.
  - Done when: Both endpoints respond correctly. Webhook processes events idempotently. Deposit notification templates exist in de + en.

- [x] **T04: Admin deposit settings page with superForm** `est:30m`
  - Why: Studio owner needs to configure deposit amount, cancellation cutoff, and deposit requirement toggle.
  - Files: `apps/web/src/routes/admin/settings/+page.svelte`, `apps/web/src/routes/admin/settings/+page.ts`, `apps/web/src/lib/components/admin/DepositSettingsForm.svelte`, `apps/web/src/routes/api/tenants/settings/+server.ts`, `apps/web/src/routes/admin/+layout.svelte`
  - Do: (1) Create `GET/PUT /api/tenants/settings` endpoint that reads/updates tenant deposit settings. (2) Create `DepositSettingsForm.svelte` following ServiceForm pattern — superForm SPA mode, zod4Client, number input for deposit amount (EUR display with cents storage), number input for cutoff hours, checkbox for deposit required. (3) Create settings page that loads current settings and renders the form. (4) Add nav link to admin layout sidebar.
  - Verify: Navigate to `/admin/settings`, toggle deposit required, set amount and cutoff, save. Verify values persist on reload.
  - Done when: Admin can configure all three deposit settings. Values save and load correctly.

- [x] **T05: Mobile Stripe payment form and chat integration** `est:1h`
  - Why: Customer-facing payment flow. After AI confirms a booking with deposit required, the mobile app must show a Stripe payment form and process the payment.
  - Files: `apps/mobile/src/lib/components/chat/PaymentForm.svelte`, `apps/mobile/src/lib/components/chat/ChatMessage.svelte`, `apps/mobile/src/routes/chat/+page.svelte`, `apps/mobile/src/lib/components/chat/types.ts`, `apps/mobile/package.json`
  - Do: (1) Install `@stripe/stripe-js` in mobile app. (2) Create `PaymentForm.svelte` — loads Stripe via `loadStripe()`, mounts Payment Element, handles `confirmPayment()`, shows success/error states. Dev bypass auto-completes without Stripe. (3) Extend `StreamEvent` types with `deposit_required` event carrying `{ clientSecret, amount, currency, appointmentId }`. (4) In chat page, detect `deposit_required` tool result and render PaymentForm inline below the AI message. (5) On payment success, send confirmation message to chat and call create-intent API.
  - Verify: In dev mode, booking a service with deposit enabled shows the payment form component (bypassed). Payment completes and chat shows confirmation.
  - Done when: Payment form renders in mobile chat after deposit-required booking. Dev bypass completes successfully. Payment result communicated back to server.

- [x] **T06: AI cancellation policy enforcement with deposit awareness** `est:30m`
  - Why: The AI chat cancellation handler must check the cancellation policy before cancelling. If a deposit exists and cutoff has passed, inform customer their deposit is forfeited. If before cutoff, refund.
  - Files: `apps/web/src/lib/server/ai/tools.ts`, `apps/web/src/lib/server/ai/tool-schemas.ts`
  - Do: (1) In `handleCancelAppointment`, after ownership check but before cancelling: query deposits table for the appointment. If deposit exists with status `captured`, check `canCancelFree()`. If free, call `refundDeposit()` and include refund info in response. If not free, call `forfeitDeposit()` and include forfeit warning in response. Still cancel the appointment in both cases. (2) Extend the tool result to include `depositRefunded: boolean` and `depositForfeited: boolean` flags. (3) Fire deposit notifications (refund or forfeit) via S01 notification service.
  - Verify: Trace through the handler logic with a deposit-bearing appointment. Before cutoff → refund path. After cutoff → forfeit path. No deposit → unchanged behavior.
  - Done when: Cancellation handler checks deposit status and cutoff, refunds or forfeits accordingly, and returns appropriate flags to the AI for customer messaging.

- [x] **T07: i18n — mobile locales (de, en, es, fr, it)** `est:20m`
  - Why: All new deposit/payment/cancellation UI strings must be available in all 5 mobile locales.
  - Files: `apps/mobile/messages/de.json`, `apps/mobile/messages/en.json`, `apps/mobile/messages/es.json`, `apps/mobile/messages/fr.json`, `apps/mobile/messages/it.json`
  - Do: Add keys for payment form (title, pay button, processing, success, error, amount label), cancellation policy (deposit forfeit warning, refund confirmation, cutoff info), and deposit status displays. Add to de first, then translate to all other locales. Verify key counts match across all 5 files.
  - Verify: `for f in apps/mobile/messages/*.json; do echo "$f: $(jq 'keys | length' $f)"; done` — all 5 files have equal key counts.
  - Done when: All 5 mobile locale files have identical key sets with proper translations.

- [x] **T08: i18n — web locales (de, en)** `est:15m`
  - Why: Admin settings page and payment-related admin labels need i18n in both web locales.
  - Files: `apps/web/messages/de.json`, `apps/web/messages/en.json`
  - Do: Add keys for admin deposit settings page (section title, field labels, descriptions, save button, toast messages), deposit status labels for appointment views, and cancellation policy display strings. Add to de first, then translate to en. Verify key counts match.
  - Verify: `jq 'keys | length' apps/web/messages/de.json` equals `jq 'keys | length' apps/web/messages/en.json`.
  - Done when: Both web locale files have identical key sets with proper translations.

## Files Likely Touched

- `packages/db/src/schema/deposits.ts` (new)
- `packages/db/src/schema/tenants.ts`
- `packages/db/src/schema/customers.ts`
- `packages/db/src/schema/relations.ts`
- `packages/db/src/schema/index.ts`
- `packages/db/src/__tests__/deposit-layer.test.ts` (new)
- `packages/db/src/__tests__/payment-service.test.ts` (new)
- `packages/db/src/__tests__/setup.ts`
- `packages/db/drizzle/` (new migration)
- `apps/web/src/lib/server/payments/stripe.ts` (new)
- `apps/web/src/lib/server/payments/index.ts` (new)
- `apps/web/src/lib/server/notifications/templates.ts`
- `apps/web/src/lib/server/notifications/index.ts`
- `apps/web/src/lib/server/ai/tools.ts`
- `apps/web/src/lib/server/ai/tool-schemas.ts`
- `apps/web/src/lib/validation/schemas.ts`
- `apps/web/src/routes/api/payments/create-intent/+server.ts` (new)
- `apps/web/src/routes/api/webhooks/stripe/+server.ts` (new)
- `apps/web/src/routes/api/tenants/settings/+server.ts` (new)
- `apps/web/src/routes/admin/settings/+page.svelte` (new)
- `apps/web/src/routes/admin/settings/+page.ts` (new)
- `apps/web/src/lib/components/admin/DepositSettingsForm.svelte` (new)
- `apps/web/src/routes/admin/+layout.svelte`
- `apps/web/package.json` (add stripe dependency)
- `apps/mobile/src/lib/components/chat/PaymentForm.svelte` (new)
- `apps/mobile/src/lib/components/chat/types.ts`
- `apps/mobile/src/routes/chat/+page.svelte`
- `apps/mobile/package.json` (add @stripe/stripe-js)
- `apps/mobile/messages/*.json` (5 files)
- `apps/web/messages/*.json` (2 files)
- All 33 merge-conflicted files (T01)
