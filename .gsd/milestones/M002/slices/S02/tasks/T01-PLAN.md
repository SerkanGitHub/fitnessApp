---
estimated_steps: 5
estimated_files: 8
---

# T01: Add customers table, appointments.customerId, chat_sessions.customerId, and customer service layer

**Slice:** S02 — Customer Identity, OTP & Preferences
**Milestone:** M002

## Description

Create the `customers` table as the identity foundation for S02. Add nullable `customerId` FK columns to `appointments` and `chat_sessions` tables. Build the customer service layer with CRUD operations, upsert-on-phone-conflict, and preference extraction from booking history. Create the phone normalization utility. Write tests covering all customer operations.

## Steps

1. Create `packages/db/src/schema/customers.ts` with: id (uuid PK), tenantId (FK), phone (text, E.164), name (text), deviceToken (uuid, nullable), preferredStaffId (nullable FK → staff), preferredServiceId (nullable FK → services), locale (text, nullable), createdAt, updatedAt. Add unique index on `(tenant_id, phone)`. Add index on `(tenant_id, device_token)`.
2. Add nullable `customerId` uuid FK column referencing `customers.id` to `appointments` and `chat_sessions` tables. Add index on `customer_id` in both tables.
3. Update `packages/db/src/schema/relations.ts` with customer relations (customer → tenant, customer → appointments, customer → chatSessions, appointments → customer, chatSessions → customer). Update `index.ts` barrel export.
4. Create `apps/web/src/lib/server/customers/phone.ts` with `normalizePhone(input: string): string` — strips spaces, dashes, parentheses, ensures `+` prefix. Returns E.164. Create `apps/web/src/lib/server/customers/index.ts` with: `createOrUpdateByPhone(db, tenantId, phone, name?)` (upsert with ON CONFLICT on tenant_id+phone), `getByDeviceToken(db, tenantId, token)`, `getByPhone(db, tenantId, phone)`, `updateDeviceToken(db, tenantId, customerId, token)`, `getCustomerPreferences(db, tenantId, customerId)` (query last 3 completed appointments, extract most frequent staffId and serviceId, return with staff/service names).
5. Generate migration via `pnpm --filter @repo/db drizzle-kit generate` and apply with `pnpm --filter @repo/db drizzle-kit push`. Write `packages/db/src/__tests__/customer-layer.test.ts` testing: customer creation, upsert on phone conflict, getByDeviceToken, getByPhone, preference extraction with 0/1/3+ appointments, phone normalization edge cases.

## Must-Haves

- [ ] `customers` table with all columns per research, unique index on (tenant_id, phone)
- [ ] `appointments.customerId` nullable FK column — backward compatible with existing data
- [ ] `chat_sessions.customerId` nullable FK column
- [ ] Relations updated for customer ↔ appointments, customer ↔ chatSessions
- [ ] Phone normalization handles: `+49 151 1111111`, `0049-151-1111111`, `+491511111111`, `(0151) 1111111` → same E.164 output
- [ ] Customer upsert uses ON CONFLICT on (tenant_id, phone) to prevent race condition duplicates
- [ ] Preference extraction gracefully handles zero-appointment case (returns null preferences)
- [ ] All 147 existing DB tests still pass

## Verification

- `pnpm --filter @repo/db test` — 147 existing + new customer tests all pass
- Check migration applied: `SELECT column_name FROM information_schema.columns WHERE table_name = 'customers'`
- Check FK column: `SELECT column_name FROM information_schema.columns WHERE table_name = 'appointments' AND column_name = 'customer_id'`

## Observability Impact

- Signals added/changed: `customers` table queryable for identity state inspection; `customer_id` on appointments/chat_sessions enables tracing bookings back to identity
- How a future agent inspects this: `SELECT * FROM customers WHERE tenant_id = '...'` for customer records; `SELECT a.*, c.name, c.phone FROM appointments a LEFT JOIN customers c ON a.customer_id = c.id` for attributed bookings
- Failure state exposed: Unique constraint violation on (tenant_id, phone) surfaces as a DB error with constraint name — handled by upsert

## Inputs

- `packages/db/src/schema/appointments.ts` — existing appointments table to add customerId FK
- `packages/db/src/schema/chat.ts` — existing chat_sessions table to add customerId FK
- `packages/db/src/schema/relations.ts` — existing relations to extend
- `packages/db/src/__tests__/setup.ts` — test setup pattern for DB tests
- S02-RESEARCH.md — schema design, phone normalization approach, preference extraction algorithm

## Expected Output

- `packages/db/src/schema/customers.ts` — new customers table definition
- `packages/db/src/schema/appointments.ts` — modified with customerId FK
- `packages/db/src/schema/chat.ts` — modified with customerId FK
- `packages/db/src/schema/relations.ts` — extended with customer relations
- `packages/db/src/schema/index.ts` — exports customers
- `apps/web/src/lib/server/customers/index.ts` — customer service layer
- `apps/web/src/lib/server/customers/phone.ts` — phone normalization utility
- `packages/db/src/__tests__/customer-layer.test.ts` — customer tests
