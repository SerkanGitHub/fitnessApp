# M003: Notifications, Payments & Launch Readiness

**Vision:** The app goes from working prototype to launchable product — customers get push and SMS notifications, studios can require deposits, no-shows have consequences, and the app is installable from both app stores.

## Success Criteria

- Customer who books an appointment receives a push notification and an SMS confirmation within seconds
- Customer receives push + SMS reminders 24h and 1h before their appointment (triggered by scheduled jobs)
- Stylist receives a push notification when a new booking is made for them
- Studio can configure deposit requirement; customer pays deposit at booking time via Stripe
- Customer who cancels before the cutoff gets a full refund; cancellation after cutoff forfeits the deposit
- Customer with 3+ no-shows is automatically required to pay a deposit on their next booking
- Admin can see no-show history and reputation data per customer
- The app is submitted to and approved by the App Store and Google Play, installable by real users

## Key Risks / Unknowns

- **Push notification native setup** — Requires Firebase project, APNs key, native AppDelegate/AndroidManifest modifications, and correct token lifecycle management across iOS and Android. Multiple external configurations that can't be tested without real devices.
- **pg-boss job scheduler integration** — New runtime dependency that creates its own tables and needs to start alongside SvelteKit. Connection pooling with existing Drizzle pool must not exceed PostgreSQL limits.
- **Stripe in Capacitor WebView** — Stripe.js/Elements must work inside Capacitor's WebView with correct CSP and origin configuration. Payment sheet UX may differ from standard browser.
- **7-day Stripe hold limit** — `capture_method: 'manual'` PaymentIntents expire after 7 days. Appointments booked >7 days out can't use hold-then-capture. Need a strategy.
- **App Store review** — Apple can reject for payment compliance, missing privacy policy, or push notification misuse. Review timelines are unpredictable.

## Proof Strategy

- **Push notification native setup** → retire in S01 by shipping real push delivery from server to iOS device via FCM, with token registration, persistence, and refresh working end-to-end
- **pg-boss integration** → retire in S01 by shipping working scheduled reminders that fire at correct times relative to appointment time, verified by job execution logs
- **Stripe in Capacitor WebView** → retire in S02 by shipping a real deposit payment flow in the mobile app with Stripe Elements rendering correctly and a successful PaymentIntent capture
- **7-day hold limit** → retire in S02 by implementing immediate capture (not hold) with refund-on-cancel policy, avoiding the hold expiration problem entirely (D079)
- **App Store review** → retire in S04 by submitting with complete metadata, privacy policy, and compliance documentation; rejection is handled as an iterative fix cycle

## Verification Classes

- Contract verification: Vitest tests for notification scheduling logic, deposit/refund service functions, no-show escalation rules, cancellation policy enforcement. All run against live PostgreSQL.
- Integration verification: Push notification delivery to real iOS/Android device. Stripe webhook round-trip (create PaymentIntent → webhook fires → handler processes). pg-boss job scheduling and execution. SMS delivery via Twilio.
- Operational verification: App installed from App Store / Google Play. pg-boss starts and recovers alongside SvelteKit server. Stripe webhooks verified with Stripe CLI in dev.
- UAT / human verification: Payment flow UX in Capacitor WebView on real device. Push notification appearance and timing. App Store listing quality (screenshots, description, metadata).

## Milestone Definition of Done

This milestone is complete only when all are true:

- All 4 slices marked complete with passing verification
- Customer books → push + SMS confirmation → 24h reminder → 1h reminder flow works end-to-end
- Deposit payment → cancellation → refund/forfeit flow works end-to-end via Stripe
- 3-strike no-show escalation correctly triggers deposit requirement
- App is submitted to both App Store and Google Play (approval may be pending but submission is complete)
- 182+ existing tests still pass (no regressions) plus new tests for notification, payment, and no-show logic
- All i18n keys added to all supported locales (5 mobile, 2 web)
- Success criteria are verified against live behavior on a real device, not just in browser

## Requirement Coverage

- Covers: R012 (Push Notifications), R013 (SMS Notifications), R014 (Optional Deposit/Prepayment), R015 (Time-Based Cancellation Policy), R016 (No-Show Reputation Tracking), R020 (iOS + Android Simultaneous Launch), R025 (Automated Appointment Reminders), R026 (Stylist Notification of New/Changed Bookings)
- Partially covers: R021 (Premium UI Aesthetic — polish pass in S04 for store readiness)
- Leaves for later: None — all M003-scoped requirements are covered
- Orphan risks: None — all Active requirements are either covered by M001/M002 or mapped to M003 slices

## Slices

- [x] **S01: Push & SMS Notifications with Scheduled Reminders** `risk:high` `depends:[]`
  > After this: A customer who books via chat receives a push notification and SMS confirmation on their real device. A stylist receives a push notification for new bookings. Scheduled reminders fire 24h and 1h before appointments via pg-boss. All notification infrastructure (push token storage, FCM sending, SMS via Twilio, job scheduler) is operational and reusable by downstream slices. Verified on a real iOS device via Capacitor.

- [ ] **S02: Stripe Deposits & Cancellation Policy** `risk:medium` `depends:[S01]`
  > After this: A studio can configure deposit requirements. A customer booking an appointment with a deposit-required service sees a Stripe payment form in the mobile app, pays a deposit, and receives a payment confirmation notification. Cancelling before the cutoff triggers an automatic Stripe refund. Cancelling after the cutoff forfeits the deposit. Stripe webhooks update payment status in the database. The AI chat cancellation tool enforces the cancellation policy. Verified with real Stripe test-mode payments on a real device.

- [ ] **S03: No-Show Reputation & Deposit Escalation** `risk:low` `depends:[S01, S02]`
  > After this: When a stylist marks an appointment as no-show, the customer's no-show counter increments. After 3 no-shows, the customer is automatically required to pay a deposit on their next booking (even for services that don't normally require one). Admin dashboard shows per-customer no-show history and reputation status. The AI booking flow checks reputation and routes to the deposit payment flow when required. Verified by contract tests and admin UI inspection.

- [ ] **S04: App Store Submission & Launch Polish** `risk:low` `depends:[S01, S02, S03]`
  > After this: The app is submitted to the App Store and Google Play with complete metadata (name, description, screenshots, privacy policy, app icons, splash screens). Android project is scaffolded via Capacitor. Fastlane is configured for both platforms. A branding/polish pass ensures premium aesthetic throughout. The app is installable from TestFlight (iOS) and internal testing track (Android). Verified by successful store submission and TestFlight/internal track installation on real devices.

## Boundary Map

### S01 (Notifications) → downstream

Produces:
- `packages/db/src/schema/notifications.ts` — `notifications` table (id, tenantId, customerId, type, channel, status, scheduledAt, sentAt, appointmentId, body)
- `packages/db/src/schema/customers.ts` — `pushToken` column on customers table for FCM token storage
- `apps/web/src/lib/server/notifications/index.ts` — notification service layer: `sendPushNotification(db, tenantId, customerId, body)`, `sendSms(db, tenantId, phone, body)`, `scheduleReminder(db, tenantId, appointmentId, reminderType)`
- `apps/web/src/lib/server/notifications/push.ts` — Firebase Admin SDK wrapper with dev-mode bypass
- `apps/web/src/lib/server/auth/twilio.ts` — extended with `sendSms(phone, body)` for Programmable SMS alongside existing OTP functions
- `apps/web/src/lib/server/jobs/boss.ts` — pg-boss instance lifecycle (start/stop) integrated with SvelteKit server startup
- `apps/web/src/lib/server/jobs/handlers.ts` — job handlers for `appointment-reminder-24h`, `appointment-reminder-1h`, and `booking-confirmation` queues
- `apps/mobile/src/lib/push.ts` — Capacitor push notification registration, token forwarding to server, notification tap handling
- `POST /api/push/register` — endpoint for mobile app to register/update push token
- Notification trigger hooks in appointment service: booking → confirmation, reschedule → update notification, cancel → cancel reminders

Consumes:
- M002 customer identity (customerId, phone, deviceToken)
- M002 appointment service layer (create/reschedule/cancel hooks)
- M002 chat streaming protocol (notification events can piggyback on existing chat infrastructure)
- Existing Twilio credentials and wrapper pattern (D066, D071)

### S01 → S02

Produces:
- Working notification infrastructure that S02 uses for payment confirmation and deposit-related notifications
- pg-boss job scheduler that S02 uses for deposit hold expiration monitoring (if needed)
- Push token storage and FCM sending that S02 uses for payment receipt notifications

### S02 (Payments) → downstream

Produces:
- `packages/db/src/schema/deposits.ts` — `deposits` table (id, tenantId, customerId, appointmentId, stripePaymentIntentId, amount, currency, status, capturedAt, refundedAt, forfeitedAt)
- `packages/db/src/schema/tenants.ts` — tenant settings columns: `depositAmountCents`, `cancellationCutoffHours`, `depositRequired` (boolean)
- `packages/db/src/schema/customers.ts` — `stripeCustomerId` column on customers table
- `apps/web/src/lib/server/payments/index.ts` — payment service: `createDepositIntent(db, tenantId, customerId, appointmentId, amount)`, `captureDeposit(...)`, `refundDeposit(...)`, `forfeitDeposit(...)`
- `apps/web/src/lib/server/payments/stripe.ts` — Stripe SDK wrapper with dev-mode bypass
- `POST /api/payments/create-intent` — endpoint for mobile app to create a PaymentIntent
- `POST /api/webhooks/stripe` — Stripe webhook handler (raw body, signature verification)
- `apps/web/src/routes/api/webhooks/stripe/+server.ts` — webhook endpoint with idempotent event processing
- Cancellation policy enforcement: `canCancelFree(appointment, tenantSettings)` → boolean
- AI tool executor extension: `handleCancelAppointment` checks cancellation policy and deposit status before cancelling
- Admin tenant settings UI for deposit amount, cancellation cutoff, and deposit requirement toggle

Consumes:
- S01 notification service (payment confirmation push + SMS)
- S01 pg-boss (potential hold expiration jobs)
- Existing appointment service layer (cancel/reschedule hooks)
- Existing AI tool executor (extend with deposit-aware cancellation)

### S02 → S03

Produces:
- Deposit payment flow that S03 can trigger automatically for no-show customers
- `depositRequired` flag logic that S03 extends with reputation-based override
- Payment confirmation notifications via S01 infrastructure

### S03 (No-Show Reputation) → downstream

Produces:
- `packages/db/src/schema/customers.ts` — `noShowCount`, `lastNoShowAt`, `depositRequiredOverride` columns on customers table
- `apps/web/src/lib/server/customers/reputation.ts` — reputation service: `recordNoShow(db, tenantId, customerId)`, `getReputationStatus(db, tenantId, customerId)`, `isDepositRequired(db, tenantId, customerId)` (combines tenant default + reputation override)
- Admin customer detail view with no-show history
- AI booking flow integration: check `isDepositRequired()` before confirming booking, route to S02 deposit flow when required
- Configurable thresholds (3-strike default) stored in tenant settings

Consumes:
- S01 notification service (no-show escalation notifications to customer)
- S02 deposit flow (automatically triggered when reputation requires deposit)
- Existing appointment status enum (`no_show` already exists)
- Existing customer service layer (extend with reputation fields)

### S03 → S04

Produces:
- Feature-complete app ready for store submission
- All business logic (notifications, payments, reputation) working and tested

### S04 (App Store) → final

Produces:
- `apps/mobile/android/` — full Android project via `npx cap add android`
- `apps/mobile/fastlane/Fastfile` — lanes for iOS (TestFlight) and Android (internal track) submission
- `apps/mobile/fastlane/Appfile`, `Matchfile` — app identity and code signing configuration
- App icons and splash screens via `@capacitor/assets`
- Store metadata: name, description, keywords, categories, screenshots for both stores
- Privacy policy page (web-hosted, linked from store listings and in-app)
- Both store submissions (App Store Connect + Google Play Console)

Consumes:
- All S01–S03 features (must be feature-complete before submission)
- Existing Fastlane scaffold in `apps/mobile/fastlane/`
- Existing Capacitor config and iOS project
- `frontend-design` skill for store screenshot polish
