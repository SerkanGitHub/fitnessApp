---
id: T01
parent: S02
milestone: M002
provides:
  - customers table with E.164 phone identity, device token, and preference columns
  - nullable customerId FK on appointments and chat_sessions tables
  - customer service layer (createOrUpdateByPhone, getByDeviceToken, getByPhone, updateDeviceToken, getCustomerPreferences)
  - phone normalization utility (normalizePhone)
  - customer relations (customer ↔ tenant, customer ↔ appointments, customer ↔ chatSessions)
key_files:
  - packages/db/src/schema/customers.ts
  - apps/web/src/lib/server/customers/index.ts
  - apps/web/src/lib/server/customers/phone.ts
  - packages/db/src/__tests__/customer-layer.test.ts
key_decisions:
  - "Customer upsert uses ON CONFLICT on (tenant_id, phone) via Drizzle's onConflictDoUpdate — prevents race condition duplicates while allowing name updates on re-verification"
  - "Phone normalization is a lightweight ~40-line utility (strip spaces/dashes/parens/dots, replace leading 00 with +, ensure + prefix) — no libphonenumber-js dependency needed for the German salon use case"
  - "Preference extraction queries last 3 completed appointments and uses frequency counting to determine preferred staff/service — returns null preferences for zero-appointment case"
  - "deviceToken column is uuid type (not text) for consistent token format and DB-level validation"
patterns_established:
  - "Customer service functions follow the same pattern as existing layers: (db: Database, tenantId: string, ...) → Promise<Row | null>"
  - "Phone normalization is always applied before DB operations (insert and lookup) to ensure E.164 consistency"
observability_surfaces:
  - "customers table queryable: SELECT * FROM customers WHERE tenant_id = '...'"
  - "customer_id on appointments/chat_sessions enables tracing bookings to identity: SELECT a.*, c.name, c.phone FROM appointments a LEFT JOIN customers c ON a.customer_id = c.id"
  - "Unique constraint violation on (tenant_id, phone) surfaces as DB error with constraint name customers_tenant_phone_idx — handled by upsert in service layer"
duration: 15min
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T01: Add customers table, appointments.customerId, chat_sessions.customerId, and customer service layer

**Created customers table with E.164 phone identity, added nullable customerId FK to appointments and chat_sessions, built customer service layer with upsert/lookup/preference extraction, and phone normalization utility — all 177 tests passing.**

## What Happened

1. Created `packages/db/src/schema/customers.ts` with: id (uuid PK), tenantId (FK), phone (text, E.164), name (text), deviceToken (uuid, nullable), preferredStaffId (nullable FK → staff), preferredServiceId (nullable FK → services), locale (text, nullable), createdAt, updatedAt. Added unique index on `(tenant_id, phone)`, index on `(tenant_id, device_token)`, and index on `tenant_id`.

2. Added nullable `customerId` uuid FK column referencing `customers.id` to both `appointments` and `chat_sessions` tables. Added `appointments_customer_id_idx` and `chat_sessions_customer_id_idx` indexes.

3. Updated `packages/db/src/schema/relations.ts` with full customer relations: customers → tenant, customers → preferredStaff, customers → preferredService, customers → appointments (many), customers → chatSessions (many). Extended appointments and chatSessions relations with customer back-reference. Added customers to tenant's many relations.

4. Created `apps/web/src/lib/server/customers/phone.ts` with `normalizePhone()` — strips spaces, dashes, parentheses, dots; replaces leading `00` with `+`; ensures `+` prefix; validates minimum 4 digits.

5. Created `apps/web/src/lib/server/customers/index.ts` with: `createOrUpdateByPhone` (upsert with ON CONFLICT on tenant_id+phone), `getByDeviceToken`, `getByPhone`, `updateDeviceToken`, `getCustomerPreferences` (last 3 completed appointments → frequency-based staff/service preference with names).

6. Generated Drizzle migration and pushed to DB. Updated test setup `cleanDb()` to include `chat_messages`, `chat_sessions`, and `customers` tables.

7. Wrote 30 tests covering phone normalization (9 tests), customer creation + upsert (6 tests), getByDeviceToken (3 tests), getByPhone (4 tests), updateDeviceToken (3 tests), and preference extraction (5 tests including 0/1/3+ appointment cases).

## Verification

- `pnpm --filter @repo/db test` — **177 tests passed** (147 existing + 30 new), zero failures
- `pnpm --filter web build` — clean build, no TypeScript errors
- Schema verified via tests: customers table operations work, customerId FK on appointments works (preference tests insert appointments with customerId), chat_sessions customerId column exists (schema push succeeded)

### Slice-level checks (T01 scope):
- ✅ `pnpm --filter @repo/db test` — all 177 tests pass
- ✅ `packages/db/src/__tests__/customer-layer.test.ts` — 30 tests pass (CRUD, upsert, preferences, normalization)
- ⬜ `curl POST /api/auth/request-otp` — not yet (T02 scope)
- ⬜ `curl POST /api/auth/verify-otp` — not yet (T02 scope)
- ⬜ `curl GET /api/auth/me` — not yet (T03 scope)
- ⬜ `curl POST /api/chat` with device token — not yet (T04 scope)
- ✅ `pnpm --filter web build` — passes
- ⬜ `pnpm --filter mobile build` — not yet (T05 scope)

## Diagnostics

- Query customers: `SELECT * FROM customers WHERE tenant_id = '...'`
- Trace bookings to identity: `SELECT a.*, c.name, c.phone FROM appointments a LEFT JOIN customers c ON a.customer_id = c.id`
- Check constraint: unique index `customers_tenant_phone_idx` on `(tenant_id, phone)` — duplicate phone per tenant triggers ON CONFLICT upsert in service layer
- Device token lookup: `SELECT * FROM customers WHERE tenant_id = '...' AND device_token = '...'`

## Deviations

None.

## Known Issues

None.

## Files Created/Modified

- `packages/db/src/schema/customers.ts` — new customers table definition
- `packages/db/src/schema/appointments.ts` — added customerId FK + index
- `packages/db/src/schema/chat.ts` — added customerId FK + index
- `packages/db/src/schema/relations.ts` — extended with customer relations
- `packages/db/src/schema/index.ts` — added customers + customersRelations exports
- `apps/web/src/lib/server/customers/index.ts` — customer service layer (CRUD, upsert, preferences)
- `apps/web/src/lib/server/customers/phone.ts` — phone normalization utility
- `packages/db/src/__tests__/customer-layer.test.ts` — 30 integration tests
- `packages/db/src/__tests__/setup.ts` — updated cleanDb() with new tables
- `packages/db/drizzle/0000_unknown_colonel_america.sql` — generated migration
- `packages/db/drizzle/meta/0000_snapshot.json` — migration metadata
- `packages/db/drizzle/meta/_journal.json` — migration journal
