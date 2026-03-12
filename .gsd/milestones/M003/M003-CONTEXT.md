# M003: Notifications, Payments & Launch Readiness — Context

**Gathered:** 2026-03-12
**Status:** Ready for planning (detail planning deferred until M002 complete)

## Project Description

M003 adds the operational layer needed for a real launch — push and SMS notifications (confirmations, reminders, stylist alerts), optional deposit/prepayment with Stripe, time-based cancellation policy enforcement, no-show reputation tracking, and app store readiness for iOS and Android.

## Why This Milestone

M001 provides the engine, M002 provides the customer experience. M003 makes it production-ready. Without notifications, customers forget appointments. Without deposits, no-shows cost the studio money. Without app store submission, customers can't install the app. This milestone bridges "working prototype" to "launchable product."

## User-Visible Outcome

### When this milestone is complete, the user can:

- Receive push notifications and SMS for booking confirmations and reminders
- Optionally pay a deposit at booking time (configurable by studio)
- Cancel for free before the cutoff; deposit forfeited after
- See their no-show history (stylists/admin see reputation data)
- Download the app from the App Store and Google Play

### Entry point / environment

- Entry point: Mobile app (App Store / Google Play), web dashboard
- Environment: Production
- Live dependencies involved: PostgreSQL, OpenAI, SMS provider (Twilio), push notification service, Stripe

## Completion Class

- Contract complete means: Notification scheduling works, payment intents create and capture correctly, cancellation policy enforced at correct times
- Integration complete means: Full flow from booking → notification → reminder → appointment → no-show tracking works end-to-end
- Operational complete means: App is submitted to and approved by App Store and Google Play

## Final Integrated Acceptance

To call this milestone complete, we must prove:

- Customer books → gets push + SMS confirmation → gets reminder 24h and 1h before
- Stylist gets notified of new booking
- Customer with deposit tries to cancel after cutoff → deposit forfeited
- Repeat no-show customer → required to pay deposit on next booking
- App is installable from both stores

## Risks and Unknowns

- **App Store review** — rejection is possible, especially for payment flows
- **Push notification reliability** — iOS and Android have different push architectures
- **Stripe integration complexity** — deposits, captures, refunds, and webhook handling
- **SMS costs** — per-message pricing affects margin
- **Reminder scheduling** — needs a reliable job/cron system

## Existing Codebase / Prior Art

- All M001 and M002 code
- `apps/mobile/fastlane/` — Fastlane already scaffolded for deployment
- `apps/mobile/capacitor.config.ts` — Capacitor config for native plugins

> See `.gsd/DECISIONS.md` for all architectural and pattern decisions.

## Relevant Requirements

- R012 — Push notifications
- R013 — SMS notifications
- R014 — Optional deposit / prepayment
- R015 — Time-based cancellation policy
- R016 — No-show reputation tracking
- R020 — iOS + Android simultaneous launch
- R025 — Automated appointment reminders
- R026 — Stylist notification of new/changed bookings

## Scope

### In Scope

- Push notification infrastructure (iOS + Android via Capacitor)
- SMS notification infrastructure (Twilio or similar)
- Notification scheduling (reminder cron/jobs)
- Stripe integration for deposits
- Cancellation policy enforcement (time-based cutoff)
- No-show tracking and reputation system (3-strike escalation)
- App store preparation (metadata, screenshots, privacy policy)
- App store submission for iOS and Android
- Branding and polish pass

### Out of Scope / Non-Goals

- Multi-studio onboarding (deferred R035)
- Analytics dashboard (deferred R033)
- Google Calendar sync (deferred R030)
- Customer reviews (deferred R031)

## Technical Constraints

- Push notifications via Capacitor push plugin
- SMS via third-party provider (cost per message)
- Stripe for payments (PCI compliance handled by Stripe)
- Fastlane for app store deployment
- Reminder jobs need a scheduler (cron, pg-boss, or similar)

## Integration Points

- **Twilio** — SMS delivery for notifications and reminders
- **Apple/Google Push Services** — via Capacitor push notification plugin
- **Stripe** — payment intents, captures, refunds, webhooks
- **App Store Connect / Google Play Console** — app submission
- **All M001 + M002 systems** — notifications trigger from booking events

## Open Questions

- **Push provider** — use Capacitor's built-in push or a service like OneSignal?
- **Job scheduler** — pg-boss (PostgreSQL-based) vs external cron vs SvelteKit scheduled functions?
- **Stripe Connect** — needed for multi-tenant future? Or simple Stripe for now?
- **Privacy policy / terms** — required for app store submission. Need legal text.
