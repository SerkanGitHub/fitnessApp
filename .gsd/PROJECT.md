# Project

## What This Is

CUTTIME is an AI-driven hair appointment booking system for a hairdresser studio. Customers open a mobile app, express their booking need in natural language via chat, and the system handles everything — finding availability, booking, rescheduling, or canceling — instantly and intelligently. No accounts, no searching, no complexity. Phone number is the only identity. The backend is multi-tenant from day one to support expanding to other studios in the future.

## Core Value

A customer can book, reschedule, or cancel a hair appointment in seconds through a conversational AI interface — no accounts, no forms, no friction.

## Current State

M001 (Core Booking Engine) is complete. The backend and admin dashboard are fully functional:

- **Database**: PostgreSQL with Drizzle ORM in shared `@repo/db` package. Multi-tenant schema with 9 tables (tenants, services, staff, staffCapabilities, appointments, studioHours, holidays, staffShifts). Structural tenant isolation via `tenantDb()` wrapper.
- **APIs**: 14 server route handlers covering services CRUD, staff CRUD with capabilities, studio hours/holidays, staff shifts, scheduling engine (available slot computation), and appointment management (create, reschedule, cancel, walk-in).
- **Scheduling engine**: Computes available 15-minute slots by intersecting 5 constraint layers (studio hours, holidays, staff capabilities, staff shifts, existing bookings with buffer time). Concurrent booking safety via PostgreSQL advisory locks.
- **Admin dashboard**: Responsive web UI at `/admin` with pages for services, staff (with capability/shift management), studio hours/holidays, and appointments (calendar view with create/reschedule/cancel). Uses shadcn-svelte components, sveltekit-superforms SPA mode, and premium styling.
- **Test suite**: 147 tests across 11 test files running against live PostgreSQL. Covers schema validation, seed data, tenant isolation, all CRUD layers, scheduling engine (13 constraint tests), concurrent booking (3-racer parallel test), and API contracts.
- **i18n**: 159 keys in de (base) and en locales for all admin UI.

The scaffolding from before M001 remains:
- SvelteKit web app (SSR, Node adapter) at `apps/web/`
- SvelteKit mobile app (SPA, Static adapter + Capacitor 8) at `apps/mobile/`
- Shared UI library with 56 shadcn-svelte components at `packages/ui/`
- Paraglide i18n (base locale: German)
- Tailwind CSS 4, Svelte 5 runes, TypeScript strict mode
- Turborepo + pnpm workspaces

## Architecture / Key Patterns

- **Monorepo**: pnpm workspaces + Turborepo. Apps in `apps/`, shared packages in `packages/`.
- **Web app**: SvelteKit with node adapter (SSR). Admin dashboard lives here.
- **Mobile app**: SvelteKit with static adapter (SPA). Capacitor 8 wraps it for iOS + Android. Customer-facing chat lives here.
- **Database**: `@repo/db` shared package. Import schema from `@repo/db/schema`, client from `@repo/db/client`, tenant helpers from `@repo/db/tenant`.
- **Tenant isolation**: `tenantDb(db, tenantId)` wrapper enforces tenant scoping at the query layer. Every query/insert/update/delete is automatically scoped.
- **Service layer**: Pure functions accepting `(db, tenantId, ...params)`. Located in `apps/web/src/lib/server/{services,staff,hours,shifts,scheduling,appointments}/`.
- **API pattern**: Routes at `apps/web/src/routes/api/`. Response envelope: `{ data: T }` success, `{ error: string }` failure. Utility tuple pattern for validation.
- **Admin pattern**: Client-side `+page.ts` with `ssr: false`. `adminFetch` wrapper auto-injects `x-tenant-id`. Tenant resolved by slug via layout load.
- **UI**: shadcn-svelte components in `packages/ui/`. Compose with these first.
- **Styling**: Tailwind CSS 4. Use `cn()` from `@repo/ui/utils` for conditional classes.
- **i18n**: Paraglide JS. Base locale is `de` (German). `de.json` is source of truth.
- **Svelte**: Always Svelte 5 runes syntax. Use `runed` utilities where possible.
- **Forms**: sveltekit-superforms in SPA mode with shadcn-svelte form components. Zod4 schemas in `$lib/validation/schemas.ts`.
- **Icons**: `@lucide/svelte`
- **AI**: OpenAI function calling for conversational booking (not yet implemented — M002).

## Capability Contract

See `.gsd/REQUIREMENTS.md` for the explicit capability contract, requirement status, and coverage mapping.

## Milestone Sequence

- [x] M001: Core Booking Engine — Multi-tenant data model, service catalog, staff scheduling, appointment engine, admin dashboard
- [ ] M002: Conversational AI & Customer App — Chat interface, OpenAI integration, preference memory, phone-number identity, visual calendar fallback
- [ ] M003: Notifications, Payments & Launch — Push/SMS notifications, deposits, no-show reputation, cancellation policy, app store readiness
