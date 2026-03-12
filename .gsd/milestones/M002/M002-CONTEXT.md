# M002: Conversational AI & Customer App — Context

**Gathered:** 2026-03-12
**Status:** Ready for planning (detail planning deferred until M001 complete)

## Project Description

M002 builds the customer-facing experience — the mobile app with conversational AI chat for booking, rescheduling, and canceling appointments. It introduces phone-number identity (no accounts), customer preference memory, stylist suggestions, and a visual calendar fallback for complex scheduling scenarios.

## Why This Milestone

M001 provides the booking engine and admin dashboard. M002 makes the system accessible to customers. This is where CUTTIME's core value proposition comes alive — a customer opens the app, says "I need a haircut Thursday afternoon," and it just happens. Without this milestone, the booking engine exists but has no customer-facing interface.

## User-Visible Outcome

### When this milestone is complete, the user can:

- Open the mobile app and chat naturally to book an appointment
- Identify themselves by phone number only (OTP verification first time, device token after)
- Reschedule or cancel through the same chat interface
- See a visual calendar when conversational flow isn't sufficient
- Get personalized suggestions based on booking history (preferred stylist, usual service)
- Interact in German, English, or other supported languages

### Entry point / environment

- Entry point: Mobile app at `apps/mobile/` via Capacitor (iOS + Android simulators for dev)
- Environment: Mobile device / simulator
- Live dependencies involved: PostgreSQL database, OpenAI API, SMS provider (for OTP)

## Completion Class

- Contract complete means: AI correctly interprets booking intents, calls the right scheduling APIs, and handles edge cases (no availability, ambiguous requests)
- Integration complete means: Full flow from chat input → AI interpretation → API call → booking confirmed works end-to-end on a real device
- Operational complete means: none (production deployment is M003)

## Final Integrated Acceptance

To call this milestone complete, we must prove:

- A new customer can open the app, verify their phone number, and book an appointment through conversation
- A returning customer is recognized, gets their preferred stylist suggested, and can book with minimal input
- A customer can reschedule and cancel conversationally
- The visual calendar fallback works when the AI can't resolve a request conversationally
- The AI responds correctly in at least German and English

## Risks and Unknowns

- **AI reliability** — LLM responses can be unpredictable. Function calling helps, but edge cases will exist.
- **Conversation design** — what happens when the AI doesn't understand? What's the fallback?
- **OTP delivery** — SMS provider reliability and cost.
- **Preference memory accuracy** — how much history to consider, staleness of preferences.
- **Latency** — OpenAI API response time affects the "instant" feel.

## Existing Codebase / Prior Art

- `apps/mobile/` — SvelteKit SPA with Capacitor 8. Customer app lives here.
- `apps/mobile/capacitor.config.ts` — Capacitor config (needs app ID and name update).
- All M001 API endpoints — scheduling engine, service catalog, staff management.
- `packages/ui/` — shared components for chat interface, calendar, etc.

> See `.gsd/DECISIONS.md` for all architectural and pattern decisions.

## Relevant Requirements

- R001 — Conversational AI booking via chat
- R002 — Phone-number identity
- R008 — Conversational rescheduling & cancellation
- R009 — Visual calendar fallback
- R010 — Full customer preference memory
- R011 — Stylist suggestion based on history
- R019 — Multilingual AI chat
- R023 — OpenAI integration (function calling)
- R024 — OTP verification for phone identity

## Scope

### In Scope

- Chat UI in mobile app
- OpenAI function calling integration
- Phone-number identity with OTP
- Customer preference storage and retrieval
- Conversational booking, rescheduling, cancellation flows
- Visual calendar fallback component
- Multilingual conversation support
- Device token for returning customers

### Out of Scope / Non-Goals

- Push / SMS notifications for reminders (M003)
- Payment / deposit (M003)
- App store submission (M003)
- Admin dashboard changes (M001 unless needed)

## Technical Constraints

- Mobile app uses static adapter (SPA mode) — no server routes in mobile app
- All API calls go to the web app's server endpoints
- OpenAI function calling, not free-form text parsing
- Must work offline-gracefully (show cached data when offline, queue actions)

## Integration Points

- **M001 APIs** — all booking, scheduling, service, and staff endpoints
- **OpenAI API** — GPT-4o or similar for conversation
- **SMS Provider** — for OTP delivery (Twilio or similar)
- **Capacitor** — native device features (push registration, device ID)

## Open Questions

- **Chat UI framework** — build custom or use a chat UI library?
- **Conversation state management** — how much context to send to OpenAI per turn?
- **Offline behavior** — what happens when the user has no connection?
- **SMS provider** — Twilio is the obvious choice, but alternatives exist.
