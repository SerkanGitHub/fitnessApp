# GSD State

**Active Milestone:** M003 — Notifications, Payments & Launch Readiness
**Active Slice:** None
**Phase:** planned
**Requirements Status:** 31 active · 0 validated · 5 deferred · 0 out of scope

## Milestone Registry
- ✅ **M001:** Core Booking Engine
- ✅ **M002:** Conversational AI & Customer App
- 🔄 **M003:** Notifications, Payments & Launch Readiness (planned — 4 slices: S01 Notifications, S02 Payments, S03 No-Show, S04 App Store)

## Recent Decisions
- D079: Immediate Stripe capture with refund-on-cancel (avoids 7-day hold limit)
- D080: pg-boss started in SvelteKit hooks.server.ts
- D081: Firebase Cloud Messaging for both platforms
- D082: Push token refreshed on every app launch
- D083: Dev-mode bypass for all external services
- D084: Notification triggers are fire-and-forget side effects
- D085: Stripe webhook reads raw body before parsing
- D086: 3-strike no-show with configurable thresholds
- D087: Android project scaffolded in S04, not earlier

## Blockers
- Firebase project creation required (manual user step) — blocks S01 push notifications
- Stripe account setup required (manual user step) — blocks S02 payments
- Apple Developer account required — blocks S04 iOS submission
- Google Play Console account required — blocks S04 Android submission

## Next Action
Execute S01 (Push & SMS Notifications with Scheduled Reminders).
