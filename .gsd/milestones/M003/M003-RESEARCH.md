# M003: Notifications, Payments & Launch Readiness — Research

**Date:** 2026-03-12

## Summary

M003 spans four distinct technical domains: push/SMS notifications, Stripe payment integration, no-show reputation tracking, and app store submission. The highest-risk and most integration-heavy work is **push notifications + job scheduling** (S01) because it touches native iOS/Android configuration, a new server-side job runner (pg-boss), and Twilio SMS — all of which must work together for reminders. Stripe deposits (S02) are lower risk because the Stripe SDK is well-documented and the deposit flow maps cleanly to PaymentIntents with `capture_method: 'manual'`. No-show tracking (S03) is primarily a schema extension and policy logic layer — straightforward given the existing appointment status enum already includes `no_show`. App store submission (S04) is operationally complex but technically deterministic — it depends on everything else being complete first.

The primary recommendation is to **prove push notification delivery end-to-end first** (S01), because every other slice depends on a working notification infrastructure for its acceptance criteria. Stripe deposits (S02) should come second as it has the highest business value after notifications. No-show reputation (S03) is low-risk and can be built independently. App store readiness (S04) must be last since it requires a feature-complete, polished app.

The existing codebase provides strong foundations: the Twilio wrapper pattern (raw fetch, dev bypass) should be extended for SMS notifications. The service layer pattern (pure functions, `(db, tenantId, ...)`) should be reused for all new domains. The tenant-scoped DB pattern (`tenantDb()`) handles all new tables. The AI tool executor pattern can be extended with deposit-aware cancellation logic. The `@capacitor/push-notifications` plugin integrates natively with Capacitor 8, and Firebase Cloud Messaging (FCM) serves both iOS (via APNs bridge) and Android from a single server-side sender.

## Recommendation

**Slice order: S01 (Notifications) → S02 (Payments) → S03 (No-Show) → S04 (App Store)**

- **S01 first** — Push token storage, FCM/APNs setup, SMS via Twilio, pg-boss for reminder scheduling. This is the riskiest slice (native config, new dependency, two external services). Proving push delivery E2E unblocks the acceptance criteria for the entire milestone.
- **S02 second** — Stripe PaymentIntents with `capture_method: 'manual'` for deposit holds. Webhook handler for payment events. Cancellation policy enforcement (time-based cutoff). This has the highest business value after notifications.
- **S03 third** — Schema extension for no-show tracking (counter + last-no-show timestamp on customers table). 3-strike escalation logic. Admin visibility. Low risk, self-contained.
- **S04 last** — App icon/splash, store metadata, privacy policy, Fastlane configuration, TestFlight/Play Console submission. Requires feature-complete app. Operationally complex but technically straightforward.

## Don't Hand-Roll

| Problem | Existing Solution | Why Use It |
|---------|------------------|------------|
| Push notifications (iOS + Android) | `@capacitor/push-notifications` + Firebase Cloud Messaging | Native Capacitor plugin handles APNs/FCM registration. Firebase Admin SDK sends from server. One sender for both platforms. |
| Job scheduling for reminders | `pg-boss` (PostgreSQL-backed job queue) | Uses the existing PostgreSQL instance — no new infrastructure. Cron scheduling, retries, dead-letter queues built in. Perfect for "send reminder 24h before appointment". |
| Payment processing | `stripe` Node.js SDK | Industry standard. `capture_method: 'manual'` handles deposit holds natively. Webhook signature verification built in. PCI compliance handled by Stripe. |
| SMS delivery | Twilio (already integrated for OTP) | Already have raw-fetch wrapper with dev bypass (D066, D071). Extend for notification SMS. Same Twilio account, different API (Programmable SMS vs Verify). |
| Webhook signature verification | `stripe.webhooks.constructEvent()` | Built into Stripe SDK. Prevents webhook spoofing. Standard pattern. |
| App store screenshots | `@capacitor/assets` + Fastlane `snapshot` | Capacitor assets generates icons/splash. Fastlane automates screenshot capture and upload. Already scaffolded in `apps/mobile/fastlane/`. |
| Client-side payment UI | `@stripe/stripe-js` (Stripe.js) | Stripe Elements or Payment Sheet handles PCI-compliant card collection in the mobile WebView. No raw card data touches our server. |

## Existing Code and Patterns

- `apps/web/src/lib/server/auth/twilio.ts` — Raw fetch Twilio wrapper with dev bypass. **Reuse this pattern** for SMS notifications (different Twilio API: Programmable SMS, not Verify). Add a new `sendSms(phone, body)` function alongside existing `sendOtp`/`verifyOtp`.
- `apps/web/src/lib/server/appointments/index.ts` — Service layer pattern with typed errors (`SlotConflictError`, `AppointmentNotFoundError`). **Follow this pattern** for notification and payment service layers.
- `apps/web/src/lib/server/ai/tools.ts` — Tool executor with customer context. **Extend** `handleCancelAppointment` and `handleCreateAppointment` to include deposit/cancellation policy logic.
- `packages/db/src/schema/appointments.ts` — Appointment status enum includes `no_show`. **No enum change needed** for no-show tracking; extend the customers table with reputation fields instead.
- `packages/db/src/schema/customers.ts` — Customer table with `tenantId`, `phone`, `deviceToken`, `preferredStaffId`. **Extend** with `noShowCount`, `lastNoShowAt`, `pushToken`, `stripeCustomerId` columns.
- `apps/mobile/capacitor.config.ts` — Capacitor config with `SplashScreen` and `CapacitorUpdater` plugins. **Add** `PushNotifications` plugin config here.
- `apps/mobile/ios/App/App/AppDelegate.swift` — Default Capacitor AppDelegate. **Must modify** to register for remote notifications and forward APNs tokens to Firebase.
- `apps/mobile/ios/App/CapApp-SPM/Package.swift` — SPM package managed by Capacitor. **Add** `FirebaseMessaging` dependency for iOS push.
- `apps/mobile/fastlane/.gitignore` — Fastlane scaffolded but empty. **Build out** `Fastfile`, `Appfile`, `Matchfile` for iOS/Android submission.
- `apps/web/src/hooks.server.ts` — CORS handling allows `capacitor://localhost`. **Extend** to handle Stripe webhook endpoint (needs raw body, not JSON-parsed).
- `packages/db/src/tenant.ts` — `tenantDb()` wrapper with query/insert/update/delete. **Reuse** for all new tenant-scoped tables (notifications, payments, deposits).
- `apps/mobile/src/lib/api.ts` — Mobile fetch wrapper with streaming support. **Reuse** for push token registration API calls.
- `apps/mobile/src/lib/auth.ts` — Capacitor Preferences for device token persistence. **Extend** with push token persistence.
- `apps/web/src/lib/server/customers/index.ts` — Customer CRUD with preference extraction. **Extend** with no-show tracking functions.
- `apps/web/src/lib/validation/schemas.ts` — Zod v4 validation schemas. **Add** deposit, notification preference, and cancellation policy schemas.

## Constraints

- **Capacitor 8 + SPM** — iOS dependencies must be added via Swift Package Manager (not CocoaPods). Firebase iOS SDK supports SPM.
- **No Android project yet** — `apps/mobile/android/` is empty. Must run `npx cap add android` before Android push setup. This creates the full Android project structure.
- **SvelteKit node adapter** — The web app runs as a Node.js server. pg-boss needs to start alongside the SvelteKit server (in `hooks.server.ts` or a startup script). Cannot use edge/serverless for job workers.
- **Stripe webhook needs raw body** — SvelteKit auto-parses request bodies. The Stripe webhook endpoint must read `event.request.text()` or similar to get the raw body for signature verification. Must NOT use `json()` before verification.
- **Single Drizzle migration path** — All schema changes go through `packages/db/drizzle/`. New tables/columns need a migration generated via `drizzle-kit generate`.
- **EUR currency default** — Services use EUR (D015). Stripe PaymentIntents must use `eur` currency to match.
- **Phone-based identity** — Customer identity is phone-number-only (D004). Stripe Customers can be linked by phone or created per tenant-customer pair.
- **Dev-mode bypass pattern** — All external service calls (Twilio, Stripe, FCM) need dev-mode bypass to enable local development without credentials (matching D055 pattern).
- **5 locales** — Mobile app supports de, en, es, fr, it. All new notification-related i18n keys must be added to all 5 locales. Web admin supports de, en.
- **Twilio already integrated** — OTP uses Twilio Verify API. SMS notifications use Twilio Programmable SMS API (different endpoint, same credentials).
- **No admin auth yet** — Admin dashboard has no auth (D010). Admin-facing deposit/no-show features must work without auth for now.

## Common Pitfalls

- **Push notification token rotation** — FCM/APNs tokens can change at any time (app reinstall, OS update). Must handle `registration` event on every app launch, not just first time. Store the latest token server-side and update on change.
- **Stripe webhook idempotency** — Stripe may send the same webhook event multiple times. All webhook handlers must be idempotent. Use the event ID to deduplicate.
- **Stripe hold expiration** — `capture_method: 'manual'` PaymentIntents expire after 7 days (cards). If the appointment is more than 7 days out, cannot hold the deposit that long. Must either capture immediately (no refund complexity) or hold only for near-term appointments.
- **APNs certificate vs key** — Apple Push Notification service supports two auth methods: certificates (expire yearly) and keys (don't expire). **Use APNs keys** — they don't expire and work across all apps in the team. Firebase can use either.
- **Android notification channels** — Android 8+ requires notification channels. Must create a channel before sending notifications. The `@capacitor/push-notifications` plugin supports `createChannel()`.
- **pg-boss connection pooling** — pg-boss needs its own connection configuration. If sharing the same `DATABASE_URL`, it creates its own pool. Make sure the total pool size (drizzle + pg-boss) doesn't exceed PostgreSQL's `max_connections`.
- **SvelteKit request body consumption** — SvelteKit's `event.request` body can only be read once. The Stripe webhook endpoint must read the raw body before any middleware or validation consumes it.
- **Timezone-aware reminder scheduling** — Reminders must fire relative to the appointment's local time, not UTC. pg-boss supports timezone-aware cron, but individual job scheduling (e.g., "24h before this appointment") should use absolute timestamps.
- **Firebase project setup** — FCM requires a Firebase project with `google-services.json` (Android) and `GoogleService-Info.plist` (iOS). These must be created in the Firebase Console before push can work. This is a manual step.
- **Capacitor WebView and Stripe.js** — Stripe.js works in Capacitor's WebView, but the payment sheet may need careful CSP and origin configuration. Test early on real devices.
- **App Store review rejection** — Apple may reject for: missing privacy policy, payment-related compliance, push notification misuse, or incomplete metadata. Prepare privacy policy and ensure all payment flows use Stripe (no custom card collection).

## Open Risks

- **Firebase project creation is manual** — Cannot be automated by the agent. The user must create a Firebase project, enable Cloud Messaging, and download config files. This blocks push notification development.
- **Stripe account setup is manual** — The user must create a Stripe account, get API keys, and configure webhooks. This blocks payment development.
- **Apple Developer account required** — App Store submission requires an active Apple Developer Program membership ($99/year) and provisioning profiles. Fastlane `match` can manage certificates but the account must exist.
- **Google Play Console account required** — Android submission requires a Google Play Developer account ($25 one-time) and an app listing.
- **Privacy policy and terms** — Required for both app stores and for Stripe. Legal text must be provided by the user or generated with appropriate guidance. Cannot ship without it.
- **7-day Stripe hold limit** — If appointments can be booked more than 7 days out, the deposit hold will expire before the appointment. Need a strategy: capture immediately with refund-on-cancel, or only require deposits for appointments within 7 days.
- **SMS costs** — Twilio SMS costs ~$0.0079/message (US) to ~$0.08/message (international). For a salon with 50 appointments/day, that's ~$6-60/day for confirmations + reminders. Must be considered in pricing.
- **pg-boss schema creation** — pg-boss creates its own tables in the database. First `boss.start()` call runs migrations. This is safe but adds ~10 tables to the database. Ensure the DATABASE_URL user has CREATE TABLE permission.

## Candidate Requirements (advisory — not auto-binding)

The following gaps were identified during research. They are surfaced as candidates for the user to consider, not automatically added to scope.

- **CR001 — Push notification opt-in/opt-out per customer** — Customers should be able to control whether they receive push notifications. App stores may require this. Currently not in any requirement.
- **CR002 — Notification preferences (push vs SMS vs both)** — Some customers may prefer SMS only, others push only. No requirement covers preference management.
- **CR003 — Admin notification settings per tenant** — Studio owner should configure: reminder timing (24h, 1h), deposit amount, cancellation cutoff, no-show thresholds. Currently these are mentioned but no admin UI requirement exists.
- **CR004 — Stripe webhook endpoint security** — The webhook endpoint must verify Stripe signatures and be rate-limited. Not explicitly a requirement but table-stakes for payment security.
- **CR005 — Privacy policy page** — Required by both App Store and Google Play. Also required by Stripe for payment processing. No requirement covers this.
- **CR006 — Deposit receipt/confirmation email** — After a deposit is captured, the customer should receive a receipt. Stripe can auto-send receipts, but this needs configuration.
- **CR007 — Notification delivery status tracking** — Currently no requirement covers tracking whether notifications were delivered, opened, or failed. Important for debugging and for the admin dashboard.

## Skills Discovered

| Technology | Skill | Status |
|------------|-------|--------|
| Stripe | `wshobson/agents@stripe-integration` (4.6K installs) | available — recommended for Stripe best practices |
| Stripe | `stripe/ai@stripe-best-practices` (1.3K installs) | available — official Stripe skill |
| Capacitor Push | `cap-go/capgo-skills@capacitor-push-notifications` (76 installs) | available — directly relevant to Capacitor push setup |
| Fastlane | `greenstevester/fastlane-skill@setup-fastlane` (18 installs) | available — low install count but relevant |
| Frontend Design | `frontend-design` | installed — for store screenshots and polish pass |

**Recommended installs (user decision):**
- `npx skills add wshobson/agents@stripe-integration` — highest install count, covers payment intents, webhooks, and best practices
- `npx skills add cap-go/capgo-skills@capacitor-push-notifications` — directly relevant to Capacitor push notification setup
- `npx skills add stripe/ai@stripe-best-practices` — official Stripe skill, complementary to the above

## Sources

- Capacitor Push Notifications API — registration, token handling, iOS/Android setup (source: [Capacitor Docs](https://capacitorjs.com/docs/apis/push-notifications))
- Firebase Cloud Messaging with Capacitor — AppDelegate.swift modifications, FCM token forwarding (source: [Capacitor Firebase Push Guide](https://capacitorjs.com/docs/guides/push-notifications-firebase))
- Stripe PaymentIntents with manual capture — `capture_method: 'manual'` for deposit holds (source: [Stripe Docs: Place a Hold](https://docs.stripe.com/payments/place-a-hold-on-a-payment-method))
- Stripe webhook signature verification — `constructEvent()` for webhook security (source: [Stripe Node.js SDK](https://github.com/stripe/stripe-node))
- pg-boss job scheduling — cron-based scheduling, queue management, PostgreSQL-backed (source: [pg-boss Documentation](https://github.com/timgit/pg-boss))
- Stripe.js for client-side payment collection — PCI-compliant card element in WebView (source: [Stripe.js](https://github.com/stripe/stripe-js))
