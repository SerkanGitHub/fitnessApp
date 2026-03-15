# S02: Stripe Deposits & Cancellation Policy — Research

**Date:** 2026-03-14

## Summary

S02 adds the deposit payment flow (R014) and time-based cancellation policy (R015) to the booking system. The approach is: **immediate capture with refund-on-cancel** (D079), not manual capture holds, because Stripe holds expire after 7 days and appointments can be booked further out. The deposit flow creates a `PaymentIntent`, collects payment via Stripe Elements in the mobile WebView, captures immediately, and refunds on free cancellation (before cutoff). Late cancellations forfeit the deposit. The Stripe webhook handler processes payment status changes and updates the `deposits` table.

The codebase is in a degraded state — **33 files contain unresolved merge conflict markers** from the M003/S01 commit that merged multiple M002 branches. This blocks builds (`turbo` can't parse `apps/web/package.json`) and tests. **Resolving these merge conflicts must be the very first task** before any S02 work can begin. The conflicts follow a consistent pattern: each file has HEAD/M002-S01/M002-S02/M002-S03/M002-S04/M003-S01 markers, and the correct resolution is always to keep the HEAD (most recent) version since it includes all prior work.

The Stripe integration architecture has three layers: (1) server-side `stripe.ts` wrapper with dev-mode bypass following the Twilio/Firebase pattern (D083), (2) API endpoints for creating PaymentIntents and handling webhooks, and (3) client-side Stripe Elements in the mobile app for PCI-compliant card collection. The AI chat cancellation handler (`handleCancelAppointment`) must be extended to check the cancellation policy before cancelling — if the cutoff has passed and a deposit exists, the handler informs the customer their deposit is forfeited but still cancels the appointment.

Tenant settings need 3 new columns (deposit amount, cancellation cutoff, deposit required flag). Customer needs a `stripeCustomerId` column. A new `deposits` table tracks the full lifecycle. The existing notification service (S01) is reused for payment confirmation notifications. The admin dashboard gets a new settings page for deposit/cancellation configuration.

## Requirements Targeted

- **R014 (Optional Deposit / Prepayment)** — Studio can require deposit at booking time. Customer pays via Stripe in the mobile app. Deposit captured immediately.
- **R015 (Time-Based Cancellation Policy)** — Free cancellation before configurable cutoff (e.g., 24h). After cutoff, deposit forfeited. AI chat cancellation enforces this policy.

## Recommendation

**Resolve merge conflicts first, then build in layers: schema → service → API → webhook → admin UI → mobile payment → AI integration → i18n.**

1. **T01 — Merge conflict resolution:** Fix all 33 files with merge conflict markers. Verify tests pass (203 existing tests) and builds succeed.
2. **T02 — Schema & service layer:** Create `deposits` table, extend `tenants` with deposit settings, add `stripeCustomerId` to customers. Build Stripe SDK wrapper, payment service (createDepositIntent, refundDeposit, forfeitDeposit), and cancellation policy logic (canCancelFree).
3. **T03 — API endpoints & webhook:** `POST /api/payments/create-intent` for mobile to request a PaymentIntent. `POST /api/webhooks/stripe` for Stripe event processing (raw body, signature verification, idempotent handling).
4. **T04 — Admin tenant settings UI:** New admin settings page with superforms for deposit amount (cents), cancellation cutoff (hours), and deposit required toggle.
5. **T05 — Mobile payment UI:** Stripe Elements integration in the mobile app. Payment form component that mounts after booking confirmation when deposit is required. Uses `@stripe/stripe-js` for PCI-compliant card collection.
6. **T06 — AI cancellation policy integration:** Extend `handleCancelAppointment` to check cancellation policy. If deposit exists and cutoff passed, inform customer and forfeit. If deposit exists and cutoff not passed, refund. Send deposit-related notifications via S01 service.
7. **T07 — Mobile i18n:** Add deposit/payment/cancellation keys to all 5 mobile locales.
8. **T08 — Web i18n:** Add admin settings and payment keys to both web locales.

## Don't Hand-Roll

| Problem | Existing Solution | Why Use It |
|---------|------------------|------------|
| Payment processing | `stripe` Node.js SDK | Industry standard. PaymentIntents with immediate capture. Refund API for cancellation-based refunds. Webhook signature verification via `constructEvent()`. Dev-mode bypass follows D083 pattern. |
| Client-side payment UI | `@stripe/stripe-js` | Stripe Elements / Payment Element handles PCI-compliant card collection. No raw card data touches our server. Works in Capacitor WebView. |
| Webhook signature verification | `stripe.webhooks.constructEvent()` | Built into Stripe SDK. Prevents spoofing. Requires raw body (not JSON-parsed). |
| Payment confirmation notifications | S01 notification service | `notifyBookingConfirmation` pattern extended for deposit confirmation. Same push+SMS infrastructure. |
| Admin settings form | `sveltekit-superforms` SPA mode + shadcn form components | Matches existing admin form pattern (ServiceForm, StaffForm). zod4 validation. |
| Dev-mode bypass | D083 pattern (check `NODE_ENV`) | Stripe wrapper returns mock success in dev mode. Enables local development without Stripe credentials. |

## Existing Code and Patterns

- `apps/web/src/lib/server/auth/twilio.ts` — **Pattern to follow** for Stripe wrapper: raw SDK call, dev-mode bypass, result type with success/error, env var configuration via `$env/dynamic/private`. The Stripe wrapper should be structurally identical.
- `apps/web/src/lib/server/notifications/push.ts` — **Pattern to follow** for lazy initialization of Stripe SDK (same as Firebase Admin lazy init from env var).
- `apps/web/src/lib/server/notifications/index.ts` — **Reuse directly** for payment confirmation notifications. Call `notifyBookingConfirmation` or a new `notifyDepositConfirmation` from the payment service.
- `apps/web/src/lib/server/notifications/templates.ts` — **Extend** with `deposit_confirmation`, `deposit_refunded`, `deposit_forfeited` notification types (de + en).
- `apps/web/src/lib/server/appointments/index.ts` — **Read (not modify)**: `cancelAppointment()` service function is called by the AI tool handler. Cancellation policy is checked in the tool handler, not here (D074 pattern).
- `apps/web/src/lib/server/ai/tools.ts` — **Extend** `handleCancelAppointment` to check cancellation policy and deposit status before proceeding. Pattern: query deposits table, check `canCancelFree()`, act accordingly.
- `apps/web/src/lib/server/api/utils.ts` — **Reuse** `requireTenantId()`, `validateBody()`, `validateUuid()` for new API endpoints.
- `apps/web/src/lib/validation/schemas.ts` — **Extend** with deposit settings schema, create-intent request schema.
- `packages/db/src/tenant.ts` — **Reuse** `tenantDb()` for all new tenant-scoped tables.
- `packages/db/src/schema/tenants.ts` — **Extend** with `depositAmountCents`, `cancellationCutoffHours`, `depositRequired` columns.
- `packages/db/src/schema/customers.ts` — **Extend** with `stripeCustomerId` column.
- `apps/web/src/lib/components/admin/ServiceForm.svelte` — **Pattern to follow** for admin tenant settings form: superForm SPA mode, zod4Client adapter, adminFetchJSON for mutations, toast notifications.
- `apps/mobile/src/lib/api.ts` — **Reuse** `mobileFetch`/`mobileFetchJSON` for create-intent API call from mobile.
- `apps/web/src/hooks.server.ts` — **Note**: Stripe webhook endpoint needs the raw body. SvelteKit's `event.request.text()` in the webhook route handler is sufficient (D085). No hooks.server.ts change needed — just don't parse JSON before signature verification in the webhook route.
- `apps/web/src/routes/admin/+layout.ts` — Admin layout resolves tenant by slug. Settings page will follow this same pattern.
- `packages/db/src/__tests__/notification-layer.test.ts` — **Pattern to follow** for deposit/payment tests: setup tenant + staff + service + customer + appointment, then test deposit CRUD and status transitions.

## Constraints

- **Merge conflicts block everything** — 33 files have `<<<<<<< HEAD` markers. `apps/web/package.json` is unparseable. `turbo` and `pnpm` build/test commands fail. Must resolve first.
- **Immediate capture, not manual hold (D079)** — Stripe `capture_method: 'manual'` holds expire after 7 days. Appointments can be >7 days out. Solution: capture immediately at booking time, refund on free cancellation. This means the customer sees a charge immediately, not just a hold.
- **EUR currency (D015)** — All PaymentIntents must use `eur` currency. Amount in cents.
- **SvelteKit raw body for webhooks (D085)** — Stripe webhook needs `event.request.text()` for raw body before `constructEvent()`. The webhook route must NOT call `event.request.json()` first — body can only be consumed once.
- **Webhook idempotency** — Stripe may send the same event multiple times. Use event ID to deduplicate. Track processed event IDs in deposits table or a separate tracking mechanism.
- **Dev-mode bypass (D083)** — Stripe wrapper must return mock PaymentIntent data in dev mode without requiring STRIPE_SECRET_KEY. Mobile payment UI should also have a dev bypass that auto-completes.
- **Phone-based identity (D004)** — Stripe Customers can be linked by `stripeCustomerId` on our customers table. Created lazily on first payment.
- **No admin auth (D010)** — Admin settings page has no auth. Accessible to anyone who knows the URL. Same as all other admin pages.
- **Single Drizzle migration path** — All schema changes in `packages/db/drizzle/`. One migration for all new columns and tables.
- **zod4 for validation schemas** — Use `z.uuid()`, `z.int()` etc. (not zod3 `z.string().uuid()`). Tool schemas still use zod3 via `zod/v3` import.
- **5 mobile locales + 2 web locales** — All new i18n keys must be added to de, en, es, fr, it (mobile) and de, en (web).
- **Stripe.js in Capacitor WebView** — Stripe.js loads from Stripe's CDN via `loadStripe()`. Capacitor's WebView must allow external script loading. No CSP configuration exists currently (no restrictions). The `@stripe/stripe-js` package handles CDN loading automatically.

## Common Pitfalls

- **Webhook body consumption** — `event.request.text()` and `event.request.json()` can each only be called once on a SvelteKit Request. The webhook handler MUST call `.text()` first for signature verification, then manually `JSON.parse()` the raw string for the event payload. Never call `.json()` before verification.
- **Stripe webhook event deduplication** — Without idempotency guards, a retried `payment_intent.succeeded` webhook could double-process a deposit. Use `stripePaymentIntentId` as a natural deduplication key in the deposits table (unique index).
- **Stripe.js CDN loading in WebView** — `loadStripe()` injects a `<script>` tag pointing to `https://js.stripe.com/v3/`. Capacitor's WebView loads pages from `capacitor://localhost` but can still load external scripts. However, if any CSP headers are added in the future, they must include `https://js.stripe.com` in `script-src` and `frame-src`.
- **Payment Element mounting timing** — Stripe Elements must mount AFTER the DOM element exists. In Svelte, use `onMount()` or `$effect()` to ensure the container div is in the DOM before calling `paymentElement.mount('#payment-element')`.
- **Client secret exposure** — The PaymentIntent `client_secret` is sensitive. It should be passed from server to mobile client via the create-intent API response, not embedded in URLs or logged.
- **Refund timing** — Stripe refunds on immediately captured payments can take 5-10 business days to appear on the customer's statement. The deposit status in our DB should reflect "refunded" immediately even though the customer sees it later.
- **Amount validation** — `depositAmountCents` must be >= 50 cents (Stripe minimum for EUR). Validate both in admin settings and in the create-intent endpoint.
- **Cancellation policy check timing** — The `canCancelFree()` function must compare `appointment.startTime` against `now + cutoffHours`, not against the cutoff relative to booking time. The cutoff is "X hours before the appointment", not "X hours after booking".
- **Merge conflict resolution order** — `pnpm-lock.yaml` should be regenerated from the resolved `package.json` files, not manually resolved. Fix all `.json` files first, then `pnpm install` to regenerate the lock file.

## Open Risks

- **Stripe account setup is manual** — User must create a Stripe account, get API keys (STRIPE_SECRET_KEY, STRIPE_PUBLISHABLE_KEY), and configure the webhook endpoint URL. Dev-mode bypass covers development but production requires manual setup.
- **Capacitor WebView Stripe compatibility** — Stripe.js is designed for standard browsers. While it's known to work in Capacitor's WKWebView (iOS) and Android WebView, edge cases around 3D Secure authentication redirects may behave differently. The Payment Element handles most of this, but testing on real devices is essential.
- **Webhook endpoint URL** — In production, Stripe needs a publicly accessible webhook URL. In dev, `stripe listen --forward-to localhost:5174/api/webhooks/stripe` can forward events. The webhook secret (`STRIPE_WEBHOOK_SECRET`) differs between CLI and production.
- **Merge conflict resolution** — 33 files need fixing. Some are trivial (JSON files), some are complex (tools.ts with 4-way merge markers). Risk of introducing subtle bugs if conflicts are resolved incorrectly. Should verify all 203 tests pass after resolution.
- **Payment flow UX in chat** — The deposit payment flow must integrate with the existing chat-based booking. After the AI confirms a booking, if deposit is required, the mobile app must show a payment form. This interrupts the chat flow and needs careful UX design — the payment component appears inline or as a modal within the chat view.

## Architectural Decisions to Confirm

- **D079 (Immediate capture)** — Already decided. No manual holds. Capture immediately, refund on free cancel.
- **D083 (Dev-mode bypass)** — Already decided. Apply to Stripe wrapper.
- **D085 (Raw body for webhook)** — Already decided. Use `event.request.text()`.
- **New: Stripe Customer creation** — Create Stripe Customer lazily on first deposit payment. Store `stripeCustomerId` on customers table. Reuse for future payments. In dev mode, generate a mock customer ID.
- **New: Deposit status lifecycle** — `pending` (PaymentIntent created) → `captured` (payment succeeded) → `refunded` (free cancellation) or `forfeited` (late cancellation). Failed payments stay at `pending` or transition to `failed`.
- **New: Payment flow trigger** — After AI creates an appointment, if tenant has `depositRequired: true`, the tool result includes a `depositRequired: true` flag. The mobile chat UI detects this and presents the Stripe payment form. The payment is processed client-side, and the webhook updates the deposit status server-side.

## Skills Discovered

| Technology | Skill | Status |
|------------|-------|--------|
| Stripe integration | `wshobson/agents@stripe-integration` (4.7K installs) | available — recommended, covers PaymentIntents, webhooks, best practices |
| Stripe best practices | `stripe/ai@stripe-best-practices` (1.4K installs) | available — official Stripe skill, complementary |
| Stripe best practices | `anthropics/claude-plugins-official@stripe-best-practices` (1.1K installs) | available — third-party mirror |
| Frontend design | `frontend-design` | installed — for payment form UI polish |

**Recommended installs (user decision):**
- `npx skills add wshobson/agents@stripe-integration` — highest install count, directly relevant
- `npx skills add stripe/ai@stripe-best-practices` — official Stripe skill

## Sources

- Stripe PaymentIntents API — create, confirm, capture, cancel, refund (source: [Stripe Node.js SDK](https://github.com/stripe/stripe-node))
- Stripe.js Payment Element — loadStripe, Elements, mount, confirmPayment (source: [Stripe.js](https://github.com/stripe/stripe-js))
- Stripe webhook signature verification — `constructEvent()` with raw body (source: [Stripe Docs](https://docs.stripe.com/webhooks/signatures))
- Stripe refunds API — full/partial refund by PaymentIntent ID (source: [Stripe Refunds](https://docs.stripe.com/api/refunds))
- SvelteKit request body — `.text()` and `.json()` are mutually exclusive on the same Request (source: [MDN Request](https://developer.mozilla.org/en-US/docs/Web/API/Request))
- Stripe minimum charge — EUR minimum is 0.50 EUR / 50 cents (source: [Stripe Minimum Amounts](https://docs.stripe.com/currencies#minimum-and-maximum-charge-amounts))
