---
estimated_steps: 4
estimated_files: 6
---

# T04: Admin deposit settings page with superForm

**Slice:** S02 — Stripe Deposits & Cancellation Policy
**Milestone:** M003

## Description

Create the admin settings page where the studio owner configures deposit requirements, deposit amount, and cancellation cutoff hours. Follows the established ServiceForm pattern: superForm SPA mode, zod4Client adapter, adminFetchJSON for mutations, toast notifications. Includes a new API endpoint for reading/updating tenant settings.

## Steps

1. Create `apps/web/src/routes/api/tenants/settings/+server.ts` — GET returns current tenant deposit settings (`depositAmountCents`, `cancellationCutoffHours`, `depositRequired`). PUT validates body with `depositSettingsSchema`, updates tenant row, returns updated settings. Both use `requireTenantId()`.
2. Create `apps/web/src/lib/components/admin/DepositSettingsForm.svelte` — superForm SPA mode with `depositSettingsSchema` via `zod4Client`. Fields: deposit required toggle (Switch component), deposit amount in EUR (number input, converts cents ↔ EUR display like ServiceForm price), cancellation cutoff in hours (number input). Save button calls `adminFetchJSON('/api/tenants/settings', tenantId, { method: 'PUT', body })`. Toast on success/error. Use shadcn Form components, Input, Switch, Button.
3. Create `apps/web/src/routes/admin/settings/+page.ts` — `ssr: false`, loads current settings via `adminFetch('/api/tenants/settings', tenantId)`.
4. Create `apps/web/src/routes/admin/settings/+page.svelte` — renders DepositSettingsForm with loaded settings data. Add navigation link to admin `+layout.svelte` sidebar (Settings icon from `@lucide/svelte`).

## Must-Haves

- [ ] GET/PUT `/api/tenants/settings` endpoint reads and updates deposit configuration
- [ ] DepositSettingsForm with switch, amount input, cutoff input, save with toast
- [ ] Settings page loads data and renders form
- [ ] Admin sidebar nav link to settings page
- [ ] Amount validation: minimum 50 cents (Stripe EUR minimum)

## Verification

- Navigate to `/admin/salon-bella/settings` — form renders with current values
- Toggle deposit required, set amount to 10.00 EUR and cutoff to 48h, save → toast success
- Reload page → values persist
- Set amount to 0.20 EUR → validation error (below 50 cent minimum)

## Observability Impact

- **New HTTP endpoints:** GET/PUT `/api/tenants/settings` — inspect via `curl -H 'x-tenant-id: <id>' http://localhost:5174/api/tenants/settings` to read current deposit config.
- **Mutation logging:** PUT endpoint logs `[settings] Updated deposit settings for tenant <id>` on successful update.
- **Failure visibility:** PUT returns 400 with validation error detail (field path + message) when body fails `depositSettingsSchema` validation. Missing tenant returns 401.
- **Inspection surface:** Admin UI at `/admin/salon-bella/settings` renders current DB values. After save, reload verifies persistence.

## Inputs

- T02 output: `depositSettingsSchema` validation schema, tenant settings columns in DB
- Existing patterns: `ServiceForm.svelte` (superForm SPA mode), `adminFetchJSON`, admin layout with sidebar
- D010: no admin auth

## Expected Output

- `apps/web/src/routes/api/tenants/settings/+server.ts` — settings API endpoint
- `apps/web/src/lib/components/admin/DepositSettingsForm.svelte` — settings form component
- `apps/web/src/routes/admin/settings/+page.ts` — page load
- `apps/web/src/routes/admin/settings/+page.svelte` — settings page
- `apps/web/src/routes/admin/+layout.svelte` — nav link added
