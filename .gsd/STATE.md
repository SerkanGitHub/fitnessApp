# GSD State

**Active Milestone:** M003 — Notifications, Payments & Launch Readiness
**Active Slice:** S01 — Push & SMS Notifications with Scheduled Reminders
**Phase:** planned → ready for execution
**Requirements Status:** 31 active · 0 validated · 5 deferred · 0 out of scope

## Milestone Registry
- ✅ **M001:** Core Booking Engine
- ✅ **M002:** Conversational AI & Customer App
- 🔄 **M003:** Notifications, Payments & Launch Readiness

## S01 Plan Summary
- **Tasks:** T01–T07
- T01: Schema, pg-boss setup, and notification test scaffolding (est:2h)
- T02: Notification service layer — push, SMS, and scheduling functions (est:2h)
- T03: Wire notification triggers into appointment lifecycle and AI tools (est:1h30m)
- T04: Push token registration endpoint and Capacitor push module (est:1h30m)
- T05: Native iOS Firebase setup — AppDelegate, SPM, and Xcode configuration (est:1h)
- T06: i18n — Add notification keys to all 5 mobile locales (est:45m)
- T07: i18n — Add notification keys to 2 web locales (est:30m)
- **Requirements covered:** R012 (Push), R013 (SMS), R025 (Reminders), R026 (Stylist Notification)
- **Proof level:** integration (real PostgreSQL + pg-boss, dev-mode bypass for external services)

## Recent Decisions
- D088: SMS module separate from OTP module
- D089: Notification records as audit trail
- D090: pg-boss singleton key for reminder dedup
- D091: Notification body templates as server-side string interpolation
- D092: pg-boss init via once-guard in hooks.server.ts

## Blockers
- None

## Next Action
Execute T01 (schema, pg-boss setup, test scaffolding).
