# M001: Core Booking Engine — Context

**Gathered:** 2026-03-12
**Status:** Ready for planning

## Project Description

CUTTIME is an AI-driven hair appointment booking system. M001 builds the foundational backend and admin interface — the data model, service catalog, staff scheduling, appointment engine, and admin dashboard. This is the engine that the conversational AI (M002) and notifications/payments (M003) will build on top of.

## Why This Milestone

Everything depends on a solid booking engine. The conversational AI in M002 will call booking APIs to check availability, create appointments, and manage changes. Without a correct, concurrent-safe scheduling engine and a well-structured multi-tenant data model, nothing downstream works. M001 also delivers the admin dashboard so the studio owner can manage their operations from day one.

## User-Visible Outcome

### When this milestone is complete, the user can:

- Manage services (create, edit, delete) with durations and prices through a web dashboard
- Manage staff members, their capabilities, and shift assignments
- Define studio weekly hours and holiday closures
- View computed available appointment slots for any stylist on any day
- Create, reschedule, and cancel appointments through the admin dashboard
- View appointments on a calendar with walk-in slot visibility
- Access all admin functions on mobile (responsive design)

### Entry point / environment

- Entry point: Web dashboard at `apps/web/` (e.g., `http://localhost:5174`)
- Environment: Local dev / browser
- Live dependencies involved: PostgreSQL database

## Completion Class

- Contract complete means: All API endpoints are tested, scheduling engine correctly computes availability, no double-booking under concurrent load (proven by tests)
- Integration complete means: Admin dashboard correctly calls all APIs, displays real data, and mutations persist to the database
- Operational complete means: none (no deployment in M001)

## Final Integrated Acceptance

To call this milestone complete, we must prove:

- Admin can create a service, assign a stylist who can perform it, define the stylist's shifts, set studio hours, and then see correct available slots for that service on the calendar
- Two concurrent booking attempts for the same slot result in exactly one success and one rejection
- Walk-in reservation reduces visible availability correctly

## Risks and Unknowns

- **Scheduling complexity** — intersecting studio hours, staff shifts, existing bookings, buffer times, and walk-in slots is a constraint-satisfaction problem that's easy to get subtly wrong
- **Concurrent booking safety** — PostgreSQL locking strategy needs to be proven early
- **ORM/query builder choice** — Drizzle vs Prisma affects the entire data layer
- **Multi-tenant query scoping** — must be enforced structurally, not by convention

## Existing Codebase / Prior Art

- `apps/web/` — SvelteKit web app with node adapter. Admin dashboard will live here.
- `apps/web/src/hooks.server.ts` — Paraglide middleware already configured.
- `packages/ui/` — 56 shadcn-svelte components available (button, card, dialog, drawer, form, input, table, calendar, tabs, sidebar, etc.)
- `packages/ui/src/utils.ts` — `cn()` utility for conditional classes.
- `apps/web/messages/de.json` — i18n base locale (German). Currently only has placeholder keys.

> See `.gsd/DECISIONS.md` for all architectural and pattern decisions — it is an append-only register; read it during planning, append to it during execution.

## Relevant Requirements

- R003 — Multi-service catalog (primary in S01)
- R004 — Staff management (primary in S02)
- R005 — Built-in scheduling engine (primary in S04)
- R006 — Studio hours + holidays (primary in S03)
- R007 — Walk-in awareness (primary in S04)
- R017 — Web admin dashboard (primary in S05)
- R018 — Mobile-friendly admin (primary in S05)
- R021 — Premium UI aesthetic (primary in S05)
- R022 — Self-hosted backend with PostgreSQL (primary in S01)
- R027 — Buffer time between services (primary in S04)
- R028 — Service-specific duration and pricing (primary in S01)
- R029 — Concurrent booking safety (primary in S04)
- R034 — Multi-tenant data architecture (primary in S01)
- R036 — Tenant-scoped data isolation (primary in S01)

## Scope

### In Scope

- PostgreSQL database schema with multi-tenant foundation
- Service catalog CRUD API
- Staff management CRUD API with capability assignments
- Studio hours and holiday management API
- Staff shift management API
- Scheduling engine (available slot computation)
- Appointment CRUD API with conflict prevention
- Walk-in slot reservation
- Admin dashboard with full management UI
- Calendar view for appointments
- Responsive/mobile-friendly admin design
- i18n keys for admin UI (de base locale)

### Out of Scope / Non-Goals

- Customer-facing mobile app (M002)
- Conversational AI (M002)
- Phone-number identity / authentication for customers (M002)
- Push / SMS notifications (M003)
- Payment / deposit handling (M003)
- No-show reputation system (M003)
- Studio onboarding for additional tenants (deferred)
- Admin authentication (simple seed data / dev-mode access for M001; proper auth can be added later)

## Technical Constraints

- Must use pnpm (not npm)
- Svelte 5 runes syntax only
- shadcn-svelte components for all UI
- Tailwind CSS 4 for styling, `cn()` for conditional classes
- Paraglide i18n, base locale `de`, `de.json` is source of truth
- sveltekit-superforms in SPA mode for all mutating forms
- zod4 syntax for schemas (`z.uuid()` not `z.string().uuid()`)
- Icons from `@lucide/svelte`
- Forms must be extracted into their own components

## Integration Points

- **PostgreSQL** — primary data store. Need to choose and configure ORM/query builder.
- **`packages/ui/`** — shared component library. Admin dashboard consumes these components.
- **`apps/web/`** — admin dashboard lives here as SvelteKit routes.

## Open Questions

- **ORM choice** — Drizzle ORM or Prisma? Drizzle is lighter, more SQL-oriented, better for complex queries (scheduling). Prisma is more mature, better DX for simple CRUD. Leaning Drizzle for the scheduling query complexity.
- **Database hosting** — local Docker for dev, but production hosting TBD (not needed for M001).
- **Admin auth** — simple approach for M001 (seed data, no auth). Real auth can layer on later or in a dedicated slice.
