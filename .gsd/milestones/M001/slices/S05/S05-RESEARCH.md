# S05: Admin Dashboard — Services & Staff — Research

**Date:** 2026-03-12

## Summary

S05 builds the web admin dashboard for managing services, staff, capabilities, shifts, studio hours, and holidays. All backend APIs already exist (S02, S03) and are proven with 114+ tests. The work is purely frontend: building a sidebar-based admin shell with responsive layout, then CRUD pages for each entity using superforms in SPA mode against the existing `/api/*` endpoints. The i18n base locale `de` must be maintained for all new UI strings.

The codebase is well-positioned for this slice. shadcn-svelte provides all necessary UI primitives including Sidebar, Form, Table, Dialog, Card, Tabs, Switch, Select, Input, Button, Badge, and Sonner toast. The `@repo/ui` package already has `sveltekit-superforms` and `formsnap` as dependencies, and the shadcn form components integrate directly. Zod v4 is installed with the `zod4`/`zod4Client` adapter available from `sveltekit-superforms/adapters`. The validation schemas from S02/S03 can be reused directly in client-side form validation.

The primary risk is scope — 6 entity types (services, staff, capabilities, shifts, studio hours, holidays) across multiple pages with forms, tables, and responsive design. The recommended approach is to build the admin layout shell first (sidebar + responsive shell), then tackle each entity page incrementally, reusing the superforms SPA pattern consistently.

## Recommendation

**Build a sidebar-based admin layout at `/admin` with nested routes for each entity.** Use the shadcn-svelte Sidebar component with `SidebarProvider` at the layout level. Each entity page gets its own route group. Forms must be extracted into dedicated components per AGENTS.md convention, using superforms in SPA mode with `zod4`/`zod4Client` adapters. Data fetching uses SvelteKit load functions calling the existing `/api/*` endpoints with the `x-tenant-id` header injected via `fetch`. For the admin tenant context, hard-code a seed tenant ID or read it from a cookie/config (per D010: no auth in M001).

**Route structure:**
```
/admin/+layout.svelte         — Sidebar shell + SidebarProvider
/admin/+page.svelte            — Dashboard overview (placeholder for now)
/admin/services/+page.svelte   — Services list + create/edit
/admin/staff/+page.svelte      — Staff list + create/edit
/admin/staff/[id]/+page.svelte — Staff detail with capabilities + shifts
/admin/hours/+page.svelte      — Studio hours + holidays management
```

**Data fetching pattern:** Use `+page.ts` (not `+page.server.ts`) with `ssr: false` for the admin section. Load functions call `/api/*` endpoints using SvelteKit's `fetch` (which auto-proxies). The `x-tenant-id` header must be included — either via a shared fetch wrapper or by setting it in hooks. Since the admin has no auth (D010), a stored tenant ID in a cookie or `localStorage` is sufficient.

**Alternative considered:** Server-side rendering with `+page.server.ts` calling service layer functions directly. Rejected because S06 will also need the same pattern and the API routes are already proven. Using the API from the client also validates the API contract end-to-end.

## Don't Hand-Roll

| Problem | Existing Solution | Why Use It |
|---------|------------------|------------|
| Form state management + validation | `sveltekit-superforms` SPA mode + `zod4` adapter | Handles dirty tracking, errors, constraints, reset, all integrated with shadcn form components |
| Form UI (labels, errors, field layout) | shadcn-svelte `Form.*` components (formsnap) | Accessible form fields with consistent styling, auto-wired error display |
| Admin navigation sidebar | shadcn-svelte `Sidebar.*` components | Full responsive sidebar with collapse, mobile sheet, all pre-built |
| Data tables (services list, staff list) | `@tanstack/table-core` + shadcn `Table.*` + `FlexRender` | Sorting, filtering, pagination out of the box. Note: **`@tanstack/table-core` must be installed** — not yet in deps |
| Toast notifications | `svelte-sonner` Toaster (already in `@repo/ui`) | Success/error feedback on CRUD operations |
| Responsive detection | `IsMobile` hook from `@repo/ui/hooks` | Uses `MediaQuery` from svelte/reactivity — already available |
| Conditional classes | `cn()` from `@repo/ui/utils` | Tailwind merge utility for conditional class composition |

## Existing Code and Patterns

- `apps/web/src/lib/server/services/index.ts` — Service CRUD functions (createService, getServices, updateService, deactivateService). Not called directly from frontend; use `/api/services` instead.
- `apps/web/src/lib/server/staff/index.ts` — Staff CRUD + capability management (createStaff, getStaff, assignCapability, removeCapability, getCapabilitiesForStaff, getStaffForService).
- `apps/web/src/lib/server/hours/index.ts` — Studio hours + holidays CRUD (getStudioHours, setStudioHours, getHolidays, addHoliday, removeHoliday).
- `apps/web/src/lib/server/shifts/index.ts` — Staff shifts CRUD + availability check (getStaffShifts, setStaffShifts, getAllShifts, isStaffAvailable).
- `apps/web/src/lib/server/validation/schemas.ts` — All zod4 schemas for validation. Reuse these directly for client-side superforms validators: `createServiceSchema`, `updateServiceSchema`, `createStaffSchema`, `updateStaffSchema`, `assignCapabilitySchema`, `setStudioHoursSchema`, `addHolidaySchema`, `setStaffShiftsSchema`, `staffShiftSchema`.
- `apps/web/src/lib/server/api/utils.ts` — API utility pattern: result-tuple `[value, null] | [null, Response]`. All API routes follow: tenant → params → body → service call → response.
- `apps/web/src/routes/+layout.svelte` — Root layout with ModeWatcher and `flex min-h-screen flex-col` structure. Admin layout will nest inside this.
- `apps/web/src/hooks.server.ts` — `handleTenant` middleware reads `x-tenant-id` header → `event.locals.tenantId`. This only works for server-side requests; client-side `fetch` must include the header explicitly.
- `packages/ui/src/components/ui/sidebar/index.ts` — Full sidebar component set (Provider, Root, Content, Header, Footer, Group, GroupLabel, GroupContent, Menu, MenuItem, MenuButton, Trigger, Rail, Inset, etc.).
- `packages/ui/src/components/ui/form/index.ts` — Formsnap integration (Field, Control, Label, FieldErrors, Description, Button, Fieldset, Legend, ElementField).
- `packages/ui/src/components/ui/data-table/index.ts` — FlexRender, renderComponent, renderSnippet, createSvelteTable utilities.
- `packages/ui/src/hooks/is-mobile.svelte.ts` — `IsMobile` class extending `MediaQuery` for responsive detection.
- `packages/ui/src/globals.css` — Custom theme with sidebar-specific CSS variables (dark sidebar with primary accent), oklch color system, Inter font, 0.125rem radius (sharp edges).

## Constraints

- **`sveltekit-superforms` is only in `@repo/ui` deps, not in `apps/web`** — The web app imports it transitively. For SPA mode usage in `+page.ts` files, `sveltekit-superforms` must be added as a direct dependency of `apps/web` (or at minimum be hoisted). Currently `apps/web/package.json` only has `zod` — needs `sveltekit-superforms` added.
- **`@tanstack/table-core` is not installed** — The `data-table` component in `@repo/ui` exports `createSvelteTable` and `FlexRender` but `@tanstack/table-core` is not listed as a dependency. Must be installed before using data tables.
- **Base locale is `de` (German)** — Despite `project.inlang/settings.json` showing `baseLocale: "en"`, AGENTS.md explicitly states `de` is the source of truth. All new i18n keys go in `de.json` first. Currently only 2 keys exist (`app_title`, `app_description`). S05 will add ~80-120 keys.
- **Locales are `en` and `de` only** — `project.inlang/settings.json` shows `locales: ["en", "de"]`. Both must be maintained.
- **Forms must be separate components** — AGENTS.md mandates extracting forms into their own components even if used only once.
- **Svelte 5 runes only** — `$props()`, `$state()`, `$derived()`, `$effect()`. No stores (`$`-prefix reactive declarations).
- **Icons from `@lucide/svelte`** — Not `lucide-svelte`.
- **Zod4 syntax** — `z.uuid()`, `z.int()`, `z.email()` — not `z.string().uuid()`.
- **`cn()` for conditional classes** — Import from `@repo/ui/utils`.
- **SPA mode for superforms** — `SPA: true` with `validators: zod4(schema)` or `zod4Client(schema)` for client-side validation.
- **API response envelope** — All APIs return `{ data: T }` on success, `{ error: string }` on failure. Frontend must unwrap `.data`.
- **Tenant ID injection** — Client-side fetches must include `x-tenant-id` header. No auth exists (D010). Need a mechanism to set the tenant context for the admin UI.
- **No auth** — D010 says no auth for M001. Admin is open access with a seed tenant.

## Common Pitfalls

- **Forgetting `x-tenant-id` header on client-side fetch** — Server middleware reads it from the request header. A custom fetch wrapper or SvelteKit `handleFetch` hook should inject it automatically for all admin API calls. Without it, all requests return 401.
- **Using `zod` adapter instead of `zod4`** — The project uses zod v4 (`zod@4.3.6`). The correct superforms adapter is `zod4` / `zod4Client` from `sveltekit-superforms/adapters`, NOT the old `zod` adapter which targets zod v3.
- **Importing from `zod` instead of `zod/v4`** — With zod v4, the main import `from 'zod'` works fine (it IS v4). But the shadcn-svelte docs show `import { z } from "zod/v4"` — this is a compatibility path. Since the project has `zod@4.3.6` installed directly, `import { z } from 'zod'` is correct.
- **Validation schemas live in server code** — The schemas in `$lib/server/validation/schemas.ts` use `$lib/server/` path prefix. For client-side superforms validators, these schemas need to be importable from the client. Either move shared schemas to `$lib/validation/` (non-server) or create thin re-exports. Since zod schemas have no server-side dependencies, they can safely be imported from `$lib/server/` in SvelteKit — the `server` directory convention only affects `+server.ts` and `+page.server.ts` files, not general imports. **Correction:** SvelteKit DOES enforce that `$lib/server/` modules can only be imported from server-side code. The schemas must be moved to `$lib/validation/` or duplicated for client use.
- **Data table without `@tanstack/table-core`** — The `createSvelteTable` function requires `@tanstack/table-core` types and runtime. Must be installed before use. Alternative: use simple `{#each}` with `Table.*` components for simpler lists.
- **superforms `defaults()` vs `superValidate()`** — In SPA mode without a load function, use `defaults(zod4(schema))` to create the initial form state. `superValidate()` is for server-side. For edit forms that receive existing data, use `defaults(existingData, zod4(schema))`.
- **Soft-delete semantics** — Services and staff use soft-delete (`active: false`). The UI should show deactivated items differently (greyed out, badge) and offer reactivation. List endpoints support `?all=true` to include inactive.
- **Studio hours must submit all 7 days** — The `setStudioHoursSchema` requires exactly 7 entries. The UI must always send the complete week even if only one day changed.
- **Staff shifts replace-all semantics** — `PUT /api/staff/[id]/shifts` replaces ALL shifts for that staff member. The UI must send the complete shift set.

## Open Risks

- **Scope vs. context window** — 6 entity types with CRUD UI is a lot for a single slice. Task decomposition must be careful: admin layout as T01, then batch entities into logical groups (services in T02, staff+capabilities in T03, hours+holidays+shifts in T04, responsive polish in T05). Tasks risk running long.
- **`$lib/server/` import restriction** — Validation schemas live in `$lib/server/validation/schemas.ts`. SvelteKit prevents importing `$lib/server/` modules from client code. The schemas need to be relocated or duplicated. This is a structural change that could affect existing API routes (they import from `$lib/server/validation/schemas`).
- **Missing dependency: `@tanstack/table-core`** — If data tables are used for services/staff lists, this needs to be installed. Simpler alternative: manual `{#each}` rendering with `Table.*` components, which avoids the dependency but loses sorting/filtering.
- **Admin tenant context** — No auth mechanism exists. Need a way to provide the tenant ID for all admin API calls. Options: (a) hard-code seed tenant UUID, (b) store in localStorage, (c) use a SvelteKit server hook that injects it. Option (a) is simplest for M001.
- **Dark sidebar theme** — The CSS variables define a dark sidebar (`--sidebar: oklch(0.15 ...)` in light mode). The admin sidebar should look correct with the existing theme without custom overrides.

## Skills Discovered

| Technology | Skill | Status |
|------------|-------|--------|
| shadcn-svelte | (built-in shadcn-svelte components in `@repo/ui`) | installed — full component library available |
| sveltekit-superforms | (covered by Context7 docs) | available via `@repo/ui` dep — adapters confirmed |
| Svelte 5 | (core framework) | installed |
| TailwindCSS v4 | (styling) | installed |
| @tanstack/table-core | No dedicated skill found | **Not installed — must add** |

No external skills are recommended for this slice. The work is entirely within established project patterns using existing libraries.

## Sources

- shadcn-svelte sidebar integration pattern (source: [shadcn-svelte docs](https://www.shadcn-svelte.com/docs/components/sidebar))
- shadcn-svelte form component with superforms + zod4Client (source: [shadcn-svelte form docs](https://www.shadcn-svelte.com/docs/components/form))
- superforms SPA mode with `defaults()` + `zod4` adapter (source: [superforms SPA docs](https://superforms.rocks/concepts/spa))
- shadcn-svelte data-table with @tanstack/table-core (source: [shadcn-svelte data-table docs](https://www.shadcn-svelte.com/docs/components/data-table))
- Existing codebase: S02 T04 summary — API route patterns, validation schemas, error handling conventions
- Existing codebase: S03 T04 summary — Hours/holidays/shifts API routes, seed data with 16 shifts + 1 holiday
