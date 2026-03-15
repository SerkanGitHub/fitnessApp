# S02: Stripe Deposits & Cancellation Policy — UAT

**Milestone:** M003
**Written:** 2026-03-14

## UAT Type

- UAT mode: mixed (artifact-driven for DB/API layer + live-runtime for Stripe payment flow + human-experience for mobile chat UX)
- Why this mode is sufficient: The deposit flow spans server-side logic (testable via API calls and DB inspection), Stripe integration (requires real test-mode keys and Capacitor WebView), and customer-facing UX (requires human judgment of payment form rendering and chat flow). Contract tests cover logic; UAT covers the integration seams.

## Preconditions

1. PostgreSQL running locally via `docker-compose up`
2. Database migrated: `pnpm --filter @repo/db db:push` or manually apply `packages/db/drizzle/0001_deposit_tables.sql`
3. Seed data loaded: `pnpm --filter @repo/db db:seed`
4. Web server running: `pnpm --filter web dev` (port 5174)
5. Mobile app running: `pnpm --filter mobile dev` (port 5173)
6. For Stripe tests: `STRIPE_SECRET_KEY` and `PUBLIC_STRIPE_PUBLISHABLE_KEY` set to Stripe test-mode keys (optional — dev bypass works without them)
7. For webhook tests: `STRIPE_WEBHOOK_SECRET` set, or dev mode will skip signature verification
8. iOS Simulator or real device with Capacitor build for mobile UX tests

## Smoke Test

1. Open `http://localhost:5174/admin/settings` in browser
2. **Expected:** Settings page loads with deposit configuration form showing "Anzahlung erforderlich" toggle, amount input, and cutoff hours input. Default values: toggle off, amount 0, cutoff 24h.

## Test Cases

### 1. Admin configures deposit settings

1. Navigate to `http://localhost:5174/admin/settings`
2. Toggle "Anzahlung erforderlich" ON
3. Set deposit amount to `5.00` EUR
4. Set cancellation cutoff to `48` hours
5. Click "Speichern" (Save)
6. **Expected:** Success toast appears. Page reload shows the saved values persisted.
7. Verify via DB: `SELECT deposit_required, deposit_amount_cents, cancellation_cutoff_hours FROM tenants WHERE slug = 'salon-bella'`
8. **Expected:** `deposit_required = true`, `deposit_amount_cents = 500`, `cancellation_cutoff_hours = 48`

### 2. Deposit settings validation rejects invalid input

1. Navigate to `/admin/settings`
2. Set deposit amount to `0.10` EUR (below 0.50 minimum)
3. Click Save
4. **Expected:** Validation error appears — amount must be at least 0.50 EUR
5. Set cutoff hours to `0`
6. **Expected:** Validation error — cutoff must be at least 1 hour

### 3. Create-intent API returns clientSecret (dev mode)

1. Ensure tenant has deposit enabled (from test case 1)
2. Create a booking via the admin dashboard or directly in DB. Note the `appointmentId`.
3. Run:
   ```bash
   curl -X POST http://localhost:5174/api/payments/create-intent \
     -H 'x-tenant-id: <tenant-uuid>' \
     -H 'x-device-token: <customer-device-token>' \
     -H 'content-type: application/json' \
     -d '{"appointmentId":"<appointment-uuid>"}'
   ```
4. **Expected:** Response `{ "data": { "clientSecret": "pi_dev_..._secret_dev_...", "amount": 500, "currency": "eur", "depositId": "<uuid>" } }`
5. Verify DB: `SELECT * FROM deposits WHERE appointment_id = '<appointment-uuid>'`
6. **Expected:** Row with `status = 'pending'`, `amount = 500`, `currency = 'eur'`, `stripe_payment_intent_id` starts with `pi_dev_`

### 4. Webhook processes payment_intent.succeeded

1. From test case 3, note the `stripePaymentIntentId` from the deposits row
2. Run:
   ```bash
   curl -X POST http://localhost:5174/api/webhooks/stripe \
     -H 'content-type: application/json' \
     -d '{"id":"evt_test_123","type":"payment_intent.succeeded","data":{"object":{"id":"<stripePaymentIntentId>"}}}'
   ```
3. **Expected:** Response `200 OK` with `{ "received": true }`
4. Verify DB: `SELECT status, captured_at FROM deposits WHERE stripe_payment_intent_id = '<id>'`
5. **Expected:** `status = 'captured'`, `captured_at` is set
6. Check server logs for `[stripe-webhook] Processed payment_intent.succeeded`

### 5. Webhook is idempotent (duplicate event)

1. Re-run the same curl from test case 4
2. **Expected:** Response `200 OK`. Server logs show `[stripe-webhook] Deposit already captured, skipping`
3. Verify DB: `captured_at` unchanged

### 6. Webhook handles payment_intent.payment_failed

1. Create a new deposit via create-intent API. Note the `stripePaymentIntentId`.
2. Send a failed webhook:
   ```bash
   curl -X POST http://localhost:5174/api/webhooks/stripe \
     -H 'content-type: application/json' \
     -d '{"id":"evt_test_456","type":"payment_intent.payment_failed","data":{"object":{"id":"<stripePaymentIntentId>"}}}'
   ```
3. **Expected:** Response `200 OK`. Deposit status updated to `failed`.

### 7. Chat booking with deposit triggers PaymentForm (dev mode)

1. Enable deposit on tenant (test case 1)
2. Open mobile app in browser/simulator
3. Authenticate with test phone number
4. In chat, request a booking: "Ich möchte morgen um 10 Uhr einen Haarschnitt"
5. **Expected:** AI confirms booking. Below the confirmation message, a PaymentForm component appears showing "Anzahlung erforderlich" with amount "5,00 EUR" and a "Dev-Zahlung abschließen" button.
6. Click the dev payment button
7. **Expected:** Button shows spinner → "Zahlung erfolgreich!" with checkmark. Confirmation message appears in chat.
8. Check server logs: `[payments] Deposit intent for appointment: apptId=<id>`
9. Check DB: deposits row created with `status = 'pending'`

### 8. Free cancellation refunds deposit (before cutoff)

1. From test case 7, the appointment should be >48h away (or adjust cutoff to 1h for testing)
2. In chat, say: "Ich möchte meinen Termin absagen"
3. **Expected:** AI cancels the appointment and mentions the deposit has been refunded
4. Check DB: `SELECT status, refunded_at FROM deposits WHERE appointment_id = '<id>'`
5. **Expected:** `status = 'refunded'`, `refunded_at` is set
6. Check server logs: `[payments] Deposit refund on cancel: depositId=<id>`

### 9. Late cancellation forfeits deposit (after cutoff)

1. Create a booking for a time within the cutoff window (e.g., 2 hours from now with 48h cutoff, or set cutoff to 1h and book 30min from now via admin)
2. Manually set the deposit to `captured` status via DB if needed:
   ```sql
   UPDATE deposits SET status = 'captured', captured_at = NOW() WHERE appointment_id = '<id>';
   ```
3. In chat, cancel: "Bitte storniere meinen Termin"
4. **Expected:** AI cancels but warns the deposit is forfeited
5. Check DB: `status = 'forfeited'`, `forfeited_at` is set
6. Check server logs: `[payments] Deposit forfeit on cancel: depositId=<id>`

### 10. Booking without deposit when tenant has deposits disabled

1. Set tenant `deposit_required = false` via admin settings
2. Book an appointment via chat
3. **Expected:** Booking succeeds with no PaymentForm appearing. No deposits row created.

### 11. Settings nav link visible in admin sidebar

1. Navigate to any admin page (e.g., `/admin/services`)
2. **Expected:** Sidebar shows "Einstellungen" (Settings) link with gear icon at the bottom
3. Click it
4. **Expected:** Navigates to `/admin/settings`

### 12. Contract tests pass with running database

1. Ensure PostgreSQL is running
2. Run: `pnpm test --filter @repo/db`
3. **Expected:** All tests pass (203+ existing + new deposit/payment tests). Zero failures.

## Edge Cases

### Deposit amount at Stripe minimum (50 cents)

1. Set deposit amount to `0.50` EUR in admin settings
2. Create a booking via chat
3. **Expected:** PaymentForm shows "0,50 EUR". Deposit created with `amount = 50`.

### Create-intent with deposit disabled

1. Disable deposit requirement in tenant settings
2. Call `POST /api/payments/create-intent` with a valid appointmentId
3. **Expected:** Error response — deposits not enabled for this tenant

### Webhook with unknown event type

1. Send: `curl -X POST /api/webhooks/stripe -H 'content-type: application/json' -d '{"id":"evt_unknown","type":"charge.updated","data":{"object":{"id":"ch_123"}}}'`
2. **Expected:** Response `200 OK`. Server logs: `[stripe-webhook] Unhandled event type: charge.updated`

### Cancellation with no deposit

1. Book an appointment when deposits are disabled
2. Cancel via chat
3. **Expected:** Normal cancellation — no deposit-related messages. No deposits row exists.

### Duplicate create-intent for same appointment

1. Call create-intent twice for the same appointmentId
2. **Expected:** Second call creates a second deposit row (different stripePaymentIntentId). The first deposit remains pending. This is acceptable — only the latest clientSecret is returned to the client.

## Failure Signals

- Admin settings page shows 500 error → DATABASE_URL not set or tenant not found
- PaymentForm doesn't appear after booking → `handleCreateAppointment` deposit check not triggering (check tenant config)
- Webhook returns non-200 → signature verification failure (check STRIPE_WEBHOOK_SECRET in prod)
- Deposit stays `pending` after webhook → stripePaymentIntentId mismatch between deposit row and webhook event
- Chat cancellation doesn't mention deposit → no `captured` deposit found for appointment (check deposit status)
- i18n keys show raw key names → paraglide not compiled (`pnpm paraglide:compile`)
- Contract tests fail with ECONNREFUSED → PostgreSQL not running

## Requirements Proved By This UAT

- **R014 (Optional Deposit/Prepayment)** — Test cases 1, 3, 7, 10 prove admin can configure deposit, customer pays at booking time via Stripe, and deposits are optional per tenant
- **R015 (Time-Based Cancellation Policy)** — Test cases 8, 9 prove free cancellation before cutoff triggers refund, late cancellation forfeits deposit, and cutoff is configurable

## Not Proven By This UAT

- Stripe Elements rendering with real Stripe keys in Capacitor WebView (requires device + real test-mode keys)
- Push notification delivery for deposit confirmation/refund/forfeit (requires FCM setup + real device)
- SMS notification delivery for deposit events (requires Twilio Programmable SMS credentials)
- Per-service deposit configuration (deferred — D098, tenant-level only for v1)
- Production Stripe webhook signature verification (requires real STRIPE_WEBHOOK_SECRET)

## Notes for Tester

- **Dev mode:** Without Stripe keys, the PaymentForm shows a "Dev-Zahlung" button that auto-completes after 800ms. This is expected behavior (D083 dev bypass).
- **Hardcoded German in PaymentForm:** The payment form component currently uses hardcoded German strings. i18n keys are defined in all locales but not yet wired to the component. This will be addressed when paraglide compiles.
- **Webhook testing:** In dev mode, Stripe signature verification is skipped. For production testing, use `stripe listen --forward-to localhost:5174/api/webhooks/stripe` with Stripe CLI.
- **Cutoff testing:** To test late cancellation, either set a very short cutoff (1h) or manually adjust appointment times in the database. The cutoff comparison uses `startTime - cutoffHours > now`.
- **Svelte warnings:** Build output shows `state_referenced_locally` warnings in several components — these are pre-existing and non-blocking.
