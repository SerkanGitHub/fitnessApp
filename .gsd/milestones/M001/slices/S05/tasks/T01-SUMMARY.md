---
id: T01
parent: S05
milestone: M001
provides:
  - Admin layout shell with sidebar navigation at /admin
  - Client-accessible validation schemas at $lib/validation/schemas.ts
  - Admin API fetch wrapper with tenant ID injection
  - Tenant by-slug resolution endpoint
  - i18n keys for admin navigation and common actions
  - sveltekit-superforms dependency in apps/web
  - drizzle-orm as direct dependency (fixes pre-existing build failure)
key_files:
  - apps/web/src/routes/admin/+layout.svelte
  - apps/web/src/routes/admin/+layout.ts
  - apps/web/src/routes/admin/+page.svelte
  - apps/web/src/lib/admin/api.ts
  - apps/web/src/lib/validation/schemas.ts
  - apps/web/src/lib/server/tenants/index.ts
  - apps/web/src/routes/api/tenants/by-slug/[slug]/+server.ts
  - apps/web/messages/de.json
  - apps/web/messages/en.json
key_decisions:
  - "D036: Moved validation schemas to $lib/validation/schemas.ts with re-export shim at old path"
  - "D037: Resolve tenant by slug via new /api/tenants/by-slug/[slug] endpoint"
  - "D038: Client-side +page.ts with ssr:false, fetching via adminFetch wrapper"
  - "D040: Added drizzle-orm as direct dep of apps/web to fix pre-existing build failure"
patterns_established:
  - "Admin layout uses shadcn-svelte SidebarProvider + Sidebar with child snippet links"
  - "Admin pages use +page.ts (ssr:false) with adminFetch/adminFetchJSON for API calls"
  - "Tenant ID is resolved once in admin layout load and passed via page data"
  - "Toaster from svelte-sonner mounted in admin layout for all CRUD feedback"
observability_surfaces:
  - "GET /api/tenants/by-slug/salon-bella returns tenant info or 404 — visible in network tab"
  - "Tenant resolution failure produces 500 error page with clear error message in console"
  - "Toaster component mounted for future toast feedback across all admin pages"
duration: 45m
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T01: Admin layout shell, dependencies, and shared infrastructure

**Built admin sidebar shell at /admin with tenant resolution, client-safe validation schemas, API fetch wrapper, and i18n keys for all admin navigation and common CRUD actions.**

## What Happened

1. Installed `sveltekit-superforms` as a direct dependency in `apps/web` for SPA-mode form support.
2. Added `drizzle-orm` as a direct dependency of `apps/web` — this fixed a pre-existing build failure where Vite/Rollup couldn't resolve `drizzle-orm` from `$lib/server/` files (it was only a transitive dep via `@repo/db`).
3. Relocated validation schemas from `$lib/server/validation/schemas.ts` to `$lib/validation/schemas.ts` (client-safe path). The old file now re-exports everything for backward compatibility with all existing API routes.
4. Updated `$lib/server/api/utils.ts` to import from the canonical new path.
5. Created `$lib/admin/api.ts` with `adminFetch()`, `adminFetchJSON()`, and `resolveTenant()` — handles tenant ID injection via `x-tenant-id` header and provides typed API helpers.
6. Created `$lib/server/tenants/index.ts` with `getTenantBySlug()` query function.
7. Created `GET /api/tenants/by-slug/[slug]` endpoint for dynamic tenant resolution.
8. Created admin layout at `/admin` with shadcn-svelte `SidebarProvider` + `Sidebar` showing navigation for Dashboard, Services (Dienstleistungen), Staff (Mitarbeiter), Hours & Holidays (Öffnungszeiten & Feiertage). Layout includes `SidebarTrigger` for mobile, `SidebarRail`, and `Toaster` from svelte-sonner.
9. Created admin `+layout.ts` with `ssr: false` and tenant resolution by slug (`salon-bella`).
10. Created admin index page with welcome text and quick-link cards to each section.
11. Added 33 i18n keys to both `de.json` and `en.json` — covering admin nav labels, page titles, common CRUD actions (create/edit/delete/save/cancel/deactivate/reactivate), status labels, and toast messages.

## Verification

- **Build**: `pnpm --filter web build` passes without errors.
- **Browser**: Navigated to `/admin` — sidebar renders with all 4 navigation items (Dashboard, Services, Staff, Hours & Holidays), CT brand logo, tenant name "Salon Bella" in footer.
- **Navigation**: Clicking sidebar items navigates to correct routes (e.g., `/admin/services` shows 404 as expected since page doesn't exist yet).
- **Mobile responsive**: At mobile viewport (390x844), sidebar is hidden. Tapping the SidebarTrigger button opens sidebar as a sheet overlay with all navigation items.
- **Network**: Tenant resolution API call `GET /api/tenants/by-slug/salon-bella` returns 200 with correct tenant data.
- **i18n**: Both `de.json` and `en.json` have 33 keys with zero diff in key names.
- **Active state**: Dashboard nav item shows active styling when on `/admin`.

### Slice-level verification (partial — T01 is intermediate):
- [x] `pnpm --filter web build` — builds without errors
- [ ] Manual: full CRUD on services — not yet (T02)
- [ ] Manual: full CRUD on staff — not yet (T03)
- [ ] Manual: staff detail with capabilities and shifts — not yet (T04)
- [x] Manual: mobile viewport shows sheet-based sidebar, pages usable
- [ ] Manual: toast notifications on CRUD — infrastructure in place, wired in T02+
- [ ] Manual: deactivated entities show visual indicator — not yet (T02+)

## Diagnostics

- Network tab shows `GET /api/tenants/by-slug/salon-bella` for tenant resolution on each admin page load.
- If tenant is missing (DB not seeded), the error is: `Failed to resolve tenant "salon-bella": Tenant not found: salon-bella` — clear error in browser console.
- If DATABASE_URL is not set, the error is: `DATABASE_URL is not set. Expected format: postgresql://user:pass@host:port/dbname` — visible in server terminal.
- Dev server requires `DATABASE_URL` env var set explicitly (not just in `.env` — Vite doesn't auto-populate `process.env` for server code that reads it directly).

## Deviations

- **Added `drizzle-orm` as direct dependency**: Build was already broken before this task's changes. The pre-existing `$lib/server/services/index.ts` (and other server modules) import from `drizzle-orm` directly, but it wasn't in `apps/web/package.json`. Added it to fix the build. Recorded as D040.
- **Tenant endpoint uses server helper instead of direct drizzle-orm import in route**: Created `$lib/server/tenants/index.ts` to follow the established pattern of keeping drizzle-orm imports in `$lib/server/` modules rather than directly in `+server.ts` files.

## Known Issues

- **Dev server requires explicit `DATABASE_URL`**: The `@repo/db` package reads `process.env.DATABASE_URL` directly, which is not populated by Vite's `.env` loading into `process.env`. Dev server must be started with `DATABASE_URL=... pnpm dev` or the env var must be set in the shell. This is a pre-existing issue not introduced by this task.

## Files Created/Modified

- `apps/web/package.json` — added `sveltekit-superforms` and `drizzle-orm` as direct dependencies
- `apps/web/src/lib/validation/schemas.ts` — **new** client-accessible validation schemas (moved from server path)
- `apps/web/src/lib/server/validation/schemas.ts` — replaced with re-export shim for backward compat
- `apps/web/src/lib/server/api/utils.ts` — updated import path to canonical location
- `apps/web/src/lib/admin/api.ts` — **new** admin fetch wrapper with tenant ID injection
- `apps/web/src/lib/server/tenants/index.ts` — **new** tenant-by-slug query function
- `apps/web/src/routes/api/tenants/by-slug/[slug]/+server.ts` — **new** tenant resolution endpoint
- `apps/web/src/routes/admin/+layout.ts` — **new** admin layout load with ssr:false and tenant resolution
- `apps/web/src/routes/admin/+layout.svelte` — **new** admin sidebar shell with navigation
- `apps/web/src/routes/admin/+page.svelte` — **new** admin dashboard index page
- `apps/web/messages/de.json` — added 31 admin i18n keys (German)
- `apps/web/messages/en.json` — added 31 admin i18n keys (English)
- `.gsd/DECISIONS.md` — appended D040
