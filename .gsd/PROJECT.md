# Project

## What This Is

CUTTIME is an AI-driven hair appointment booking system for a hairdresser studio. Customers open a mobile app, express their booking need in natural language via chat, and the system handles everything — finding availability, booking, rescheduling, or canceling — instantly and intelligently. No accounts, no searching, no complexity. Phone number is the only identity. The backend is multi-tenant from day one to support expanding to other studios in the future.

## Core Value

A customer can book, reschedule, or cancel a hair appointment in seconds through a conversational AI interface — no accounts, no forms, no friction.

## Current State

M001 (Core Booking Engine), M002 (Conversational AI & Customer App), and M003 (Notifications, Payments & Launch Readiness) are complete. The app is feature-complete for a single-tenant salon booking system. All business logic — AI chat booking, scheduling, notifications, payments, no-show reputation — is wired and builds clean. Next step is UAT with real credentials and app store submission:

- **Database**: PostgreSQL with Drizzle ORM in shared `@repo/db` package. Multi-tenant schema with 12 tables (tenants, services, staff, staffCapabilities, appointments, studioHours, holidays, staffShifts, customers, chatSessions, chatMessages + relations). Structural tenant isolation via `tenantDb()` wrapper.
- **APIs**: 18 server route handlers — M001's 14 CRUD/scheduling routes plus `/api/chat` (streaming AI), `/api/auth/request-otp`, `/api/auth/verify-otp`, `/api/auth/me`.
- **Scheduling engine**: Computes available 15-minute slots by intersecting 5 constraint layers (studio hours, holidays, staff capabilities, staff shifts, existing bookings with buffer time). Concurrent booking safety via PostgreSQL advisory locks.
- **AI chat**: OpenAI function calling with 8 tools (list_services, list_staff, check_availability, create_appointment, list_my_appointments, reschedule_appointment, cancel_appointment, show_calendar). Streaming line-delimited JSON responses. 20-message sliding context window. Multilingual (de, en, es, fr, it). System prompt with strict no-hallucination rules.
- **Customer identity**: Phone-number only via OTP (Twilio Verify in prod, bypass code 000000 in dev). Device token for returning sessions stored via @capacitor/preferences. Customer preferences extracted from last 3 appointments.
- **Mobile app**: SvelteKit SPA at `apps/mobile/` with Capacitor 8. Auth gate (PhoneInput → OtpVerify), chat UI with streaming display, message bubbles, tool status indicators. Visual calendar fallback (CalendarSlotPicker in Drawer) with date/service/staff filters and on-demand slot fetching. iOS project scaffolded.
- **Admin dashboard**: Responsive web UI at `/admin` with pages for services, staff (with capability/shift management), studio hours/holidays, and appointments (calendar view with create/reschedule/cancel). Uses shadcn-svelte components, sveltekit-superforms SPA mode, and premium styling.
- **Notifications (M003/S01)**: Full notification infrastructure — push via Firebase Admin SDK, SMS via Twilio Programmable SMS, scheduled reminders via pg-boss. Notification service layer with 6 orchestration functions. Fire-and-forget triggers wired into AI tool handlers for create/reschedule/cancel. Push token registration endpoint. Capacitor push module with dual-path initialization. Native iOS Firebase setup (AppDelegate + SPM). Dev-mode bypass for all external calls.
- **Deposits & Cancellation Policy (M003/S02)**: Complete Stripe deposit payment flow. Deposits table with full lifecycle (pending/captured/refunded/forfeited/failed). Tenant-configurable deposit settings (amount, cutoff hours, required toggle). Stripe SDK wrapper with dev-mode bypass. Payment service: createDepositIntent, refundDeposit, forfeitDeposit, canCancelFree. API endpoints: POST /api/payments/create-intent and POST /api/webhooks/stripe with idempotent event processing. Admin settings page at /admin/settings with superForm. Mobile PaymentForm.svelte with Stripe Elements and dev bypass. AI cancellation handler enforces policy — refunds before cutoff, forfeits after. 3 deposit notification templates with orchestration functions.
- **No-Show Reputation (M003/S03)**: Complete no-show reputation tracking and deposit escalation. Schema columns: noShowCount, lastNoShowAt, depositRequiredOverride on customers; noShowThreshold on tenants. Reputation service with 4 functions (recordNoShow with SQL-level atomic increment, getReputationStatus, isDepositRequired combining tenant + customer flags, resetReputation). API endpoints: PATCH /api/appointments/[id]/status (no_show transition with validation), GET /api/customers (reputation data + threshold), PATCH /api/customers/[id]/reputation (reset). AI handleCreateAppointment checks isDepositRequired instead of simple tenant flag — flagged customers auto-route to deposit payment flow. Admin customers page at /admin/customers with reputation table, status badges, expandable no-show history, reset/remove-override controls. No-show warning notification at threshold crossing.
- **Test suite**: 203+ tests across 14+ test files running against live PostgreSQL, plus 10 new reputation contract tests. Covers schema validation, seed data, tenant isolation, all CRUD layers, customer service layer (30 tests), scheduling engine (13 constraint tests), concurrent booking (3-racer parallel test), API contracts, notification CRUD (14 tests), pg-boss lifecycle (7 tests), deposit CRUD and status transitions, canCancelFree cancellation policy logic, and reputation data operations.
- **i18n**: Web app: 251 keys in de and en locales for admin UI, notification templates, deposit settings, reputation management, privacy policy, and terms of service. Mobile app: 79 keys in all 5 locales (de, en, es, fr, it) for chat, auth, calendar, notification, payment, no-show deposit notice, and legal links.
- **App Store Readiness (M003/S04)**: Android project scaffolded via Capacitor. Branded CT monogram app icons and splash screens generated for both iOS and Android. Privacy policy at /privacy and terms of service at /terms (i18n, DSGVO-compliant). Fastlane configured with iOS TestFlight and Android internal track lanes. Localized store metadata (de-DE, en-US) for both App Store and Google Play. Comprehensive SUBMISSION-GUIDE.md documents all manual prerequisites from developer accounts through post-submission iteration. Android push notification channel configured for Android 8+.

## Architecture / Key Patterns

- **Monorepo**: pnpm workspaces + Turborepo. Apps in `apps/`, shared packages in `packages/`.
- **Web app**: SvelteKit with node adapter (SSR). Admin dashboard and all API routes live here.
- **Mobile app**: SvelteKit with static adapter (SPA). Capacitor 8 wraps it for iOS + Android. Customer-facing chat lives here.
- **Database**: `@repo/db` shared package. Import schema from `@repo/db/schema`, client from `@repo/db/client`, tenant helpers from `@repo/db/tenant`.
- **Tenant isolation**: `tenantDb(db, tenantId)` wrapper enforces tenant scoping at the query layer. Every query/insert/update/delete is automatically scoped.
- **Service layer**: Pure functions accepting `(db, tenantId, ...params)`. Located in `apps/web/src/lib/server/{services,staff,hours,shifts,scheduling,appointments,customers,auth,ai}/`.
- **API pattern**: Routes at `apps/web/src/routes/api/`. Response envelope: `{ data: T }` success, `{ error: string }` failure. Utility tuple pattern for validation. CORS configured for Capacitor origins.
- **Admin pattern**: Client-side `+page.ts` with `ssr: false`. `adminFetch` wrapper auto-injects `x-tenant-id`. Tenant resolved by slug via layout load.
- **Mobile pattern**: `mobileFetch`/`mobileFetchJSON`/`mobileFetchStream` wrappers inject `x-tenant-id` and `x-device-token` headers. Tenant resolved by slug. Device token stored via @capacitor/preferences.
- **AI pattern**: Tool schemas in zod v3 (isolated from project's zod v4). Tool executor dispatches to service layer functions directly. Streaming via line-delimited JSON. System prompt enriched with customer context for personalization.
- **Customer auth**: Phone OTP → device token (UUID stored in customers table). No JWT. `x-device-token` header for authenticated requests.
- **UI**: shadcn-svelte components in `packages/ui/`. Compose with these first.
- **Styling**: Tailwind CSS 4. Use `cn()` from `@repo/ui/utils` for conditional classes.
- **i18n**: Paraglide JS. Base locale is `de` (German). `de.json` is source of truth.
- **Svelte**: Always Svelte 5 runes syntax. Use `runed` utilities where possible.
- **Forms**: sveltekit-superforms in SPA mode with shadcn-svelte form components. Zod4 schemas in `$lib/validation/schemas.ts`.
- **Icons**: `@lucide/svelte`

## Capability Contract

See `.gsd/REQUIREMENTS.md` for the explicit capability contract, requirement status, and coverage mapping.

## Milestone Sequence

- [x] M001: Core Booking Engine — Multi-tenant data model, service catalog, staff scheduling, appointment engine, admin dashboard
- [x] M002: Conversational AI & Customer App — Chat interface, OpenAI integration, preference memory, phone-number identity, visual calendar fallback
- [x] M003: Notifications, Payments & Launch — Push/SMS notifications, deposits, no-show reputation, cancellation policy, app store readiness
