# S03: No-Show Reputation & Deposit Escalation — Research

**Date:** 2026-03-14

## Summary

S03 is the lowest-risk slice in M003 — it's primarily a schema extension (3 new columns on `customers`, 1 new column on `tenants`), a reputation service layer (~4 pure functions), an API endpoint for marking no-shows + a customers API for the admin, an admin UI page for customer reputation data, and an integration point where the AI booking flow checks reputation before confirming. No new external dependencies are needed.

The existing codebase provides strong foundations. The `no_show` status already exists in the `appointmentStatusEnum` — no enum migration required. The `deposits` table and `createDepositIntent` function from S02 are ready to be triggered for reputation-escalated customers. The `handleCreateAppointment` AI tool handler already checks `tenantRow.depositRequired` and creates a PaymentIntent — S03 only needs to make that condition also true when the customer's reputation requires it. The admin dashboard follows a well-established pattern (sidebar nav, page with `adminFetchJSON`, SPA forms with superforms) that the new customers page can copy exactly.

The primary recommendation is to structure S03 into 5 focused tasks: (1) schema extension + migration + contract tests, (2) reputation service layer with `recordNoShow`, `getReputationStatus`, `isDepositRequired`, `resetReputation`, (3) API endpoints for marking no-show + listing customers with reputation data, (4) admin customer detail page with no-show history, (5) AI booking flow integration + i18n. The work is self-contained with no external service calls and no native mobile changes.

## Recommendation

**Approach: Schema-first, service layer, API + admin UI, AI integration**

1. **Schema + migration (T01):** Add `noShowCount` (integer, default 0), `lastNoShowAt` (timestamp, nullable), `depositRequiredOverride` (boolean, default false) to `customers` table. Add `noShowThreshold` (integer, default 3) to `tenants` table for configurable thresholds (D086). Write migration SQL by hand (D101 — drizzle-kit is broken). Write contract tests for column defaults and updates.

2. **Reputation service layer (T02):** Create `apps/web/src/lib/server/customers/reputation.ts` with pure functions: `recordNoShow(db, tenantId, customerId)` — increments counter, sets timestamp, auto-flags `depositRequiredOverride` when threshold reached; `getReputationStatus(db, tenantId, customerId)` — returns no-show count, threshold status, override flag; `isDepositRequired(db, tenantId, customerId)` — combines tenant `depositRequired` setting with customer `depositRequiredOverride`; `resetReputation(db, tenantId, customerId)` — admin manual reset. Add `PATCH /api/appointments/[id]/status` endpoint for admin to mark no-shows. Write contract tests.

3. **Admin API + customers endpoint (T03):** Create `GET /api/customers` (list with reputation data) and `GET /api/customers/[id]` (detail with no-show history from appointments). Create `PATCH /api/appointments/[id]/status` for status transitions including `no_show`.

4. **Admin customers page (T04):** New `/admin/customers` page with customer list table (name, phone, no-show count, reputation status badge, deposit override indicator). Customer detail view showing no-show history (appointments with `no_show` status). Admin can reset reputation and toggle deposit override. Add nav item.

5. **AI integration + i18n (T05):** Modify `handleCreateAppointment` to call `isDepositRequired` (combining tenant default + reputation override) instead of only checking `tenantRow.depositRequired`. Add system prompt section about no-show deposit escalation. Add notification template for `no_show_escalation` (customer warned they're now deposit-required). Add i18n keys for all new UI. Update admin appointments page to add a "Mark No-Show" action button.

## Don't Hand-Roll

| Problem | Existing Solution | Why Use It |
|---------|------------------|------------|
| Appointment status update | Extend existing `appointments` service layer with `updateAppointmentStatus()` | Follows D020 pattern. No new paradigm needed. |
| Deposit requirement check | Extend existing `handleCreateAppointment` deposit logic | S02 already wires deposit flow into AI tool handler. S03 only adds a second condition. |
| Admin data tables | shadcn `Table.*` components with `{#each}` (D039) | Same pattern as services/staff pages. No need for @tanstack/table-core at this scale. |
| Admin form | superforms SPA mode + zod4Client (existing DepositSettingsForm pattern) | Proven pattern for admin forms. |
| Notifications | S01 notification service (`notifyBookingConfirmation` pattern) | Fire-and-forget, already integrated. |

## Existing Code and Patterns

- `packages/db/src/schema/customers.ts` — Currently has `id, tenantId, phone, name, deviceToken, pushToken, preferredStaffId, preferredServiceId, locale, stripeCustomerId, createdAt, updatedAt`. **Extend** with `noShowCount` (integer default 0), `lastNoShowAt` (timestamp nullable), `depositRequiredOverride` (boolean default false).
- `packages/db/src/schema/tenants.ts` — Has `depositAmountCents`, `cancellationCutoffHours`, `depositRequired`. **Extend** with `noShowThreshold` (integer default 3) for configurable 3-strike escalation (D086).
- `packages/db/src/schema/appointments.ts` — `appointmentStatusEnum` already includes `no_show`. **No enum change needed.**
- `apps/web/src/lib/server/payments/index.ts` — `canCancelFree()` is a pure function. `createDepositIntent()` handles lazy Stripe Customer creation. **Reuse** `createDepositIntent` directly when reputation requires deposit.
- `apps/web/src/lib/server/ai/tools.ts` — `handleCreateAppointment` checks `tenantRow?.depositRequired && tenantRow.depositAmountCents >= 50` before creating a PaymentIntent. **Modify** to also check `isDepositRequired(db, tenantId, customerId)` which combines both tenant default and reputation override.
- `apps/web/src/lib/server/customers/index.ts` — Customer CRUD functions (`createOrUpdateByPhone`, `getByDeviceToken`, `getByPhone`, `updateDeviceToken`, `getCustomerPreferences`). **Extend** with reputation functions in a new `reputation.ts` module.
- `apps/web/src/lib/server/appointments/index.ts` — Has `createAppointment`, `rescheduleAppointment`, `cancelAppointment`, `getAppointments`. **Missing** `updateAppointmentStatus()` — the only status update is `cancelAppointment` which hardcodes `'cancelled'`. Need a generic status update function for admin to mark `no_show`.
- `apps/web/src/routes/api/appointments/[id]/+server.ts` — Currently only supports `DELETE` (cancel). **Extend** with `PATCH` for status transitions, or create a new `[id]/status/+server.ts` endpoint.
- `apps/web/src/routes/admin/appointments/+page.svelte` — Already displays `no_show` status with badge styling. **Extend** to add a "Mark No-Show" action button for completed/scheduled appointments.
- `apps/web/src/lib/server/notifications/index.ts` — Fire-and-forget notification functions. **Add** `notifyNoShowEscalation()` to warn customer when they hit the threshold.
- `apps/web/src/lib/server/notifications/templates.ts` — Template map for `de` and `en`. **Add** `no_show_warning` template type.
- `packages/db/drizzle/meta/_journal.json` — Two entries (0000, 0001). **Add** 0002 entry for reputation columns.
- `packages/db/drizzle/0001_deposit_tables.sql` — Hand-written migration (D101 pattern). **Follow same pattern** for 0002 migration.
- `apps/web/src/lib/validation/schemas.ts` — Centralized zod4 schemas. **Add** `updateAppointmentStatusSchema` and `noShowSettingsSchema`.
- `apps/web/src/routes/admin/+layout.svelte` — Admin sidebar with 6 nav items. **Add** Customers nav item with `UsersRound` icon (distinct from staff's `Users`).
- `apps/web/src/lib/admin/api.ts` — `adminFetch` and `adminFetchJSON` wrappers. **Reuse** for all new customer API calls.
- `packages/db/src/__tests__/setup.ts` — TRUNCATE list. **No change needed** — `customers` and `appointments` are already in the list.

## Constraints

- **Hand-written migration SQL (D101):** drizzle-kit 0.31.x cannot generate migrations due to CJS/ESM module resolution issues. Migration SQL must be hand-authored following `0001_deposit_tables.sql` pattern with `ALTER TABLE` statements.
- **No new external dependencies:** S03 is pure business logic — no new npm packages, no external APIs, no native changes.
- **Appointment status enum is PostgreSQL-level:** The `appointmentStatusEnum` already includes `no_show`. No enum alteration needed — this is already defined in the schema and the `0000` migration.
- **5 web locales (de, en) + 5 mobile locales (de, en, es, fr, it):** All new i18n keys must be added to all locale files. Web admin only supports de and en.
- **tenantDb update/delete helper (D023):** Available for tenant-scoped updates. The `tenantDb(db, tenantId).update(customers, customerId, { noShowCount: ... })` pattern works.
- **AI tool handler deposit check is already in place:** `handleCreateAppointment` already has the `if (tenantRow?.depositRequired && tenantRow.depositAmountCents >= 50)` block. S03 modifies the condition, not the flow.
- **Admin has no auth (D010):** All admin endpoints work without authentication. Customer management is accessible to anyone with the tenant ID.
- **German is the base locale:** All German translations must be added first, then other languages (AGENTS.md).

## Common Pitfalls

- **Status transition validation:** Not all status transitions are valid. `no_show` should only be settable from `scheduled`, `confirmed`, or `in_progress` — not from `cancelled` or `completed`. Must validate the current status before allowing transition to `no_show`.
- **Race condition on noShowCount increment:** If two admins mark two appointments as no-show simultaneously for the same customer, the counter could be stale. Use `SET no_show_count = no_show_count + 1` (SQL-level increment) instead of read-then-write to avoid this.
- **depositRequiredOverride must persist across noShowCount reset:** The admin can reset `noShowCount` to 0 without clearing `depositRequiredOverride`. These should be independently controllable — the admin might want to forgive the count but still require deposits.
- **`isDepositRequired` must handle missing customer:** Anonymous bookings (no `customerId`) should fall through to the tenant default. Only authenticated customers can have reputation data.
- **Migration must handle existing data:** `noShowCount` defaults to 0, `lastNoShowAt` defaults to null, `depositRequiredOverride` defaults to false — safe for existing rows. `noShowThreshold` on tenants defaults to 3 — safe for existing tenant rows.
- **Notification for no-show escalation should be fire-and-forget:** Same pattern as S01/S02 — never block the status update if the notification fails.
- **Admin marking no-show vs. automated detection:** S03 is admin-initiated only (stylist marks appointment as no-show). Automated no-show detection (appointment time passed with no check-in) is out of scope.

## Open Risks

- **No customer-facing notification preference for no-show warnings:** When a customer hits the threshold, we send a push/SMS saying they now need deposits. There's no opt-out for this notification type (CR001 from M003 research). Acceptable for v1.
- **Admin reset has no audit trail:** When admin resets a customer's reputation, there's no record of who did it or when (beyond the `updatedAt` timestamp). Acceptable given D010 (no admin auth yet).
- **Customer might not see the deposit requirement until booking time:** The escalation takes effect on the next booking, but there's no proactive "you've been flagged" notification outside of the no-show moment itself. Customer might be surprised at booking time.
- **drizzle-kit snapshot sync:** The hand-written snapshot for 0002 must be derived from the 0001 snapshot with the new columns added. If the snapshot doesn't match the actual DB state, future drizzle-kit operations may fail. Same risk as D101.

## Skills Discovered

| Technology | Skill | Status |
|------------|-------|--------|
| No-show tracking / reputation | none found | N/A — pure business logic, no external service |
| Drizzle ORM | none relevant | N/A — patterns fully established in M001/M002 |
| Svelte 5 admin UI | `frontend-design` | installed — available for polish if needed |

No external skills are relevant to S03. The slice is self-contained business logic built on established patterns.

## Sources

- D008 — No-show policy: 3-strike escalation (reminders → required deposit → temporary block)
- D086 — No-show 3-strike escalation with configurable thresholds, admin reset
- D098 — Deposit settings are tenant-level, not per-service
- D101 — Hand-written drizzle migration SQL (drizzle-kit broken with NodeNext)
- D096 — Deposit payment triggered via AI tool result
- S01 Forward Intelligence — notification service at `apps/web/src/lib/server/notifications/index.ts`
- S02 Forward Intelligence — `canCancelFree` is pure, `createDepositIntent` handles Stripe Customer lazily, `handleCreateAppointment` already checks `depositRequired`
- Existing admin patterns: DepositSettingsForm, appointments page, adminFetchJSON wrapper
