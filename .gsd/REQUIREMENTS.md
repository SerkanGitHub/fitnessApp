# Requirements

This file is the explicit capability and coverage contract for CUTTIME.

## Active

### R001 — Conversational AI Booking via Chat
- Class: primary-user-loop
- Status: active
- Description: Customers can book appointments by expressing their need in natural language through a chat interface in the mobile app.
- Why it matters: This is the core differentiator — frictionless booking without forms, calendars, or multi-step flows.
- Source: user
- Primary owning slice: M002/S01
- Supporting slices: M002/S03
- Validation: unmapped
- Notes: Powered by OpenAI function calling. Must handle ambiguity gracefully.

### R002 — Phone-Number Identity (No Accounts)
- Class: primary-user-loop
- Status: active
- Description: Customers are identified solely by phone number. No signup, no passwords, no accounts.
- Why it matters: Zero-friction identity is essential to the "completed in seconds" promise.
- Source: user
- Primary owning slice: M002/S02
- Supporting slices: none
- Validation: unmapped
- Notes: OTP verification on first use, device token for subsequent sessions.

### R003 — Multi-Service Catalog
- Class: core-capability
- Status: active
- Description: Studio offers multiple service types (cuts, coloring, styling, beard trims, etc.) each with distinct durations and prices.
- Why it matters: Different services have different scheduling requirements — duration directly affects slot availability.
- Source: user
- Primary owning slice: M001/S01
- Supporting slices: M001/S02
- Validation: unmapped
- Notes: Services are tenant-scoped. Each service has name, description, duration, price, and which stylists can perform it.

### R004 — Staff Management (5+ Stylists)
- Class: core-capability
- Status: active
- Description: Studio has 5+ stylists with individual capabilities, shift assignments, and schedules.
- Why it matters: Scheduling must account for who can do what and when they're available.
- Source: user
- Primary owning slice: M001/S02
- Supporting slices: M001/S03
- Validation: unmapped
- Notes: Each stylist has a name, capabilities (which services they can perform), and shift schedule.

### R005 — Built-In Scheduling Engine
- Class: core-capability
- Status: active
- Description: The system computes available slots by intersecting studio hours, staff shifts, existing bookings, buffer times, and walk-in reservations.
- Why it matters: This is the computational core — incorrect availability breaks everything downstream.
- Source: user
- Primary owning slice: M001/S04
- Supporting slices: none
- Validation: unmapped
- Notes: Must handle concurrent requests safely. High-risk slice.

### R006 — Fixed Studio Hours + Holiday Closures
- Class: core-capability
- Status: active
- Description: Studio has fixed weekly hours (e.g., Mon-Fri 9-18, Sat 9-14) with the ability to define holiday closures.
- Why it matters: All availability is bounded by studio hours. Holidays override regular hours.
- Source: user
- Primary owning slice: M001/S03
- Supporting slices: none
- Validation: unmapped
- Notes: Per-day hours with override capability for holidays.

### R007 — Walk-In Slot Awareness
- Class: core-capability
- Status: active
- Description: The scheduling engine accounts for walk-in capacity alongside booked appointments, so stylists aren't overbooked when someone walks in.
- Why it matters: Real studios have walk-ins. Ignoring them causes double-booking in practice.
- Source: user
- Primary owning slice: M001/S04
- Supporting slices: none
- Validation: unmapped
- Notes: Configurable walk-in buffer per time block or per stylist.

### R008 — Conversational Rescheduling & Cancellation
- Class: primary-user-loop
- Status: active
- Description: Customers can reschedule or cancel appointments through the same conversational chat interface.
- Why it matters: The frictionless experience must extend to changes, not just initial booking.
- Source: user
- Primary owning slice: M002/S03
- Supporting slices: none
- Validation: unmapped
- Notes: "Can you move my Thursday cut to Friday?" should just work.

### R009 — Visual Calendar Fallback
- Class: primary-user-loop
- Status: active
- Description: For complex rescheduling scenarios, the app offers a visual calendar view as a fallback.
- Why it matters: Sometimes seeing available slots visually is faster than a back-and-forth conversation.
- Source: user
- Primary owning slice: M002/S04
- Supporting slices: none
- Validation: unmapped
- Notes: Triggered when conversational flow can't resolve quickly or when user prefers visual selection.

### R010 — Full Customer Preference Memory
- Class: differentiator
- Status: active
- Description: The AI remembers preferred stylist, usual service, preferred times, and booking frequency for each customer.
- Why it matters: Returning customers get faster service — "the usual?" becomes possible.
- Source: user
- Primary owning slice: M002/S02
- Supporting slices: M002/S01
- Validation: unmapped
- Notes: Preference data is stored per customer, tenant-scoped.

### R011 — Stylist Suggestion Based on History
- Class: differentiator
- Status: active
- Description: When a returning customer books, the AI suggests their previous stylist.
- Why it matters: Builds loyalty and reduces decision fatigue.
- Source: user
- Primary owning slice: M002/S01
- Supporting slices: none
- Validation: unmapped
- Notes: Customer can always choose a different stylist.

### R012 — Push Notifications
- Class: continuity
- Status: active
- Description: Customers receive push notifications for booking confirmations and appointment reminders.
- Why it matters: Reduces no-shows and keeps customers informed without opening the app.
- Source: user
- Primary owning slice: M003/S01
- Supporting slices: none
- Validation: unmapped
- Notes: Both iOS and Android push via Capacitor.

### R013 — SMS Notifications
- Class: continuity
- Status: active
- Description: Customers receive SMS for booking confirmations and reminders.
- Why it matters: SMS reaches customers who haven't enabled push notifications.
- Source: user
- Primary owning slice: M003/S01
- Supporting slices: none
- Validation: unmapped
- Notes: Requires SMS provider (e.g., Twilio).

### R014 — Optional Deposit / Prepayment
- Class: launchability
- Status: active
- Description: Studio can optionally require a deposit at booking time to reduce no-shows.
- Why it matters: Financial commitment reduces no-show rate significantly.
- Source: user
- Primary owning slice: M003/S02
- Supporting slices: none
- Validation: unmapped
- Notes: Requires payment processor (e.g., Stripe).

### R015 — Time-Based Cancellation Policy
- Class: launchability
- Status: active
- Description: Free cancellation up to a configurable cutoff (e.g., 24h before). After cutoff, deposit is forfeited.
- Why it matters: Protects the studio from last-minute cancellations while being fair to customers.
- Source: user
- Primary owning slice: M003/S02
- Supporting slices: none
- Validation: unmapped
- Notes: Cutoff time is configurable per tenant.

### R016 — No-Show Reputation Tracking
- Class: failure-visibility
- Status: active
- Description: System tracks no-show history per customer. Repeat offenders face escalating consequences (required deposits, temporary blocking).
- Why it matters: Protects stylists' time and studio revenue.
- Source: user
- Primary owning slice: M003/S03
- Supporting slices: none
- Validation: unmapped
- Notes: Fair 3-strike system with configurable thresholds.

### R017 — Web Admin Dashboard
- Class: admin/support
- Status: active
- Description: Studio owner can manage staff, services, schedules, and bookings through a web dashboard.
- Why it matters: The owner needs full control over the studio's operations.
- Source: user
- Primary owning slice: M001/S05
- Supporting slices: M001/S06
- Validation: unmapped
- Notes: Lives in the `apps/web/` SvelteKit app.

### R018 — Mobile-Friendly Admin View
- Class: admin/support
- Status: active
- Description: Admin dashboard is responsive and usable on mobile devices for quick checks on the go.
- Why it matters: Studio owner is often on the floor, not at a desk.
- Source: user
- Primary owning slice: M001/S05
- Supporting slices: M001/S06
- Validation: unmapped
- Notes: Responsive design, not a separate mobile admin app.

### R019 — Multilingual AI Chat
- Class: core-capability
- Status: active
- Description: The conversational AI handles German (primary), English, and additional languages.
- Why it matters: Customer base may speak different languages.
- Source: user
- Primary owning slice: M002/S01
- Supporting slices: none
- Validation: unmapped
- Notes: AI detects language from input and responds in kind. UI strings via paraglide.

### R020 — iOS + Android Simultaneous Launch
- Class: launchability
- Status: active
- Description: The customer-facing mobile app launches on both iOS and Android simultaneously.
- Why it matters: Can't exclude half the customer base.
- Source: user
- Primary owning slice: M003/S04
- Supporting slices: none
- Validation: unmapped
- Notes: Capacitor 8 handles both platforms from the same SvelteKit SPA.

### R021 — Premium / Modern UI Aesthetic
- Class: differentiator
- Status: active
- Description: The app and admin dashboard have a clean, modern, premium feel — high-end salon aesthetic.
- Why it matters: Visual quality reflects the studio's brand.
- Source: user
- Primary owning slice: M001/S05
- Supporting slices: M002/S01, M003/S04
- Validation: unmapped
- Notes: shadcn-svelte base with custom theming.

### R022 — Self-Hosted Backend with PostgreSQL
- Class: constraint
- Status: active
- Description: Backend uses SvelteKit server routes with PostgreSQL for all persistent data.
- Why it matters: Full control over data, no BaaS lock-in.
- Source: inferred
- Primary owning slice: M001/S01
- Supporting slices: none
- Validation: unmapped
- Notes: Need to choose ORM/query builder (Drizzle or Prisma).

### R023 — OpenAI Integration (Function Calling)
- Class: integration
- Status: active
- Description: The conversational AI uses OpenAI's API with function calling to translate natural language into structured booking actions.
- Why it matters: Function calling ensures the AI produces structured, reliable booking operations rather than free-form text.
- Source: user
- Primary owning slice: M002/S01
- Supporting slices: none
- Validation: unmapped
- Notes: Requires OPENAI_API_KEY.

### R024 — OTP Verification for Phone Identity
- Class: compliance/security
- Status: active
- Description: First-time users verify their phone number via a one-time code sent by SMS.
- Why it matters: Prevents impersonation and spam bookings.
- Source: inferred
- Primary owning slice: M002/S02
- Supporting slices: none
- Validation: unmapped
- Notes: Requires SMS provider. Subsequent sessions use device token.

### R025 — Automated Appointment Reminders
- Class: continuity
- Status: active
- Description: System sends automated reminders at configurable intervals (e.g., 24h and 1h before appointment).
- Why it matters: Reduces no-shows significantly.
- Source: inferred
- Primary owning slice: M003/S01
- Supporting slices: none
- Validation: unmapped
- Notes: Via push and/or SMS based on customer preferences.

### R026 — Stylist Notification of New/Changed Bookings
- Class: continuity
- Status: active
- Description: Stylists are notified when a new booking is made, rescheduled, or canceled that affects them.
- Why it matters: Stylists need to know their schedule changed without checking the app constantly.
- Source: user
- Primary owning slice: M003/S01
- Supporting slices: none
- Validation: unmapped
- Notes: Push notification or in-dashboard alert.

### R027 — Appointment Buffer Time Between Services
- Class: quality-attribute
- Status: active
- Description: Configurable buffer time between appointments to allow for cleanup, preparation, or short breaks.
- Why it matters: Back-to-back bookings without buffer lead to delays and stressed stylists.
- Source: research
- Primary owning slice: M001/S04
- Supporting slices: none
- Validation: unmapped
- Notes: Configurable per service or globally.

### R028 — Service-Specific Duration and Pricing
- Class: core-capability
- Status: active
- Description: Each service has its own duration (affecting scheduling) and price (displayed to customer).
- Why it matters: A coloring takes 2 hours, a trim takes 20 minutes — scheduling must respect this.
- Source: user
- Primary owning slice: M001/S01
- Supporting slices: M001/S02
- Validation: unmapped
- Notes: Stored per service, tenant-scoped.

### R029 — Concurrent Booking Safety
- Class: quality-attribute
- Status: active
- Description: No double-booking is possible even under concurrent requests for the same slot.
- Why it matters: Two customers booking the same stylist at the same time must not both succeed.
- Source: research
- Primary owning slice: M001/S04
- Supporting slices: none
- Validation: unmapped
- Notes: Use database-level locking or optimistic concurrency.

### R034 — Multi-Tenant Data Architecture
- Class: constraint
- Status: active
- Description: All database tables are tenant-scoped from day one. The studio is the first tenant; the architecture supports adding more studios without migration.
- Why it matters: Retrofitting multi-tenancy is extremely expensive. Building it now is cheap.
- Source: user
- Primary owning slice: M001/S01
- Supporting slices: all
- Validation: unmapped
- Notes: Every query is tenant-scoped. No data leaks between tenants.

### R036 — Tenant-Scoped Data Isolation
- Class: compliance/security
- Status: active
- Description: Every database query is scoped to the active tenant. No cross-tenant data access is possible.
- Why it matters: Data isolation is a security fundamental for multi-tenant systems.
- Source: user
- Primary owning slice: M001/S01
- Supporting slices: all
- Validation: unmapped
- Notes: Enforced at the query layer, not just application logic.

## Deferred

### R030 — Google Calendar Sync for Stylists
- Class: integration
- Status: deferred
- Description: Stylists can sync their CUTTIME schedule with Google Calendar.
- Why it matters: Some stylists prefer managing their availability in Google Calendar.
- Source: research
- Primary owning slice: none
- Supporting slices: none
- Validation: unmapped
- Notes: Deferred — built-in scheduling is the primary approach. Can add later.

### R031 — Customer Reviews / Ratings
- Class: differentiator
- Status: deferred
- Description: Customers can leave reviews or ratings for stylists after their appointment.
- Why it matters: Builds trust and helps new customers choose a stylist.
- Source: research
- Primary owning slice: none
- Supporting slices: none
- Validation: unmapped
- Notes: Deferred — not essential for initial launch.

### R032 — Waitlist When Fully Booked
- Class: continuity
- Status: deferred
- Description: When no slots are available, customers can join a waitlist and get notified if a slot opens.
- Why it matters: Captures demand that would otherwise be lost.
- Source: research
- Primary owning slice: none
- Supporting slices: none
- Validation: unmapped
- Notes: Deferred — nice to have, not critical for launch.

### R033 — Analytics Dashboard
- Class: admin/support
- Status: deferred
- Description: Dashboard showing busiest hours, popular services, revenue trends, and no-show rates.
- Why it matters: Data-driven decisions about staffing, pricing, and operations.
- Source: research
- Primary owning slice: none
- Supporting slices: none
- Validation: unmapped
- Notes: Deferred — operational data accumulates first, analytics come later.

### R035 — Studio Onboarding & Marketplace UI
- Class: core-capability
- Status: deferred
- Description: Self-service onboarding for new studios to join the platform. Public marketplace for customers to discover studios.
- Why it matters: Required for scaling beyond the first studio.
- Source: user
- Primary owning slice: none
- Supporting slices: none
- Validation: unmapped
- Notes: Deferred — multi-tenant foundation (R034) is built now; onboarding UI comes in a future milestone.

## Out of Scope

*(none currently)*

## Traceability

| ID | Class | Status | Primary owner | Supporting | Proof |
|---|---|---|---|---|---|
| R001 | primary-user-loop | active | M002/S01 | M002/S03 | unmapped |
| R002 | primary-user-loop | active | M002/S02 | none | unmapped |
| R003 | core-capability | active | M001/S01 | M001/S02 | unmapped |
| R004 | core-capability | active | M001/S02 | M001/S03 | unmapped |
| R005 | core-capability | active | M001/S04 | none | unmapped |
| R006 | core-capability | active | M001/S03 | none | unmapped |
| R007 | core-capability | active | M001/S04 | none | unmapped |
| R008 | primary-user-loop | active | M002/S03 | none | unmapped |
| R009 | primary-user-loop | active | M002/S04 | none | unmapped |
| R010 | differentiator | active | M002/S02 | M002/S01 | unmapped |
| R011 | differentiator | active | M002/S01 | none | unmapped |
| R012 | continuity | active | M003/S01 | none | unmapped |
| R013 | continuity | active | M003/S01 | none | unmapped |
| R014 | launchability | active | M003/S02 | none | unmapped |
| R015 | launchability | active | M003/S02 | none | unmapped |
| R016 | failure-visibility | active | M003/S03 | none | unmapped |
| R017 | admin/support | active | M001/S05 | M001/S06 | unmapped |
| R018 | admin/support | active | M001/S05 | M001/S06 | unmapped |
| R019 | core-capability | active | M002/S01 | none | unmapped |
| R020 | launchability | active | M003/S04 | none | unmapped |
| R021 | differentiator | active | M001/S05 | M002/S01, M003/S04 | unmapped |
| R022 | constraint | active | M001/S01 | none | unmapped |
| R023 | integration | active | M002/S01 | none | unmapped |
| R024 | compliance/security | active | M002/S02 | none | unmapped |
| R025 | continuity | active | M003/S01 | none | unmapped |
| R026 | continuity | active | M003/S01 | none | unmapped |
| R027 | quality-attribute | active | M001/S04 | none | unmapped |
| R028 | core-capability | active | M001/S01 | M001/S02 | unmapped |
| R029 | quality-attribute | active | M001/S04 | none | unmapped |
| R034 | constraint | active | M001/S01 | all | unmapped |
| R036 | compliance/security | active | M001/S01 | all | unmapped |
| R030 | integration | deferred | none | none | unmapped |
| R031 | differentiator | deferred | none | none | unmapped |
| R032 | continuity | deferred | none | none | unmapped |
| R033 | admin/support | deferred | none | none | unmapped |
| R035 | core-capability | deferred | none | none | unmapped |

## Coverage Summary

- Active requirements: 31
- Mapped to slices: 31
- Validated: 0
- Unmapped active requirements: 0
