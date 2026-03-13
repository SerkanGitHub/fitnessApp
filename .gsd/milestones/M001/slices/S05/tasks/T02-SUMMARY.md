---
id: T02
parent: S05
milestone: M001
provides:
  - Services management page at /admin/services with full CRUD (list, create, edit, deactivate, reactivate)
  - ServiceForm.svelte extracted component using superforms SPA mode with zod4Client adapter
  - Superforms SPA pattern established for all future admin entity pages
  - updateServiceSchema extended with `active` field to support reactivation via PUT
key_files:
  - apps/web/src/routes/admin/services/+page.ts
  - apps/web/src/routes/admin/services/+page.svelte
  - apps/web/src/lib/components/admin/ServiceForm.svelte
  - apps/web/src/lib/validation/schemas.ts
  - apps/web/messages/de.json
  - apps/web/messages/en.json
key_decisions:
  - "D041: Add `active` field to updateServiceSchema for reactivation support via PUT endpoint"
patterns_established:
  - "Admin CRUD page pattern: +page.ts fetches via adminFetchJSON, +page.svelte renders Table with Dialog for create/edit and AlertDialog for deactivate confirmation"
  - "Superforms SPA mode: defaults(initialData, zod4Client(schema)) + superForm(..., { SPA: true, validators: zod4Client(schema), onUpdate }) for client-only forms"
  - "Form component extraction: Dedicated FormComponent.svelte with props { mode, initialData?, tenantId, onSuccess } — reusable create/edit in Dialog context"
  - "Price conversion: store as cents in DB, display as EUR in forms (divide by 100 on load, multiply by 100 on submit)"
  - "Soft-delete UX: deactivate via AlertDialog confirmation → DELETE endpoint, reactivate via direct PUT { active: true }, row opacity-60 + Inactive badge for deactivated items"
  - "List refresh: invalidateAll() after CRUD operations to re-run the load function"
  - "Import adapter from 'sveltekit-superforms/adapters' (barrel export), NOT 'sveltekit-superforms/adapters/zod4' (not in package.json exports)"
observability_surfaces:
  - "Network tab: GET /api/services?all=true fetches all services including inactive"
  - "Network tab: POST /api/services for create, PUT /api/services/[id] for edit/reactivate, DELETE /api/services/[id] for deactivate"
  - "Toast messages for all CRUD outcomes: success or error with API message"
  - "Inline form validation errors rendered via formsnap FieldErrors component"
duration: 30m
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T02: Services management page — list, create, edit, deactivate

**Built full CRUD services management page at /admin/services with superforms SPA mode, dialog-based create/edit, soft-delete with confirmation, and i18n keys for all strings.**

## What Happened

1. Created `+page.ts` load function that fetches all services (including inactive) via `adminFetchJSON('/api/services?all=true', tenantId)` from parent layout data.

2. Built services list page (`+page.svelte`) with shadcn-svelte Table components. Columns: Name (with description subtitle), Duration (formatted as "X Min."), Price (EUR formatted via `Intl.NumberFormat` from cents), Status (Active/Inactive Badge), Actions (edit + deactivate/reactivate). Inactive rows get `opacity-60` styling. Empty state with dashed border and create button shown when no services exist.

3. Extracted `ServiceForm.svelte` as a dedicated form component using superforms SPA mode. Props: `mode` ('create' | 'edit'), optional `initialData`, `tenantId`, and `onSuccess` callback. Uses `defaults(initialFormData, zod4Client(schema))` with `superForm({ SPA: true, validators: zod4Client(schema), onUpdate })`. Price is displayed in EUR in the form (divided by 100) and converted back to cents on submit (multiplied by 100). Fields: name (Input), description (Textarea), durationMinutes (number), price (number with step=0.01), sortOrder (number).

4. Wired dialog-based create/edit using shadcn-svelte Dialog component. "New Service" button opens create dialog. Edit button on each row opens edit dialog pre-filled with service data. Forms are conditionally rendered (`{#if dialogOpen}`) to reset state on close. On successful submit, dialog closes and `invalidateAll()` refreshes the list.

5. Wired deactivate/reactivate. Deactivate: AlertDialog confirmation → `DELETE /api/services/[id]` → toast success. Reactivate: direct `PUT /api/services/[id]` with `{ active: true }` → toast success. Extended `updateServiceSchema` with `active: z.boolean().optional()` (D041) to allow the PUT endpoint to accept the `active` field.

6. Added 18 i18n keys to both `de.json` and `en.json` for all services page strings: subtitle, form labels, table headers, dialog titles/descriptions, empty state, deactivate confirmation, and price hint. Both locales have 51 keys total, perfectly synchronized.

## Verification

- **Build**: `pnpm --filter web build` passes without errors.
- **Browser — List**: Navigated to `/admin/services`. Three seed services displayed (Herrenschnitt 25,00 €, Damenschnitt 45,00 €, Färben 89,00 €) with correct formatting.
- **Browser — Create**: Created "Bartpflege" (30 min, 15 EUR). Service appeared in list with correct data. Toast shown.
- **Browser — Validation**: Submitted create form with empty name. Inline error "Too small: expected string to have >=1 characters" shown. No API call made.
- **Browser — Edit**: Edited Bartpflege price from 15 to 20 EUR. List updated to show 20,00 €. Toast shown.
- **Browser — Deactivate**: Deactivated Bartpflege via AlertDialog confirmation. Row shows "Inactive" badge + muted opacity. Toast shown.
- **Browser — Reactivate**: Reactivated Bartpflege. "Inactive" badge removed, row fully opaque. Toast shown.
- **i18n sync**: Both `de.json` and `en.json` have identical key sets (51 keys each, zero diff).

### Slice-level verification (partial — T02 is intermediate):
- [x] `pnpm --filter web build` — builds without errors
- [x] Manual: full CRUD on services — create, edit, deactivate, reactivate all work
- [ ] Manual: full CRUD on staff — not yet (T03)
- [ ] Manual: staff detail with capabilities and shifts — not yet (T04)
- [x] Manual: mobile viewport shows sheet-based sidebar — verified in T01
- [x] Manual: toast notifications on CRUD — toasts fire on create/edit/deactivate/reactivate success
- [x] Manual: deactivated services show visual indicator (Inactive badge + opacity-60) and can be reactivated

## Diagnostics

- Network tab shows `GET /api/services?all=true` for list load, `POST /api/services` for create, `PUT /api/services/[id]` for edit/reactivate, `DELETE /api/services/[id]` for deactivate.
- Toast messages surface API errors to the user with the error message from `{ error: string }` envelope.
- Form validation errors rendered inline via formsnap FieldErrors (e.g., empty name field shows red error below input).
- Inactive services visually distinguished by `opacity-60` class on the table row and a secondary "Inactive" Badge.

## Deviations

- **Extended `updateServiceSchema`**: The task plan noted "If not, may need a dedicated reactivation endpoint or include `active` in the update schema." The schema was extended with `active: z.boolean().optional()` (D041) rather than creating a new endpoint — this is the simpler approach.
- **Import path correction**: The task plan referenced `zod4Client` from AGENTS.md. The actual correct import is `import { zod4Client } from 'sveltekit-superforms/adapters'` (barrel export), not from a subpath like `/adapters/zod4` which is not in the package's exports field.

## Known Issues

- None.

## Files Created/Modified

- `apps/web/src/routes/admin/services/+page.ts` — **new** load function fetching services via admin API
- `apps/web/src/routes/admin/services/+page.svelte` — **new** services list page with full CRUD UI
- `apps/web/src/lib/components/admin/ServiceForm.svelte` — **new** extracted form component with superforms SPA mode
- `apps/web/src/lib/validation/schemas.ts` — extended `updateServiceSchema` with `active` field
- `apps/web/messages/de.json` — added 18 services page i18n keys
- `apps/web/messages/en.json` — added 18 services page i18n keys
- `.gsd/DECISIONS.md` — appended D041
