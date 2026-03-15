# S03: No-Show Reputation & Deposit Escalation

**Goal:** When a stylist marks an appointment as no-show, the customer's reputation degrades. After 3 no-shows the customer is auto-required to pay a deposit on their next booking. Admin can view and manage per-customer reputation data.

**Demo:** Admin marks an appointment as no-show 3 times for the same customer → customer's `depositRequiredOverride` flips to `true` → AI booking flow creates a deposit PaymentIntent for that customer even when the tenant doesn't globally require deposits → admin can view the customer's no-show history and reset their reputation.

## Must-Haves

- `noShowCount` (integer, default 0), `lastNoShowAt` (timestamp, nullable), `depositRequiredOverride` (boolean, default false) columns on `customers` table
- `noShowThreshold` (integer, default 3) column on `tenants` table
- Hand-written migration `0002_reputation_columns.sql` following D101 pattern
- Reputation service at `apps/web/src/lib/server/customers/reputation.ts` with `recordNoShow`, `getReputationStatus`, `isDepositRequired`, `resetReputation`
- `recordNoShow` uses SQL-level `SET no_show_count = no_show_count + 1` to avoid race conditions
- `isDepositRequired` combines tenant `depositRequired` + customer `depositRequiredOverride`, handles missing customer (fallback to tenant default)
- Status transition validation: `no_show` only from `scheduled`, `confirmed`, `in_progress`
- `PATCH /api/appointments/[id]/status` endpoint for admin to mark no-show
- `GET /api/customers` endpoint listing customers with reputation data
- `PATCH /api/customers/[id]/reputation` endpoint for admin reset
- AI `handleCreateAppointment` checks `isDepositRequired(db, tenantId, customerId)` instead of only tenant `depositRequired`
- "Mark No-Show" button on admin appointments page for actionable appointments
- Admin `/admin/customers` page with customer list, no-show count, reputation badges, reset control
- `no_show_warning` notification template (de + en) — sent when customer hits threshold
- Contract tests for reputation service functions (recordNoShow increments, threshold triggers override, resetReputation, isDepositRequired logic)
- All i18n keys added to web (de, en) and mobile (de, en, es, fr, it) locales

## Proof Level

- This slice proves: contract (service layer logic) + integration (API endpoints + AI tool handler modification)
- Real runtime required: no (contract tests against live PostgreSQL, admin UI inspection)
- Human/UAT required: no (admin-only features, no native mobile changes)

## Verification

- `pnpm test --filter @repo/db` — all existing tests pass + new reputation tests pass (target: 203+ existing + ~10 new)
- `packages/db/src/__tests__/reputation.test.ts` — contract tests for recordNoShow, getReputationStatus, isDepositRequired, resetReputation, status transition validation
- `pnpm turbo build` — all 3 packages build successfully
- Web i18n: both locale files have identical key sets, count = 176 + new keys
- Mobile i18n: all 5 locale files have identical key sets, count = 73 + new keys
- `grep -rl '<<<<<<'` returns empty (no merge conflicts)

## Observability / Diagnostics

- Runtime signals: `[reputation]` prefixed logs for no-show recording, threshold reached, deposit override set, reputation reset. `[notifications]` log for no-show warning dispatch.
- Inspection surfaces: `SELECT no_show_count, last_no_show_at, deposit_required_override FROM customers WHERE id = '<id>'` for per-customer reputation. `GET /api/customers` for admin listing.
- Failure visibility: Status transition validation returns 400 with descriptive error. `recordNoShow` logs threshold events.
- Redaction constraints: none (no PII beyond existing customer data)

## Integration Closure

- Upstream surfaces consumed: S01 notification service (`notifyBookingConfirmation` pattern for `notifyNoShowWarning`), S02 deposit flow (`createDepositIntent` already wired into `handleCreateAppointment`, `isDepositRequired` extends the condition)
- New wiring introduced: `isDepositRequired()` replaces the simple `tenantRow.depositRequired` check in `handleCreateAppointment`. `PATCH /api/appointments/[id]/status` is a new endpoint. Admin customers page is new nav entry.
- What remains before the milestone is truly usable end-to-end: S04 (App Store submission, Android project, Fastlane, polish)

## Tasks

- [x] **T01: Schema extension, migration, reputation service, and contract tests** `est:45m`
  - Why: Foundation for all S03 features — schema columns, migration SQL, and the core reputation logic that everything else consumes.
  - Files: `packages/db/src/schema/customers.ts`, `packages/db/src/schema/tenants.ts`, `packages/db/drizzle/0002_reputation_columns.sql`, `packages/db/drizzle/meta/_journal.json`, `apps/web/src/lib/server/customers/reputation.ts`, `apps/web/src/lib/validation/schemas.ts`, `packages/db/src/__tests__/reputation.test.ts`
  - Do: Add 3 columns to customers schema (noShowCount int default 0, lastNoShowAt timestamp nullable, depositRequiredOverride boolean default false). Add noShowThreshold int default 3 to tenants schema. Write migration SQL. Create reputation.ts with 4 functions using SQL-level increment for noShowCount. Add validation schemas. Write contract tests covering increment, threshold auto-trigger, reset, isDepositRequired combining tenant + customer flags.
  - Verify: `pnpm test --filter @repo/db` — all existing 203 tests + new reputation tests pass
  - Done when: reputation service functions are tested and migration SQL is ready

- [x] **T02: API endpoints, AI booking integration, admin no-show button, and notifications** `est:45m`
  - Why: Wires the reputation service into the runtime — API endpoints for admin operations, AI booking flow checks reputation, and the admin appointments page gets a "Mark No-Show" action.
  - Files: `apps/web/src/routes/api/appointments/[id]/status/+server.ts`, `apps/web/src/routes/api/customers/+server.ts`, `apps/web/src/routes/api/customers/[id]/reputation/+server.ts`, `apps/web/src/lib/server/ai/tools.ts`, `apps/web/src/lib/server/ai/system-prompt.ts`, `apps/web/src/lib/server/notifications/templates.ts`, `apps/web/src/lib/server/notifications/index.ts`, `apps/web/src/routes/admin/appointments/+page.svelte`
  - Do: Create PATCH status endpoint with status transition validation (no_show only from scheduled/confirmed/in_progress), call recordNoShow, fire no-show warning notification when threshold reached. Create GET customers endpoint with reputation data. Create PATCH reputation endpoint for reset. Modify handleCreateAppointment to call isDepositRequired instead of only checking tenantRow.depositRequired. Add no_show_warning template to templates.ts. Add notifyNoShowWarning to notification index. Add "Mark No-Show" button to appointments page for actionable appointments. Update system prompt with no-show deposit escalation section.
  - Verify: `pnpm turbo build` passes. API endpoints return correct responses. handleCreateAppointment deposit condition uses isDepositRequired.
  - Done when: Admin can mark no-show via UI, AI booking flow checks customer reputation, notification fires at threshold

- [x] **T03: Admin customers page and i18n for all locales** `est:40m`
  - Why: Closes the admin visibility requirement (R016) and ensures all user-facing strings are translated.
  - Files: `apps/web/src/routes/admin/customers/+page.svelte`, `apps/web/src/routes/admin/customers/+page.ts`, `apps/web/src/routes/admin/+layout.svelte`, `apps/web/messages/de.json`, `apps/web/messages/en.json`, `apps/mobile/messages/de.json`, `apps/mobile/messages/en.json`, `apps/mobile/messages/es.json`, `apps/mobile/messages/fr.json`, `apps/mobile/messages/it.json`
  - Do: Create customers page with table listing (name, phone, no-show count, reputation badge, deposit override). Add detail expansion with no-show appointment history. Add reset reputation button with confirmation dialog. Add Customers nav item with UsersRound icon to admin layout. Add all i18n keys to web (de, en) and mobile (de, en, es, fr, it) locales.
  - Verify: `pnpm turbo build` passes. Web locale files have identical key sets. Mobile locale files have identical key sets across all 5 locales.
  - Done when: Admin customers page renders with reputation data, all i18n keys present in all locale files

## Files Likely Touched

- `packages/db/src/schema/customers.ts`
- `packages/db/src/schema/tenants.ts`
- `packages/db/drizzle/0002_reputation_columns.sql`
- `packages/db/drizzle/meta/_journal.json`
- `packages/db/src/__tests__/reputation.test.ts`
- `apps/web/src/lib/server/customers/reputation.ts`
- `apps/web/src/lib/validation/schemas.ts`
- `apps/web/src/routes/api/appointments/[id]/status/+server.ts`
- `apps/web/src/routes/api/customers/+server.ts`
- `apps/web/src/routes/api/customers/[id]/reputation/+server.ts`
- `apps/web/src/lib/server/ai/tools.ts`
- `apps/web/src/lib/server/ai/system-prompt.ts`
- `apps/web/src/lib/server/notifications/templates.ts`
- `apps/web/src/lib/server/notifications/index.ts`
- `apps/web/src/routes/admin/appointments/+page.svelte`
- `apps/web/src/routes/admin/customers/+page.svelte`
- `apps/web/src/routes/admin/customers/+page.ts`
- `apps/web/src/routes/admin/+layout.svelte`
- `apps/web/messages/de.json`
- `apps/web/messages/en.json`
- `apps/mobile/messages/de.json`
- `apps/mobile/messages/en.json`
- `apps/mobile/messages/es.json`
- `apps/mobile/messages/fr.json`
- `apps/mobile/messages/it.json`
