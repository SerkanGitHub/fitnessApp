---
id: T06
parent: S05
milestone: M001
provides:
  - Shared EmptyState.svelte component for admin list pages
  - Responsive polish across all admin pages (mobile sidebar, horizontal scroll tables, responsive headers)
  - Verified end-to-end CRUD workflow (service create → capability assign → data persist)
key_files:
  - apps/web/src/lib/components/admin/EmptyState.svelte
  - apps/web/src/routes/admin/services/+page.svelte
  - apps/web/src/routes/admin/staff/+page.svelte
  - apps/web/src/routes/admin/hours/+page.svelte
  - apps/web/src/lib/components/admin/CapabilityManager.svelte
key_decisions: []
patterns_established:
  - "Shared EmptyState component with icon, title, optional description and CTA button for consistent empty states across admin pages"
  - "Tables wrapped in overflow-x-auto for horizontal scroll on mobile viewports"
  - "Page headers use flex-col gap-4 sm:flex-row sm:items-center sm:justify-between for responsive title + action button layout"
observability_surfaces:
  - none (polish task — no new runtime signals)
duration: ~25min
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T06: Responsive polish, empty states, and final integration verification

**Added shared EmptyState component with icons, responsive table scroll, mobile-friendly headers, and verified full E2E CRUD workflow across all admin pages.**

## What Happened

1. **Mobile sidebar behavior verified** — shadcn-svelte Sidebar component already handles mobile via Sheet overlay (triggered by `SidebarTrigger`). Tested at 390x844 viewport: sidebar opens as overlay, navigation items tappable, main content unobscured. No fixes needed — worked out of the box.

2. **EmptyState component created** — Extracted a shared `EmptyState.svelte` component (`apps/web/src/lib/components/admin/EmptyState.svelte`) with icon, title, optional description, and optional CTA button. Applied to services, staff, and holidays empty states, replacing the inline dashed-border divs. Each page now shows a contextual icon (ScissorsIcon, UsersIcon, CalendarOffIcon).

3. **Responsive fixes applied** — Tables on services, staff, and holidays pages wrapped in `overflow-x-auto` for horizontal scroll on mobile. Page headers (services, staff) changed from rigid `flex items-center justify-between` to `flex-col gap-4 sm:flex-row sm:items-center sm:justify-between` so title and button stack on mobile. CapabilityManager select changed from fixed `w-[240px]` to `w-full sm:w-[240px]` with flex-col/flex-row responsive layout.

4. **Full E2E workflow verified** — Created "Test-Service E2E" → navigated to staff detail → added it as capability → reloaded to confirm persistence. All data persists across page reloads. Toast notifications appear correctly.

5. **Build and i18n verified** — `pnpm --filter web build` passes cleanly. `de.json` and `en.json` both have 110 keys with no differences. No hardcoded display strings found in any admin Svelte component.

## Verification

- `pnpm --filter web build` — **PASS** (no errors, clean build)
- Mobile viewport (390x844): sidebar opens as Sheet overlay — **PASS**
- All admin pages usable on mobile — **PASS** (services, staff, hours, staff detail)
- Empty states render with icons and CTAs — **PASS** (services and staff have CTA, holidays has icon)
- Full CRUD workflow: service create → capability assign → data persist on reload — **PASS**
- `jq 'keys | length'` de.json = en.json = 110 — **PASS**
- No hardcoded display strings — **PASS** (grep found none)

### Slice-Level Verification Status (Final Task)

- [x] `pnpm --filter web build` — builds without errors
- [x] Manual: navigate to `/admin`, see sidebar navigation
- [x] Manual: full CRUD on services (create, edit shown in T02)
- [x] Manual: staff detail page shows capabilities and shifts, both editable
- [x] Manual: mobile viewport shows sheet-based sidebar, all pages usable
- [x] Manual: toast notifications appear on create/edit/delete success
- [x] Manual: deactivated services/staff show visual indicator (opacity-60 + Inactive badge, verified in T02/T03)

## Diagnostics

No new runtime signals — this was a polish task. Existing diagnostics remain:
- Network tab shows all API calls with request/response
- Toast messages surface API errors from `{ error: string }` envelope
- Build errors clearly indicate file/type issues
- i18n sync verifiable via `jq 'keys | length'` on de.json and en.json

## Deviations

None — all planned steps completed as specified.

## Known Issues

None.

## Files Created/Modified

- `apps/web/src/lib/components/admin/EmptyState.svelte` — New shared empty state component with icon, title, description, CTA
- `apps/web/src/routes/admin/services/+page.svelte` — Use EmptyState, responsive header, overflow-x-auto table
- `apps/web/src/routes/admin/staff/+page.svelte` — Use EmptyState, responsive header, overflow-x-auto table
- `apps/web/src/routes/admin/hours/+page.svelte` — Use EmptyState, overflow-x-auto holidays table
- `apps/web/src/lib/components/admin/CapabilityManager.svelte` — Responsive select width and layout
