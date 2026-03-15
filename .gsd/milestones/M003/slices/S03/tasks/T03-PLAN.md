---
estimated_steps: 5
estimated_files: 10
---

# T03: Admin customers page and i18n for all locales

**Slice:** S03 — No-Show Reputation & Deposit Escalation
**Milestone:** M003

## Description

Create the admin customers page that shows per-customer reputation data (no-show count, threshold status, deposit override), with ability to view no-show appointment history and reset reputation. Add the Customers nav item to the admin sidebar. Then add all S03 i18n keys to web (de, en) and mobile (de, en, es, fr, it) locales.

## Steps

1. **Create customer page data loader** — `apps/web/src/routes/admin/customers/+page.ts` with `ssr: false`, calls `GET /api/customers` via `adminFetchJSON`. Export types for customer row.

2. **Create customers page** — `apps/web/src/routes/admin/customers/+page.svelte` with:
   - Page header with title/subtitle
   - Table listing customers: name, phone, no-show count column, reputation status badge (green "Gut"/"Good" for count < threshold, amber "Warnung"/"Warning" for count > 0, red "Sperre"/"Blocked" when depositRequiredOverride is true)
   - Deposit override indicator (lock icon or badge when override is active)
   - Expandable row or click-to-expand showing no-show appointment history (appointments with `no_show` status for that customer — fetched from `GET /api/appointments?customerId=X&status=no_show`)
   - "Reset" button per customer that opens a confirmation AlertDialog, calls `PATCH /api/customers/[id]/reputation` with `{ action: 'reset' }`, shows toast on success/error
   - "Remove deposit requirement" button when `depositRequiredOverride` is true, calls same endpoint with `{ action: 'reset', clearOverride: true }`
   - Empty state when no customers exist
   - Follow existing admin page patterns (shadcn Table components, adminFetchJSON, toast feedback)

3. **Add Customers nav item to admin layout** — Add entry to `navItems` in `apps/web/src/routes/admin/+layout.svelte` with `href: '/admin/customers'`, label from `m.admin_nav_customers()`, icon `UsersRound` (distinct from staff's `Users`). Place between "Appointments" and "Settings".

4. **Add web i18n keys (de + en)** — Add all S03 keys to `apps/web/messages/de.json` and `apps/web/messages/en.json`:
   - Admin nav: `admin_nav_customers`
   - Customers page: title, subtitle, table headers (name, phone, no-show count, status, actions), empty state, status labels (good, warning, blocked), deposit override badge, reset button, reset confirmation dialog, remove override button, toast messages
   - Appointments page: mark no-show button label, no-show confirmation dialog (title, description, confirm button), toast messages
   - Notification template keys alignment (no_show_warning)

5. **Add mobile i18n keys (de, en, es, fr, it)** — Add S03 keys to all 5 mobile locale files. Mobile keys cover: no-show deposit escalation message shown in chat when AI reports deposit requirement due to reputation.

## Must-Haves

- [ ] Customers page renders with data from GET /api/customers
- [ ] Reputation status badges use correct color coding
- [ ] Reset reputation button works with confirmation dialog
- [ ] Nav item appears in admin sidebar between Appointments and Settings
- [ ] All web locale files have identical key sets
- [ ] All mobile locale files have identical key sets across all 5 locales
- [ ] German uses proper Umlaute, other languages use correct diacritics

## Verification

- `pnpm turbo build` — all packages build
- Web i18n: `for file in apps/web/messages/*.json; do echo -n "$file: " && jq 'keys | length' "$file"; done` — all files have same count
- Mobile i18n: `for file in apps/mobile/messages/*.json; do echo -n "$file: " && jq 'keys | length' "$file"; done` — all 5 files have same count
- Key diff: `diff <(jq -r 'keys[]' apps/web/messages/de.json | sort) <(jq -r 'keys[]' apps/web/messages/en.json | sort)` — no differences

## Observability Impact

- **Admin nav**: Customers nav item visible in sidebar — verifiable by inspecting `navItems` array and `UsersRound` icon rendering.
- **Customers page data**: Page loader calls `GET /api/customers` — fetch visible in browser network tab; errors surface as thrown exceptions in `adminFetchJSON`.
- **Reputation badges**: Badge color-coding (green/amber/red) reflects customer reputation state — visually inspectable, driven by `noShowCount`, `noShowThreshold`, and `depositRequiredOverride` data fields.
- **Reset action**: Reset button triggers `PATCH /api/customers/[id]/reputation` — observable in network tab; toast success/error surfaces to admin; `[reputation]` server logs confirm reset.
- **i18n coverage**: All S03 keys present in all locale files — verified by key-count parity checks across locale JSON files.

## Inputs

- `apps/web/src/routes/api/customers/+server.ts` — from T02 (customer list API)
- `apps/web/src/routes/api/customers/[id]/reputation/+server.ts` — from T02 (reset API)
- `apps/web/src/routes/admin/+layout.svelte` — current admin layout with 6 nav items
- `apps/web/src/routes/admin/appointments/+page.svelte` — from T02 (with Mark No-Show button — i18n keys needed)
- `apps/web/messages/de.json` — currently 176 keys
- `apps/mobile/messages/de.json` — currently 73 keys

## Expected Output

- `apps/web/src/routes/admin/customers/+page.ts` — page data loader
- `apps/web/src/routes/admin/customers/+page.svelte` — customers page with reputation table
- `apps/web/src/routes/admin/+layout.svelte` — added Customers nav item
- `apps/web/messages/de.json` — 176 + ~20 new keys
- `apps/web/messages/en.json` — same key count as de.json
- `apps/mobile/messages/de.json` — 73 + ~3 new keys
- `apps/mobile/messages/en.json` — same key count as de.json
- `apps/mobile/messages/es.json` — same key count as de.json
- `apps/mobile/messages/fr.json` — same key count as de.json
- `apps/mobile/messages/it.json` — same key count as de.json
