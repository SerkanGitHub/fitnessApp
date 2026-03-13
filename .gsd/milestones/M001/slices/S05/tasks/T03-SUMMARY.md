---
id: T03
parent: S05
milestone: M001
provides:
  - Staff management page at /admin/staff with full CRUD (list, create, edit, deactivate, reactivate)
  - StaffForm.svelte extracted component using superforms SPA mode with zod4Client adapter
  - Row click navigation to /admin/staff/[id] for detail page (T04)
key_files:
  - apps/web/src/routes/admin/staff/+page.ts
  - apps/web/src/routes/admin/staff/+page.svelte
  - apps/web/src/lib/components/admin/StaffForm.svelte
key_decisions:
  - "D042: Added `active` field to updateStaffSchema for reactivation support via PUT endpoint, mirroring D041 for services"
  - "D043: Used z.union([z.email(), z.literal('')]).optional() for email field in createStaffSchema to allow empty strings from form inputs while still validating email format when provided"
patterns_established:
  - "Staff CRUD page follows identical pattern to services: +page.ts fetches via adminFetchJSON, +page.svelte renders Table with Dialog for create/edit and AlertDialog for deactivate confirmation"
  - "Row click navigation uses goto() with stopPropagation on action buttons to prevent row click when clicking edit/deactivate"
observability_surfaces:
  - "Network tab shows GET /api/staff?all=true for list load, POST /api/staff for create, PUT /api/staff/[id] for edit/reactivate, DELETE /api/staff/[id] for deactivate"
  - "Toast messages surface API errors to the user"
  - "Form validation errors rendered inline via formsnap FieldErrors"
  - "Inactive staff visually distinguished by opacity-60 class and secondary 'Inactive' Badge"
duration: 30m
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T03: Staff management page — list, create, edit, deactivate

**Built full CRUD staff management page at /admin/staff with superforms SPA mode, dialog-based create/edit, soft-delete with confirmation, row click navigation to detail page, and i18n keys for all strings.**

## What Happened

Created the staff management page following the exact same pattern established by T02 for services. The page lists all staff members (including inactive with visual distinction), supports creating new staff via dialog form, editing existing staff, and deactivating/reactivating with confirmation dialog. Each table row is clickable and navigates to `/admin/staff/[id]` (detail page built in T04).

Key implementation details:
- `+page.ts` fetches staff via `adminFetchJSON('/api/staff?all=true', tenantId)`
- `StaffForm.svelte` uses superforms SPA mode with `zod4Client` adapter, same pattern as ServiceForm
- Added `active` field to `updateStaffSchema` for reactivation support (same as D041 for services)
- Fixed email validation schema to use `z.union([z.email(), z.literal('')]).optional()` so empty form fields don't trigger email format validation
- Action buttons use `event.stopPropagation()` to prevent row click navigation when clicking edit/deactivate
- 16 new i18n keys added to both `de.json` and `en.json`

## Verification

- `pnpm --filter web build` — passes (type-checks all new routes/components)
- Browser: navigated to `/admin/staff`, saw seed data (Anna Müller, Max Weber, Lisa Schmidt)
- Browser: created new staff member "Julia Test" — appeared in list with email and phone
- Browser: edited Julia's email to "julia.updated@test.de" — updated in list
- Browser: deactivated Julia — "Inactive" badge shown, row has opacity-60
- Browser: reactivated Julia — badge removed, full opacity restored
- Browser: clicked Anna's row — navigated to `/admin/staff/d5cdc527-...` (404 expected until T04)
- Browser: submitted form with empty name — inline validation error "Too small: expected string to have >=1 characters"
- Browser: empty email field does not trigger validation error (fixed schema)
- i18n key count synchronized: de.json 67 keys, en.json 67 keys

### Slice-level verification (intermediate — partial expected):
- `pnpm --filter web build` — PASS
- Manual: navigate to `/admin`, see sidebar navigation — PASS
- Manual: full CRUD on services — PASS (from T02)
- Manual: full CRUD on staff — PASS
- Manual: staff detail page — NOT YET (T04)
- Manual: mobile viewport — NOT YET (T06)
- Manual: toast notifications on CRUD — PASS
- Manual: deactivated staff show visual indicator and can be reactivated — PASS

## Diagnostics

- Network tab shows `GET /api/staff?all=true` for list, `POST /api/staff` for create, `PUT /api/staff/[id]` for edit/reactivate, `DELETE /api/staff/[id]` for deactivate
- Toast messages surface API errors with the error message from `{ error: string }` envelope
- Form validation errors rendered inline via formsnap FieldErrors (e.g., empty name field shows red error)
- Inactive staff visually distinguished by `opacity-60` class and secondary "Inactive" Badge

## Deviations

- Added `active: z.boolean().optional()` to `updateStaffSchema` (not in original plan but required for reactivation, mirroring D041)
- Changed `email: z.email().optional()` to `z.union([z.email(), z.literal('')]).optional()` in `createStaffSchema` to fix client-side validation rejecting empty form fields

## Known Issues

- None

## Files Created/Modified

- `apps/web/src/routes/admin/staff/+page.ts` — load function fetching staff via admin API
- `apps/web/src/routes/admin/staff/+page.svelte` — staff list page with table, dialogs, CRUD
- `apps/web/src/lib/components/admin/StaffForm.svelte` — extracted form component with superforms SPA mode
- `apps/web/src/lib/validation/schemas.ts` — added `active` to updateStaffSchema, fixed email union type
- `apps/web/messages/de.json` — 16 new admin_staff_* i18n keys
- `apps/web/messages/en.json` — 16 new admin_staff_* i18n keys (English translations)
