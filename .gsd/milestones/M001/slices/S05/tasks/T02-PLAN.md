---
estimated_steps: 5
estimated_files: 5
---

# T02: Services management page — list, create, edit, deactivate

**Slice:** S05 — Admin Dashboard — Services & Staff
**Milestone:** M001

## Description

Build the services management page at `/admin/services`. This is the first full CRUD entity page and establishes the superforms SPA pattern, data fetching via admin API wrapper, dialog-based create/edit, and toast feedback that all subsequent entity pages will follow. Services support soft-delete (deactivate/reactivate) with visual distinction for inactive items.

## Steps

1. **Create `+page.ts` load function** — Fetch services via the admin API wrapper using `GET /api/services?all=true` (includes inactive). Return services array as page data. Use the `tenantId` from parent layout data.

2. **Build services list page** (`+page.svelte`) — Page header with title and "Neue Dienstleistung" (New Service) button. Render services in a `Table` (shadcn-svelte Table components with `{#each}` — no `@tanstack/table-core` needed for this simple list). Columns: Name, Dauer (Duration), Preis (Price, formatted as EUR from cents), Status. Inactive services get a `Badge` ("Inaktiv") and muted text styling. Each row has an edit button and deactivate/reactivate toggle.

3. **Extract `ServiceForm.svelte`** — Dedicated form component using superforms SPA mode. Props: `mode: 'create' | 'edit'`, optional initial data, `onSuccess` callback. Uses `defaults()` with `zod4Client(createServiceSchema)` for create mode, `defaults(existingData, zod4Client(updateServiceSchema))` for edit mode. Fields: name (Input), description (Textarea), durationMinutes (Input type=number), price (Input type=number, display in EUR but store as cents), sortOrder (Input type=number, optional). On submit: call admin API wrapper (POST for create, PUT for edit), call `onSuccess` on 200/201, show toast.

4. **Wire dialog-based create/edit** — Use shadcn-svelte `Dialog` for create and edit. "New Service" button opens create dialog. Edit button on each row opens edit dialog pre-filled with service data. On successful create/edit, close dialog and refresh the services list (invalidate load function or re-fetch).

5. **Wire deactivate/reactivate** — Deactivate: `DELETE /api/services/[id]`. Reactivate: `PUT /api/services/[id]` with `{ active: true }` (if the update schema supports it — check). If not, may need a dedicated reactivation endpoint or include `active` in the update schema. Toast on success/error. Optionally add a confirmation dialog before deactivation.

6. **Add i18n keys** — All services page strings to `de.json` and `en.json`: page title, table headers, form labels, button labels, success/error messages, empty state text.

## Must-Haves

- [ ] Services list shows all services including inactive (with visual distinction)
- [ ] Create new service via dialog form with validation
- [ ] Edit existing service via dialog form with pre-filled data
- [ ] Deactivate service with toast feedback
- [ ] Reactivate inactive service with toast feedback
- [ ] Price displayed in EUR (converted from cents)
- [ ] Duration displayed with "Min." suffix
- [ ] Form validation errors shown inline (formsnap field errors)
- [ ] Toast notifications on all CRUD operations
- [ ] i18n keys in both `de.json` and `en.json`

## Verification

- Dev server: navigate to `/admin/services`, see seed data services (Herrenschnitt, Damenschnitt, Färben)
- Create a new service "Bartpflege" (30 min, 1500 cents) — appears in list
- Edit "Bartpflege" to change price — updated in list
- Deactivate "Bartpflege" — shows "Inaktiv" badge
- Reactivate it — badge removed
- Submit form with empty name — inline validation error, no API call
- `pnpm --filter web build` passes

## Observability Impact

- Signals added/changed: Toast messages for create/edit/delete success and API error feedback. Network requests visible in devtools.
- How a future agent inspects this: Check `/admin/services` page content, inspect network calls to `/api/services`, verify form renders with correct fields.
- Failure state exposed: API errors surfaced in toasts with the error message from the `{ error: string }` envelope. Form validation errors visible inline.

## Inputs

- `apps/web/src/routes/admin/+layout.ts` — provides `tenantId` via parent layout data
- `apps/web/src/lib/admin/api.ts` — admin fetch wrapper
- `apps/web/src/lib/validation/schemas.ts` — `createServiceSchema`, `updateServiceSchema`
- `apps/web/src/routes/api/services/` — GET, POST endpoints
- `apps/web/src/routes/api/services/[id]/` — GET, PUT, DELETE endpoints

## Expected Output

- `apps/web/src/routes/admin/services/+page.ts` — load function fetching services
- `apps/web/src/routes/admin/services/+page.svelte` — services list page with CRUD UI
- `apps/web/src/lib/components/admin/ServiceForm.svelte` — extracted form component
- `apps/web/messages/de.json` — updated with services page i18n keys
- `apps/web/messages/en.json` — updated with services page i18n keys
