# S05: Admin Dashboard — Services & Staff

**Goal:** Admin can manage services, staff, capabilities, shifts, studio hours, and holidays through a responsive web dashboard with premium styling.
**Demo:** Navigate to `/admin`, see sidebar navigation. Create/edit/delete services. Create/edit staff, assign capabilities, manage shifts. Configure studio hours and holidays. All operations persist via existing API. Works on mobile viewport.

## Must-Haves

- Sidebar-based admin layout at `/admin` with navigation to all entity pages
- Services page: list all services, create new, edit existing, soft-delete (deactivate/reactivate)
- Staff page: list all staff, create new, edit existing, soft-delete (deactivate/reactivate)
- Staff detail page: manage capabilities (assign/remove services) and shifts per staff member
- Studio hours page: view and edit weekly hours for all 7 days
- Holidays page: list holidays, add new, remove existing
- All forms use superforms SPA mode with zod4Client adapter, extracted into dedicated components
- Validation schemas accessible from client code (moved out of `$lib/server/`)
- Tenant ID injected automatically on all admin API calls via shared fetch wrapper
- i18n keys in `de.json` (source of truth) and `en.json` for all new UI strings
- Mobile-responsive layout using shadcn-svelte Sidebar responsive behavior
- Toast feedback (svelte-sonner) for all CRUD success/error states
- Soft-deleted items visually distinguished (badge, greyed styling) with reactivation option

## Proof Level

- This slice proves: integration (frontend UI → real API endpoints → database)
- Real runtime required: yes (dev server + PostgreSQL with seed data)
- Human/UAT required: yes (visual design quality, responsive behavior, interaction flow)

## Verification

- `pnpm --filter web build` — builds without errors (type-checks all new routes/components)
- Manual verification: start dev server, navigate to `/admin`, perform full CRUD on services, staff, hours, holidays
- Manual verification: staff detail page shows capabilities and shifts, both editable
- Manual verification: mobile viewport (≤768px) shows sheet-based sidebar, all pages usable
- Manual verification: toast notifications appear on create/edit/delete success and on API errors
- Manual verification: deactivated services/staff show visual indicator and can be reactivated

## Observability / Diagnostics

- Runtime signals: Toast notifications surface API errors to the user. Console errors from failed fetch calls visible in browser devtools.
- Inspection surfaces: All data flows through `/api/*` endpoints — network tab shows exact request/response. `?all=true` query param shows deactivated entities.
- Failure visibility: API error messages from `{ error: string }` envelope are displayed in toasts. Form validation errors rendered inline via formsnap field errors.
- Redaction constraints: None (no secrets in admin UI; tenant ID is not sensitive in M001 dev context).

## Integration Closure

- Upstream surfaces consumed:
  - `apps/web/src/routes/api/services/` — GET, POST, PUT, DELETE endpoints
  - `apps/web/src/routes/api/staff/` — GET, POST, PUT, DELETE endpoints
  - `apps/web/src/routes/api/staff/[id]/capabilities/` — GET, POST, DELETE endpoints
  - `apps/web/src/routes/api/staff/[id]/shifts/` — GET, PUT endpoints
  - `apps/web/src/routes/api/hours/` — GET, PUT endpoints
  - `apps/web/src/routes/api/holidays/` — GET, POST, DELETE endpoints
  - `apps/web/src/lib/server/validation/schemas.ts` — zod4 schemas (to be relocated for client access)
  - `packages/ui/src/components/ui/sidebar/` — full sidebar component set
  - `packages/ui/src/components/ui/form/` — formsnap integration components
  - `packages/ui/src/components/ui/table/` — table display components
- New wiring introduced in this slice:
  - Admin route group (`/admin`) with sidebar layout, SPA-mode load functions, and client-side API calls
  - Shared admin fetch wrapper injecting `x-tenant-id` header
  - Client-accessible validation schemas at `$lib/validation/schemas.ts`
  - Admin layout shell (sidebar + responsive provider) reused by S06
  - Shared admin components: entity patterns for list/create/edit established by S05 for S06 reuse
- What remains before the milestone is truly usable end-to-end:
  - S06: Appointments & Calendar dashboard (create/view/reschedule/cancel appointments, calendar view with availability)

## Tasks

- [x] **T01: Admin layout shell, dependencies, and shared infrastructure** `est:2h`
  - Why: Foundation for all admin pages — sidebar navigation, responsive shell, tenant context, client-accessible schemas, and package dependencies. Nothing else can be built without this.
  - Files: `apps/web/package.json`, `apps/web/src/routes/admin/+layout.svelte`, `apps/web/src/routes/admin/+layout.ts`, `apps/web/src/routes/admin/+page.svelte`, `apps/web/src/lib/validation/schemas.ts`, `apps/web/src/lib/admin/api.ts`, `apps/web/messages/de.json`, `apps/web/messages/en.json`
  - Do: (1) Install `sveltekit-superforms` in apps/web. (2) Move validation schemas from `$lib/server/validation/schemas.ts` to `$lib/validation/schemas.ts`, update all API route imports. (3) Create admin fetch wrapper in `$lib/admin/api.ts` that injects `x-tenant-id` header (hard-coded seed tenant for M001 per D010). (4) Create admin layout with shadcn-svelte SidebarProvider + Sidebar showing nav links for Services, Staff, Hours/Holidays. (5) Create admin `+layout.ts` with `ssr: false`. (6) Create placeholder admin index page. (7) Add initial i18n keys for admin nav labels in both `de.json` and `en.json`.
  - Verify: `pnpm --filter web build` passes. Dev server shows `/admin` with sidebar navigation, responsive collapse on mobile viewport.
  - Done when: `/admin` renders with working sidebar, schemas importable from `$lib/validation/schemas.ts`, all existing API route tests still pass (imports updated), admin fetch wrapper exists.

- [x] **T02: Services management page — list, create, edit, deactivate** `est:2h`
  - Why: First entity CRUD page. Establishes the superforms SPA pattern, data table rendering, and toast feedback that all subsequent entity pages will follow.
  - Files: `apps/web/src/routes/admin/services/+page.svelte`, `apps/web/src/routes/admin/services/+page.ts`, `apps/web/src/lib/components/admin/ServiceForm.svelte`, `apps/web/messages/de.json`, `apps/web/messages/en.json`
  - Do: (1) Create `+page.ts` load function fetching services via admin API wrapper. (2) Build services list page with Table components showing name, duration, price, status. (3) Extract `ServiceForm.svelte` using superforms SPA mode with `zod4Client(createServiceSchema)` / `zod4Client(updateServiceSchema)`. (4) Create dialog for create/edit with the form component. (5) Add deactivate/reactivate toggle with confirmation. (6) Wire toast notifications for all CRUD outcomes. (7) Show inactive services with badge + muted styling. (8) Add all i18n keys for services page.
  - Verify: Dev server: create a service, see it in the list. Edit it, see changes. Deactivate it, see the badge. Reactivate it. Toast shows on each action.
  - Done when: Full CRUD for services works through the UI, persisted via API, with form validation errors shown inline and success/error toasts.

- [x] **T03: Staff management page — list, create, edit, deactivate** `est:1.5h`
  - Why: Staff list and CRUD follows the same pattern as services. Includes navigation to staff detail page for capabilities/shifts.
  - Files: `apps/web/src/routes/admin/staff/+page.svelte`, `apps/web/src/routes/admin/staff/+page.ts`, `apps/web/src/lib/components/admin/StaffForm.svelte`, `apps/web/messages/de.json`, `apps/web/messages/en.json`
  - Do: (1) Create `+page.ts` load function fetching staff via admin API wrapper. (2) Build staff list page with Table components showing name, email, phone, status. (3) Extract `StaffForm.svelte` using superforms SPA mode with `zod4Client(createStaffSchema)` / `zod4Client(updateStaffSchema)`. (4) Create dialog for create/edit. (5) Add deactivate/reactivate with confirmation. (6) Add row click / detail link navigating to `/admin/staff/[id]`. (7) Wire toast notifications. (8) Add i18n keys.
  - Verify: Dev server: create staff, edit, deactivate, reactivate. Click a staff row to navigate to detail page (may be 404 until T04 — that's fine).
  - Done when: Full CRUD for staff works through the UI with validation, toasts, and inactive styling.

- [x] **T04: Staff detail page — capabilities and shifts management** `est:2h`
  - Why: Staff detail brings together capability assignment (which services a staff member can perform) and shift management (weekly schedule). Both are critical for the scheduling engine.
  - Files: `apps/web/src/routes/admin/staff/[id]/+page.svelte`, `apps/web/src/routes/admin/staff/[id]/+page.ts`, `apps/web/src/lib/components/admin/CapabilityManager.svelte`, `apps/web/src/lib/components/admin/ShiftEditor.svelte`, `apps/web/messages/de.json`, `apps/web/messages/en.json`
  - Do: (1) Create `+page.ts` load function fetching staff member, their capabilities, their shifts, and all services (for capability assignment dropdown). (2) Build staff detail page showing staff info header + two sections: Capabilities and Shifts. (3) Extract `CapabilityManager.svelte` — shows assigned services as badges/chips, select dropdown to add new capability, remove button on each. (4) Extract `ShiftEditor.svelte` — shows shifts grouped by day of week, allows adding/removing shift blocks per day, submits full shift set via PUT. (5) Wire toast notifications for capability add/remove and shift save. (6) Add i18n keys.
  - Verify: Dev server: navigate to a staff detail page, see existing capabilities and shifts (from seed data). Add a capability, remove one. Edit shifts for a day, save. All persisted via API.
  - Done when: Staff detail page shows capabilities and shifts, both fully editable with API persistence and toast feedback.

- [x] **T05: Studio hours and holidays management page** `est:1.5h`
  - Why: Studio hours and holidays define the studio's operating schedule. Hours require submitting all 7 days atomically. Holidays are a simple list with add/delete.
  - Files: `apps/web/src/routes/admin/hours/+page.svelte`, `apps/web/src/routes/admin/hours/+page.ts`, `apps/web/src/lib/components/admin/StudioHoursForm.svelte`, `apps/web/src/lib/components/admin/HolidayForm.svelte`, `apps/web/messages/de.json`, `apps/web/messages/en.json`
  - Do: (1) Create `+page.ts` load function fetching studio hours and holidays via admin API wrapper. (2) Build page with two sections: Studio Hours and Holidays. (3) Extract `StudioHoursForm.svelte` — shows all 7 days with open/close time inputs and closed toggle, submits all 7 atomically via PUT `/api/hours`. (4) Extract `HolidayForm.svelte` — form for adding a holiday (date, name, isClosed). (5) Show holidays in a list/table with delete button. (6) Wire toast notifications. (7) Add i18n keys.
  - Verify: Dev server: see seed studio hours (Mon-Fri 9-18, Sat 9-14, Sun closed). Edit a day's hours, save. See seed holiday (Weihnachten). Add a new holiday, delete it. All persisted.
  - Done when: Studio hours editable as a full 7-day form, holidays manageable with add/delete, both with validation and toasts.

- [x] **T06: Responsive polish, empty states, and final integration verification** `est:1.5h`
  - Why: Ensures the entire admin dashboard works correctly on mobile, has proper empty states, consistent styling, and all pieces integrate correctly end-to-end.
  - Files: `apps/web/src/routes/admin/+layout.svelte`, `apps/web/src/routes/admin/services/+page.svelte`, `apps/web/src/routes/admin/staff/+page.svelte`, `apps/web/src/routes/admin/hours/+page.svelte`, various component files, `apps/web/messages/de.json`, `apps/web/messages/en.json`
  - Do: (1) Verify and fix mobile sidebar behavior (sheet on mobile, collapsible on desktop). (2) Add empty state components for services list (no services yet), staff list, holidays list. (3) Review and fix any styling inconsistencies across all admin pages. (4) Ensure all deactivated entities are visually distinct. (5) Run `pnpm --filter web build` and fix any type errors. (6) Full end-to-end walkthrough: create service → create staff → assign capability → set shifts → set hours → add holiday → verify all data persists on page reload. (7) Verify all i18n keys are present and synchronized between `de.json` and `en.json`.
  - Verify: `pnpm --filter web build` passes. Full CRUD walkthrough on desktop and mobile viewports. Empty states render when no data. All toasts fire correctly.
  - Done when: Build passes, all admin pages render correctly on desktop and mobile, empty states present, full CRUD workflow works end-to-end, i18n complete for both locales.

## Files Likely Touched

- `apps/web/package.json` — add `sveltekit-superforms` dependency
- `apps/web/src/lib/validation/schemas.ts` — relocated validation schemas (client-accessible)
- `apps/web/src/lib/server/validation/schemas.ts` — re-export from new location (backward compat)
- `apps/web/src/lib/admin/api.ts` — shared fetch wrapper with tenant ID injection
- `apps/web/src/routes/admin/+layout.svelte` — admin sidebar shell
- `apps/web/src/routes/admin/+layout.ts` — `ssr: false` for admin section
- `apps/web/src/routes/admin/+page.svelte` — admin dashboard index
- `apps/web/src/routes/admin/services/+page.svelte` — services list + CRUD
- `apps/web/src/routes/admin/services/+page.ts` — services data loading
- `apps/web/src/routes/admin/staff/+page.svelte` — staff list + CRUD
- `apps/web/src/routes/admin/staff/+page.ts` — staff data loading
- `apps/web/src/routes/admin/staff/[id]/+page.svelte` — staff detail (capabilities + shifts)
- `apps/web/src/routes/admin/staff/[id]/+page.ts` — staff detail data loading
- `apps/web/src/routes/admin/hours/+page.svelte` — studio hours + holidays
- `apps/web/src/routes/admin/hours/+page.ts` — hours/holidays data loading
- `apps/web/src/lib/components/admin/ServiceForm.svelte` — service create/edit form
- `apps/web/src/lib/components/admin/StaffForm.svelte` — staff create/edit form
- `apps/web/src/lib/components/admin/CapabilityManager.svelte` — capability assignment UI
- `apps/web/src/lib/components/admin/ShiftEditor.svelte` — shift management UI
- `apps/web/src/lib/components/admin/StudioHoursForm.svelte` — 7-day hours form
- `apps/web/src/lib/components/admin/HolidayForm.svelte` — holiday add form
- `apps/web/messages/de.json` — German i18n keys (source of truth)
- `apps/web/messages/en.json` — English i18n keys
- `apps/web/src/routes/api/services/+server.ts` — import path update for schemas
- `apps/web/src/routes/api/services/[id]/+server.ts` — import path update
- `apps/web/src/routes/api/staff/+server.ts` — import path update
- `apps/web/src/routes/api/staff/[id]/+server.ts` — import path update
- `apps/web/src/routes/api/staff/[id]/capabilities/+server.ts` — import path update
- `apps/web/src/routes/api/staff/[id]/shifts/+server.ts` — import path update
- `apps/web/src/routes/api/hours/+server.ts` — import path update
- `apps/web/src/routes/api/holidays/+server.ts` — import path update
- `apps/web/src/routes/api/holidays/[id]/+server.ts` — import path update
- `apps/web/src/routes/api/appointments/+server.ts` — import path update
- `apps/web/src/routes/api/appointments/[id]/+server.ts` — import path update
- `apps/web/src/routes/api/appointments/[id]/reschedule/+server.ts` — import path update
- `apps/web/src/routes/api/availability/+server.ts` — import path update
- `apps/web/src/lib/server/api/utils.ts` — import path update
