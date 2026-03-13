---
estimated_steps: 7
estimated_files: 8
---

# T01: Admin layout shell, dependencies, and shared infrastructure

**Slice:** S05 — Admin Dashboard — Services & Staff
**Milestone:** M001

## Description

Set up the foundational infrastructure for the entire admin dashboard: install missing dependencies, relocate validation schemas for client accessibility, create the shared API fetch wrapper with tenant ID injection, and build the sidebar-based admin layout shell. This task makes all subsequent entity pages possible.

## Steps

1. **Install `sveltekit-superforms` in `apps/web`** — Run `pnpm --filter web add sveltekit-superforms`. This is needed for SPA-mode forms in `+page.ts` files (currently only in `@repo/ui`'s deps, which doesn't make it available for direct import in apps/web load functions).

2. **Relocate validation schemas to `$lib/validation/schemas.ts`** — Move schemas from `$lib/server/validation/schemas.ts` to `$lib/validation/schemas.ts` (outside the server boundary). Replace the old file with a re-export (`export * from '$lib/validation/schemas'`) to maintain backward compatibility with all existing API routes. Verify no `$lib/server/`-specific imports exist in the schemas (they don't — pure zod).

3. **Update `$lib/server/api/utils.ts` import** — Change `import { uuidParamSchema } from '$lib/server/validation/schemas'` to import from `'$lib/validation/schemas'` (or keep working via re-export — verify).

4. **Create admin API fetch wrapper** (`$lib/admin/api.ts`) — Export an `adminFetch(path, options?)` function that wraps native `fetch`, auto-prepends the API base URL, and injects `x-tenant-id` header. For M001 (D010: no auth), resolve tenant ID by fetching the seed tenant from `/api/tenants` or hard-code the slug-based lookup. Simplest approach: hard-code a known seed tenant ID constant, or fetch it once from a tenant-resolution endpoint. Since no tenant endpoint exists, fetch it via a simple approach: store it as a module-level constant or retrieve from the database slug. **Decision: create a `GET /api/tenant` endpoint that returns the first tenant, or hard-code.** Given D010, hard-coding the seed tenant slug and resolving on first call is pragmatic. Actually simplest: make the `handleTenant` hook also check for a cookie or `x-tenant-id` in URL search params for browser-side requests, or have the admin layout fetch tenant by slug. **Final approach**: Create a tiny `GET /api/tenants/by-slug/[slug]` endpoint, call it once in the admin layout load function, store the tenant ID in a Svelte context/module variable, and use it in the fetch wrapper. OR even simpler — since all admin pages use `+page.ts` (client-side), create a shared `adminFetch` that reads tenant ID from a module-level variable set by the layout. **Simplest correct approach**: The admin `+layout.ts` fetches tenant by slug (new minimal endpoint) and passes `tenantId` via page data. The `adminFetch` wrapper accepts tenant ID as a parameter. Each `+page.ts` gets tenant ID from the parent layout data.

5. **Create `GET /api/tenants/by-slug/[slug]` endpoint** — Minimal endpoint: look up tenant by slug, return `{ data: { id, name, slug } }`. This lets the admin UI resolve the seed tenant dynamically without hard-coding UUIDs.

6. **Create admin layout** (`/admin/+layout.svelte` + `/admin/+layout.ts`) — `+layout.ts` sets `ssr: false` and loads tenant by slug (`salon-bella`). `+layout.svelte` uses `SidebarProvider` with the full shadcn-svelte Sidebar: header showing "CUTTIME Admin", menu items for Dienstleistungen (Services), Mitarbeiter (Staff), Öffnungszeiten (Hours/Holidays). Use `@lucide/svelte` icons. Include `SidebarTrigger` for mobile toggle and `SidebarInset` for the main content area. Add `Toaster` from `svelte-sonner`.

7. **Create admin index page** (`/admin/+page.svelte`) — Simple dashboard placeholder with welcome text and quick-link cards to each section. Will be enhanced in future slices.

8. **Add i18n keys** — Add all admin navigation and layout keys to `de.json` (source of truth) and `en.json`: sidebar labels, page titles, common actions (erstellen/create, bearbeiten/edit, löschen/delete, speichern/save, abbrechen/cancel, etc.).

## Must-Haves

- [ ] `sveltekit-superforms` listed as dependency in `apps/web/package.json`
- [ ] Validation schemas importable from `$lib/validation/schemas.ts` (client-safe path)
- [ ] All existing API route imports still work (re-export from old path)
- [ ] Admin fetch wrapper handles `x-tenant-id` injection
- [ ] Admin layout renders with sidebar navigation at `/admin`
- [ ] Sidebar is responsive (sheet on mobile, collapsible on desktop)
- [ ] `ssr: false` set for admin route group
- [ ] `Toaster` component mounted in admin layout
- [ ] i18n keys added to both `de.json` and `en.json`

## Verification

- `pnpm --filter web build` passes without errors
- Navigate to `/admin` in dev server — sidebar renders with navigation links
- Clicking sidebar items navigates to correct routes (even if pages don't exist yet — 404 is fine)
- Mobile viewport (≤768px) shows hamburger trigger, sidebar opens as sheet
- Check `de.json` and `en.json` have same key count and all new keys present

## Observability Impact

- Signals added/changed: Toaster component mounted — all subsequent CRUD tasks get toast feedback infrastructure for free. Console errors from failed API calls visible in devtools.
- How a future agent inspects this: Check `/admin` route renders, check network tab for tenant resolution call, check sidebar DOM structure.
- Failure state exposed: Missing tenant → API calls return 401 → visible in network tab. Schema import errors → build failure with clear path info.

## Inputs

- `apps/web/src/lib/server/validation/schemas.ts` — schemas to relocate
- `apps/web/src/lib/server/api/utils.ts` — imports uuidParamSchema
- `apps/web/src/routes/api/*/+server.ts` — all import from `$lib/server/validation/schemas`
- `packages/ui/src/components/ui/sidebar/` — sidebar component set
- `packages/db/src/seed.ts` — seed tenant slug is `salon-bella`

## Expected Output

- `apps/web/package.json` — updated with `sveltekit-superforms` dep
- `apps/web/src/lib/validation/schemas.ts` — client-accessible validation schemas
- `apps/web/src/lib/server/validation/schemas.ts` — re-export shim
- `apps/web/src/lib/admin/api.ts` — admin fetch wrapper
- `apps/web/src/routes/api/tenants/by-slug/[slug]/+server.ts` — tenant resolution endpoint
- `apps/web/src/routes/admin/+layout.svelte` — admin sidebar shell
- `apps/web/src/routes/admin/+layout.ts` — SSR disabled, tenant resolution
- `apps/web/src/routes/admin/+page.svelte` — admin index placeholder
- `apps/web/messages/de.json` — updated with admin nav/layout i18n keys
- `apps/web/messages/en.json` — updated with admin nav/layout i18n keys
