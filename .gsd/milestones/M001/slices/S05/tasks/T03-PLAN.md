---
estimated_steps: 5
estimated_files: 5
---

# T03: Staff management page — list, create, edit, deactivate

**Slice:** S05 — Admin Dashboard — Services & Staff
**Milestone:** M001

## Description

Build the staff management page at `/admin/staff`. Follows the same pattern established in T02 for services: table list, dialog-based create/edit with superforms SPA mode, soft-delete with visual distinction, and toast feedback. Includes a detail link on each row navigating to `/admin/staff/[id]` (built in T04).

## Steps

1. **Create `+page.ts` load function** — Fetch staff via admin API wrapper using `GET /api/staff?all=true`. Return staff array as page data.

2. **Build staff list page** (`+page.svelte`) — Page header with title and "Neuer Mitarbeiter" (New Staff) button. Table with columns: Name, E-Mail, Telefon, Status. Inactive staff get Badge ("Inaktiv") and muted styling. Each row is clickable (navigates to `/admin/staff/[id]`) and has edit button and deactivate/reactivate toggle. Reuse the same UI patterns from the services page for consistency.

3. **Extract `StaffForm.svelte`** — Dedicated form component using superforms SPA mode. Props: `mode: 'create' | 'edit'`, optional initial data, `onSuccess` callback. Uses `defaults()` with `zod4Client(createStaffSchema)` for create, `defaults(existingData, zod4Client(updateStaffSchema))` for edit. Fields: name (Input, required), email (Input type=email, optional), phone (Input, optional), sortOrder (Input type=number, optional).

4. **Wire dialog create/edit and deactivate/reactivate** — Same pattern as services: Dialog for create/edit, DELETE endpoint for deactivation, PUT with `{ active: true }` for reactivation. Toast on all outcomes. Close dialog and refresh on success.

5. **Add i18n keys** — All staff page strings to `de.json` and `en.json`: page title, table headers, form labels, button labels, success/error messages.

## Must-Haves

- [ ] Staff list shows all staff including inactive (with visual distinction)
- [ ] Create new staff via dialog form with validation
- [ ] Edit existing staff via dialog form with pre-filled data
- [ ] Deactivate/reactivate staff with toast feedback
- [ ] Row click navigates to `/admin/staff/[id]`
- [ ] Form validation errors shown inline
- [ ] Toast notifications on all CRUD operations
- [ ] i18n keys in both `de.json` and `en.json`

## Verification

- Dev server: navigate to `/admin/staff`, see seed data (Anna, Max, Lisa)
- Create new staff member "Julia" — appears in list
- Edit Julia's email — updated
- Deactivate Julia — "Inaktiv" badge shown
- Reactivate — badge removed
- Click Anna's row — navigates to `/admin/staff/[anna-id]`
- Submit form with empty name — inline validation error
- `pnpm --filter web build` passes

## Observability Impact

- Signals added/changed: Same toast/network patterns as T02.
- How a future agent inspects this: Check `/admin/staff` page, inspect network calls to `/api/staff`.
- Failure state exposed: API errors in toasts, form validation inline.

## Inputs

- `apps/web/src/routes/admin/services/+page.svelte` — pattern reference for consistency
- `apps/web/src/lib/components/admin/ServiceForm.svelte` — pattern reference for form structure
- `apps/web/src/lib/admin/api.ts` — admin fetch wrapper
- `apps/web/src/lib/validation/schemas.ts` — `createStaffSchema`, `updateStaffSchema`

## Expected Output

- `apps/web/src/routes/admin/staff/+page.ts` — load function
- `apps/web/src/routes/admin/staff/+page.svelte` — staff list page
- `apps/web/src/lib/components/admin/StaffForm.svelte` — extracted form component
- `apps/web/messages/de.json` — updated with staff page i18n keys
- `apps/web/messages/en.json` — updated with staff page i18n keys
