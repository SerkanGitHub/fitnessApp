# Project

## What This Is

CUTTIME is an AI-driven hair appointment booking system for a hairdresser studio. Customers open a mobile app, express their booking need in natural language via chat, and the system handles everything — finding availability, booking, rescheduling, or canceling — instantly and intelligently. No accounts, no searching, no complexity. Phone number is the only identity. The backend is multi-tenant from day one to support expanding to other studios in the future.

## Core Value

A customer can book, reschedule, or cancel a hair appointment in seconds through a conversational AI interface — no accounts, no forms, no friction.

## Current State

Fresh monorepo template. No business logic implemented yet. The scaffolding provides:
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
- **UI**: shadcn-svelte components in `packages/ui/`. Compose with these first.
- **Styling**: Tailwind CSS 4. Use `cn()` from `@repo/ui/utils` for conditional classes.
- **i18n**: Paraglide JS. Base locale is `de` (German). `de.json` is source of truth.
- **Svelte**: Always Svelte 5 runes syntax. Use `runed` utilities where possible.
- **Forms**: sveltekit-superforms in SPA mode with shadcn-svelte form components.
- **Icons**: `@lucide/svelte`
- **Backend**: Self-hosted SvelteKit server routes with PostgreSQL. Multi-tenant data model.
- **AI**: OpenAI function calling for conversational booking.

## Capability Contract

See `.gsd/REQUIREMENTS.md` for the explicit capability contract, requirement status, and coverage mapping.

## Milestone Sequence

- [ ] M001: Core Booking Engine — Multi-tenant data model, service catalog, staff scheduling, appointment engine, admin dashboard
- [ ] M002: Conversational AI & Customer App — Chat interface, OpenAI integration, preference memory, phone-number identity, visual calendar fallback
- [ ] M003: Notifications, Payments & Launch — Push/SMS notifications, deposits, no-show reputation, cancellation policy, app store readiness
