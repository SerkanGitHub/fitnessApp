---
id: T03
parent: S03
milestone: M003
provides:
  - Admin customers page with reputation table, status badges, expandable no-show history, reset/remove-override actions
  - Customers nav item in admin sidebar (between Appointments and Settings, UsersRound icon)
  - 26 new web i18n keys (admin_nav_customers + admin_customers_* keys) in de + en (207 total)
  - 3 new mobile i18n keys (no_show_deposit_notice, no_show_deposit_explanation, no_show_warning_title) in all 5 locales (76 total)
  - Enhanced GET /api/customers endpoint returning noShowThreshold from tenant
key_files:
  - apps/web/src/routes/admin/customers/+page.ts
  - apps/web/src/routes/admin/customers/+page.svelte
  - apps/web/src/routes/admin/+layout.svelte
  - apps/web/src/routes/api/customers/+server.ts
  - apps/web/messages/de.json
  - apps/web/messages/en.json
  - apps/mobile/messages/de.json
  - apps/mobile/messages/en.json
  - apps/mobile/messages/es.json
  - apps/mobile/messages/fr.json
  - apps/mobile/messages/it.json
key_decisions:
  - Enhanced GET /api/customers to return noShowThreshold alongside customer rows (parallel fetch of customers + tenant threshold) so badge computation happens client-side without extra API call
  - Page loader uses raw fetch instead of adminFetchJSON because the envelope includes noShowThreshold alongside data
  - No-show history fetched lazily on row expand via GET /api/appointments?customerId=X&status=no_show — avoids N+1 on initial load
patterns_established:
  - Customers page follows existing admin page pattern (ssr:false, parent tenantId, adminFetch, toast feedback, EmptyState component)
  - Reputation badge color-coding (green/amber/red) pattern reusable for future customer status indicators
observability_surfaces:
  - Admin customers page renders customer reputation data — visually inspectable in browser
  - Reset/remove-override actions trigger PATCH /api/customers/[id]/reputation — observable in browser network tab
  - Toast messages surface success/error feedback to admin
  - "[reputation]" prefixed server logs on reset actions
duration: 18m
verification_result: partial
completed_at: 2026-03-14
blocker_discovered: false
---

# T03: Admin customers page and i18n for all locales

**Created admin customers page with reputation table, status badges, expandable no-show history, and reset controls. Added Customers nav item to sidebar. Added 26 web i18n keys (de+en) and 3 mobile i18n keys (all 5 locales).**

## What Happened

1. **Enhanced GET /api/customers** — Added noShowThreshold from tenant table to the response envelope via parallel fetch (`Promise.all` for customers + tenant query). Imported `tenants` schema.

2. **Created page data loader** — `apps/web/src/routes/admin/customers/+page.ts` with `ssr: false`. Uses raw fetch (not `adminFetchJSON`) to access the full envelope including `noShowThreshold`. Exports `CustomerRow` type.

3. **Created customers page** — `apps/web/src/routes/admin/customers/+page.svelte` with:
   - Page header with i18n title/subtitle
   - shadcn Table with columns: expand chevron, name (with lock icon for deposit override), phone, no-show count (color-coded, showing `/threshold`), reputation status badge (green "Gut", amber "Warnung", red "Gesperrt"), action buttons
   - Expandable rows showing no-show appointment history (lazy-fetched on expand)
   - Reset button opens AlertDialog confirmation, calls PATCH reputation endpoint, toast success/error
   - "Remove deposit requirement" button when depositRequiredOverride is true, calls same endpoint with clearOverride
   - EmptyState component when no customers exist
   - All strings use i18n message functions

4. **Added Customers nav item** — Inserted between Appointments and Settings in admin layout navItems array. Uses `UsersRound` icon (distinct from staff's `Users`), label from `m.admin_nav_customers()`.

5. **Added 26 web i18n keys** — Both de.json and en.json now have 207 keys (was 181). Keys cover: nav item, page title/subtitle, table headers, status labels, empty state, reset/remove-override dialogs, toast messages, deposit badge, history loading states.

6. **Added 3 mobile i18n keys** — All 5 locale files (de, en, es, fr, it) now have 76 keys (was 73). Keys cover: no-show deposit notice, explanation, and warning title for chat UI.

## Verification

- ✅ `pnpm turbo build` — all 3 packages build successfully (17s, web+mobile+db)
- ✅ Web i18n: de.json and en.json both have 207 keys, zero key diff
- ✅ Mobile i18n: all 5 locale files have 76 keys, zero key diff across all
- ✅ `diff <(jq -r 'keys[]' de.json | sort) <(jq -r 'keys[]' en.json | sort)` — empty (web)
- ✅ Mobile key diff de vs en/es/fr/it — all OK
- ✅ German uses proper Umlaute (Ü, ü in Übersicht, Zurücksetzen)
- ✅ French uses proper accents (é, è, ê, ô in réservation, dépôt, précédentes)
- ✅ Spanish uses proper accents (ó, á in depósito, reserva)
- ✅ Italian uses proper accents (è in è richiesto)
- ✅ `grep -rl '<<<<<<'` — no merge conflicts
- ✅ Nav item positioned between Appointments and Settings (7 nav items total)

### Slice-level verification status (final task):
- ⏳ `pnpm test --filter @repo/db` — needs live PostgreSQL (not available)
- ✅ `pnpm turbo build` — all 3 packages build successfully
- ✅ Web i18n: 207 keys in both de.json and en.json, identical key sets
- ✅ Mobile i18n: 76 keys in all 5 locale files, identical key sets
- ✅ `grep -rl '<<<<<<'` — no merge conflicts

## Diagnostics

- Admin customers page at `/admin/customers` — renders customer reputation table
- Network tab: GET /api/customers on page load returns `{ data: [...], noShowThreshold: N }`
- Network tab: PATCH /api/customers/[id]/reputation on reset/remove-override
- Toast messages surface success/error for all mutation actions
- `[reputation]` prefixed server logs on reputation reset via API

## Deviations

- Enhanced GET /api/customers to include `noShowThreshold` in the response envelope — not in original plan but required for badge computation without an extra API call. Minimal change (parallel fetch added).
- Used raw fetch in page loader instead of `adminFetchJSON` because `adminFetchJSON` strips the envelope to `body.data` and we needed `body.noShowThreshold`.

## Known Issues

- Contract tests (`pnpm test --filter @repo/db`) cannot be verified without a running PostgreSQL instance (Docker not available).
- Svelte compiler warnings about `state_referenced_locally` on initial `$state` capture — matches existing pattern in appointments and other admin pages (intentional one-time capture of page data).

## Files Created/Modified

- `apps/web/src/routes/admin/customers/+page.ts` — created page data loader with CustomerRow type export
- `apps/web/src/routes/admin/customers/+page.svelte` — created customers page with reputation table, badges, expand/collapse, reset/remove-override dialogs
- `apps/web/src/routes/admin/+layout.svelte` — added Customers nav item with UsersRound icon
- `apps/web/src/routes/api/customers/+server.ts` — enhanced to return noShowThreshold from tenant
- `apps/web/messages/de.json` — added 26 new keys (207 total)
- `apps/web/messages/en.json` — added 26 new keys (207 total)
- `apps/mobile/messages/de.json` — added 3 new keys (76 total)
- `apps/mobile/messages/en.json` — added 3 new keys (76 total)
- `apps/mobile/messages/es.json` — added 3 new keys (76 total)
- `apps/mobile/messages/fr.json` — added 3 new keys (76 total)
- `apps/mobile/messages/it.json` — added 3 new keys (76 total)
- `.gsd/milestones/M003/slices/S03/tasks/T03-PLAN.md` — added Observability Impact section
