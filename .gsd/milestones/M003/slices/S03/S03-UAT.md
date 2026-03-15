# S03: No-Show Reputation & Deposit Escalation — UAT

**Milestone:** M003
**Written:** 2026-03-14

## UAT Type

- UAT mode: mixed (artifact-driven + live-runtime)
- Why this mode is sufficient: Core logic is verified via contract tests against live PostgreSQL. Admin UI and API endpoints need manual inspection. No native mobile changes — all features are web admin-only or server-side.

## Preconditions

- PostgreSQL is running and migrations are applied (including `0002_reputation_columns.sql`)
- Seed data includes at least one tenant, one customer, and several appointments in `scheduled`/`confirmed` status
- Dev server is running (`pnpm dev` in apps/web)
- Admin dashboard is accessible at `/admin`

## Smoke Test

1. Navigate to `/admin/customers`
2. **Expected:** Page loads with customer table. If no customers exist, an empty state is shown. The "Kunden" (Customers) nav item is visible in the sidebar between "Termine" (Appointments) and "Einstellungen" (Settings).

## Test Cases

### 1. Mark appointment as no-show (first strike)

1. Navigate to `/admin/appointments`
2. Find an appointment with status `scheduled`, `confirmed`, or `in_progress`
3. Click the orange "Mark No-Show" button (UserX icon) on that appointment row
4. Confirm in the AlertDialog that appears
5. **Expected:** Toast shows success message. Appointment status changes to `no_show`. The appointment is no longer actionable (no reschedule/cancel/no-show buttons).

### 2. No-show counter increments correctly

1. After marking a no-show in Test 1, navigate to `/admin/customers`
2. Find the customer from the marked appointment
3. **Expected:** Their no-show count shows `1/3` (or `/N` where N is the tenant's threshold). Badge color is green ("Gut"). No deposit override icon.

### 3. Third no-show triggers deposit escalation

1. Create 2 more appointments for the same customer (via seed or AI chat)
2. Mark each as no-show via `/admin/appointments`
3. Navigate to `/admin/customers`
4. **Expected:** Customer no-show count shows `3/3`. Badge is red ("Gesperrt"/"Blocked"). A lock icon appears next to the customer name indicating deposit override is active.

### 4. No-show warning notification fires at threshold

1. Check server logs after the 3rd no-show from Test 3
2. **Expected:** Log line `[notifications] Created no-show warning for customer <id>` appears. A notification record is created in the database with type `no_show_warning`.

### 5. AI booking flow requires deposit for flagged customer

1. As the flagged customer from Test 3, open the mobile app chat
2. Request a new appointment (e.g., "Ich möchte einen Termin für Herrenschnitt")
3. **Expected:** The AI booking flow detects `isDepositRequired = true` and creates a PaymentIntent with `clientSecret` in the tool result. The mobile app shows the Stripe payment form even if the tenant does not globally require deposits.

### 6. Expand customer row to see no-show history

1. Navigate to `/admin/customers`
2. Click the expand chevron on the flagged customer row
3. **Expected:** Expanded section shows a list of the 3 no-show appointments with dates. Data is fetched lazily (network request to `/api/appointments?customerId=X&status=no_show`).

### 7. Reset customer reputation

1. On `/admin/customers`, click the "Reset" button for the flagged customer
2. Confirm in the AlertDialog
3. **Expected:** Toast shows success. No-show count resets to `0/3`. Badge returns to green ("Gut"). The lock icon (deposit override) remains — it is not cleared by reset (D103).

### 8. Remove deposit override separately

1. After resetting reputation in Test 7, click "Remove deposit requirement" button on the same customer
2. Confirm in the AlertDialog
3. **Expected:** Toast shows success. Lock icon disappears. Customer is fully cleared — no longer requires deposits unless they accumulate 3 more no-shows.

### 9. Invalid status transition rejected

1. Using curl or browser dev tools, send: `PATCH /api/appointments/<id>/status` with `{"status": "no_show"}` for an appointment already in `cancelled` or `completed` status
2. **Expected:** 400 response with descriptive error message about invalid status transition.

### 10. Mark No-Show button not shown for non-actionable appointments

1. Navigate to `/admin/appointments`
2. Find appointments with status `cancelled`, `completed`, or `no_show`
3. **Expected:** No orange "Mark No-Show" button appears for these appointments.

### 11. GET /api/customers returns correct envelope

1. Open browser dev tools, navigate to `/admin/customers`
2. Inspect the network request to `/api/customers`
3. **Expected:** Response body is `{ data: [...], noShowThreshold: 3 }` (or whatever the tenant's threshold is). Each customer object includes `noShowCount`, `lastNoShowAt`, and `depositRequiredOverride` fields.

## Edge Cases

### Anonymous booking deposit check

1. Trigger an AI booking without a customer identity (no device token)
2. **Expected:** `isDepositRequired` receives null customerId and falls back to tenant-level `depositRequired` setting only. No crash.

### Concurrent no-show marking

1. Open two browser tabs to `/admin/appointments`
2. Mark the same appointment as no-show in both tabs simultaneously
3. **Expected:** One succeeds, the other returns an error (appointment already in `no_show` status). The customer's `noShowCount` increments by exactly 1, not 2 (SQL-level atomic increment).

### Customer with no appointments

1. Navigate to `/admin/customers` with a customer who has no appointments
2. Expand their row
3. **Expected:** Empty history section, no errors.

### Threshold change after no-shows

1. Change tenant `noShowThreshold` from 3 to 5 via database
2. Navigate to `/admin/customers`
3. **Expected:** Badge boundaries recalculate based on new threshold. A customer with 3 no-shows now shows amber warning instead of red blocked.

## Failure Signals

- Admin customers page shows no data or fails to load — check `/api/customers` response
- Mark No-Show button doesn't appear — check appointment status is actionable
- No-show count doesn't increment — check server logs for `[reputation]` prefix
- Deposit not required after 3 no-shows — check `depositRequiredOverride` column in DB and `isDepositRequired` logic in `tools.ts`
- 500 errors on any API endpoint — check server logs for stack traces
- i18n keys showing raw keys instead of translations — run `pnpm paraglide:compile`

## Requirements Proved By This UAT

- R016 (No-Show Reputation Tracking) — Tests 1-8 prove the full no-show lifecycle: tracking, escalation, admin visibility, and reset

## Not Proven By This UAT

- Contract test execution against live PostgreSQL (needs Docker running)
- Push notification actually delivered to a device for no-show warning (dev-mode bypass)
- Production Stripe payment triggered by reputation escalation (dev-mode bypass)
- Scale behavior with >1000 customers per tenant (in-memory filter, D106)

## Notes for Tester

- The dev server bypasses all external calls (Stripe, FCM, Twilio) — deposit payment and notification dispatch will log to console but not actually send. Check logs for `[notifications]` and `[payments]` prefixes.
- The admin appointments page may need multiple appointments in actionable states to fully test the Mark No-Show flow. Use the seed script or create appointments via the AI chat.
- The "Remove deposit requirement" button only appears when `depositRequiredOverride` is true — you must trigger 3 no-shows first to see it.
- Badge colors: green = good (< threshold-1), amber = warning (threshold-1), red = blocked (>= threshold).
