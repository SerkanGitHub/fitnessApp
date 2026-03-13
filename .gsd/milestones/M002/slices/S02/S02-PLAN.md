# S02: Customer Identity, OTP & Preferences

**Goal:** A new user verifies their phone number via OTP (Twilio in prod, bypass `000000` in dev), gets a device token for future sessions, and their booking history informs personalized AI suggestions — "Wie beim letzten Mal bei Anna?"
**Demo:** Open the mobile app → enter phone number → enter OTP (000000 in dev) → get redirected to chat → make a booking → close and reopen app → device token auto-authenticates → AI greets by name and suggests preferred stylist/service from history.

## Must-Haves

- `customers` table with E.164 phone, name, deviceToken, preferredStaffId, preferredServiceId, locale — tenant-scoped with unique index on `(tenant_id, phone)`
- `appointments.customerId` nullable FK column for linking bookings to customers
- `chat_sessions.customerId` nullable FK column for linking sessions to authenticated customers
- `/api/auth/request-otp` POST endpoint with in-memory rate limiting (3/10min) and Twilio Verify in prod, dev bypass
- `/api/auth/verify-otp` POST endpoint returning customer profile + device token
- `/api/auth/me` GET endpoint for profile retrieval by device token
- Phone normalization utility (E.164 format)
- Device token storage via `@capacitor/preferences`, injected into `mobileFetch` as `x-device-token` header
- CORS `Access-Control-Allow-Headers` expanded to include `x-device-token`
- Customer preference extraction from last 3 appointments (preferred staff + service)
- AI system prompt enrichment with customer context when authenticated
- `handleCreateAppointment` auto-populates `customerId` when customer is authenticated
- OTP verification screen in mobile app using `input-otp` component (entry gate before chat)
- Auth state propagation via Svelte context (CustomerContext)
- i18n keys for auth/OTP UI in all 5 locales (de, en, es, fr, it)

## Proof Level

- This slice proves: integration
- Real runtime required: yes (DB + API server must be running for verification)
- Human/UAT required: no (curl-based API verification + build check; real device test deferred to S04 final assembly)

## Verification

- `pnpm --filter @repo/db test` — all existing 147 tests pass (no regression) + new customer schema tests pass
- `packages/db/src/__tests__/customer-layer.test.ts` — tests customer CRUD, upsert on phone conflict, preference extraction, phone normalization
- `curl POST /api/auth/request-otp` with dev phone → 200 response
- `curl POST /api/auth/verify-otp` with `000000` → customer profile + device token returned
- `curl GET /api/auth/me` with `x-device-token` header → customer profile returned
- `curl POST /api/chat` with `x-device-token` header → AI context includes customer preferences
- `pnpm --filter web build` — no TypeScript/build errors
- `pnpm --filter mobile build` — no TypeScript/build errors (OTP screen compiles)

## Observability / Diagnostics

- Runtime signals: `console.error('[auth] ...')` prefix on all auth endpoint errors; rate limit rejections logged with phone hash and remaining cooldown; Twilio API errors logged with response code
- Inspection surfaces: `customers` table — `SELECT * FROM customers WHERE tenant_id = '...'`; `chat_sessions` table — check `customer_id` linkage; rate limiter state exposed via `getRateLimitState(phone)` function for debugging
- Failure visibility: OTP rate limit returns `{ error, retryAfter }` with seconds until reset; Twilio errors classified as `TWILIO_ERROR` with status code; device token auth failures return `{ error: 'Invalid or expired token' }` with 401 status
- Redaction constraints: Phone numbers logged only as last-4 digits (`***1111`); device tokens never logged; OTP codes never logged

## Integration Closure

- Upstream surfaces consumed:
  - `packages/db/src/schema/` — existing table patterns, `tenantDb()` wrapper, relations
  - `apps/web/src/hooks.server.ts` — CORS middleware
  - `apps/web/src/lib/server/ai/system-prompt.ts` — `buildSystemPrompt()` function
  - `apps/web/src/lib/server/ai/tools.ts` — `handleCreateAppointment()` function
  - `apps/web/src/routes/api/chat/+server.ts` — chat endpoint (add auth extraction)
  - `apps/mobile/src/lib/api.ts` — `mobileFetch()` wrapper
  - `apps/mobile/src/routes/+layout.svelte` — root layout (add auth gate)
  - `apps/mobile/src/routes/+layout.ts` — layout load (add token loading)
  - `packages/ui/src/components/ui/input-otp/` — OTP input component
- New wiring introduced in this slice:
  - `customers` table + `customerId` FK on appointments and chat_sessions
  - `/api/auth/*` endpoint trio (request-otp, verify-otp, me)
  - `x-device-token` header injection in `mobileFetch()` + CORS expansion
  - Customer context extraction in `/api/chat` → system prompt enrichment
  - OTP verification screen as auth gate in mobile layout
  - Device token persistence via `@capacitor/preferences`
- What remains before the milestone is truly usable end-to-end:
  - S03: Conversational reschedule/cancel (uses `customerId` to find "my appointments")
  - S04: Visual calendar fallback + final assembly on real device/simulator

## Tasks

- [x] **T01: Add customers table, appointments.customerId, chat_sessions.customerId, and customer service layer** `est:1h30m`
  - Why: All S02 features depend on the customers table and FK columns. Schema is prerequisite to everything else. Phone normalization utility is consumed by every auth endpoint.
  - Files: `packages/db/src/schema/customers.ts`, `packages/db/src/schema/appointments.ts`, `packages/db/src/schema/chat.ts`, `packages/db/src/schema/relations.ts`, `packages/db/src/schema/index.ts`, `packages/db/src/__tests__/customer-layer.test.ts`, `apps/web/src/lib/server/customers/index.ts`, `apps/web/src/lib/server/customers/phone.ts`
  - Do: Create customers pgTable with id, tenantId, phone (E.164), name, deviceToken (uuid), preferredStaffId (nullable FK), preferredServiceId (nullable FK), locale, createdAt, updatedAt. Add unique index on (tenant_id, phone). Add nullable `customerId` uuid FK to appointments and chat_sessions tables. Update relations.ts. Create phone normalization utility. Create customer service layer with: createOrUpdateByPhone (upsert), getByDeviceToken, getByPhone, updatePreferences, getCustomerPreferences (from last 3 appointments). Write customer-layer.test.ts with tests for CRUD, upsert conflict, preference extraction from empty/populated history, phone normalization. Generate and apply migration.
  - Verify: `pnpm --filter @repo/db test` — 147 existing tests + new customer tests all pass
  - Done when: customers table exists in DB, customerId FK on appointments and chat_sessions, customer service layer functions work, phone normalization handles edge cases, all tests green

- [x] **T02: Build auth API endpoints (request-otp, verify-otp, me) with rate limiting and Twilio dev bypass** `est:1h30m`
  - Why: The auth endpoints are the server-side backbone of the identity system. Rate limiting protects against abuse. Dev bypass (D055) ensures development works without Twilio credentials. CORS must allow the new auth header.
  - Files: `apps/web/src/routes/api/auth/request-otp/+server.ts`, `apps/web/src/routes/api/auth/verify-otp/+server.ts`, `apps/web/src/routes/api/auth/me/+server.ts`, `apps/web/src/lib/server/auth/rate-limiter.ts`, `apps/web/src/lib/server/auth/twilio.ts`, `apps/web/src/lib/validation/schemas.ts`, `apps/web/src/hooks.server.ts`
  - Do: Create rate limiter (in-memory Map, 3 per 10min per phone, with getRateLimitState for debug). Create Twilio wrapper: in dev mode, skip Twilio call for request-otp and accept `000000` for verify-otp; in prod, call Twilio Verify API. Build 3 endpoints following existing API tuple pattern (requireTenantId → validateBody → service call → response). request-otp: normalize phone, check rate limit, send OTP (or skip in dev). verify-otp: normalize phone, verify code, upsert customer, generate deviceToken (uuid), return profile. me: extract x-device-token header, look up customer, return profile + preferences. Add auth validation schemas (requestOtpSchema, verifyOtpSchema). Expand CORS to allow `x-device-token` header and add PUT/DELETE methods for future slices.
  - Verify: `curl -X POST localhost:5174/api/auth/request-otp -H 'x-tenant-id: <tenantId>' -H 'Content-Type: application/json' -d '{"phone":"+491511111111"}'` returns 200; `curl -X POST localhost:5174/api/auth/verify-otp ... -d '{"phone":"+491511111111","code":"000000"}'` returns customer + token; `curl -H 'x-device-token: <token>' localhost:5174/api/auth/me` returns profile; 4th request within 10min to request-otp returns 429
  - Done when: All 3 auth endpoints work with dev bypass, rate limiting rejects after 3 attempts, CORS allows x-device-token, Twilio wrapper is a no-op in dev

- [x] **T03: Wire device token storage, mobileFetch auth injection, and customer context into mobile app** `est:1h`
  - Why: The mobile app needs to persist the device token across app restarts, inject it into all API calls, and propagate customer identity to child pages. This is the bridge between server auth and mobile UI.
  - Files: `apps/mobile/src/lib/auth.ts`, `apps/mobile/src/lib/api.ts`, `apps/mobile/src/lib/customer-context.ts`, `apps/mobile/src/routes/+layout.ts`, `apps/mobile/src/routes/+layout.svelte`
  - Do: Create auth module with `saveDeviceToken`, `loadDeviceToken`, `clearDeviceToken` using `@capacitor/preferences`. Create `CustomerContext` using runed Context pattern (customer profile + token + isAuthenticated). Modify `mobileFetch` to accept optional `deviceToken` param and inject `x-device-token` header when present. Update layout load to: load stored device token → if present, fetch `/api/auth/me` → if valid, set customer state → if invalid/missing, clear token. Update layout.svelte to conditionally render auth gate (OTP screen) vs chat based on auth state. Pass customer context to children.
  - Verify: `pnpm --filter mobile build` succeeds; layout correctly shows auth gate when no token and chat when authenticated
  - Done when: Device token persists via Preferences, mobileFetch injects token, layout gates on auth state, customer context available to child components

- [x] **T04: Build OTP verification screen with phone input and 6-digit code entry** `est:1h`
  - Why: This is the user-facing entry point for customer identity. Must be polished (R021 premium aesthetic) and handle all UX states: input, loading, error, rate limiting, success.
  - Files: `apps/mobile/src/lib/components/auth/PhoneInput.svelte`, `apps/mobile/src/lib/components/auth/OtpVerify.svelte`, `apps/mobile/src/lib/components/auth/AuthGate.svelte`, `apps/mobile/src/routes/+layout.svelte`
  - Do: Create AuthGate component that manages the 2-step flow: phone entry → OTP entry. PhoneInput: text input with E.164 hint (e.g. +49...), submit button, loading state, error display. OtpVerify: 6-slot input-otp component, auto-submit on 6 digits, loading state, error display, "resend" button with rate limit countdown. On successful verification, save device token via auth module, update customer context, dismiss auth gate. Wire AuthGate into layout.svelte as the conditional render when not authenticated. Use shadcn components (Card, Button, Input, InputOTP) for premium look.
  - Verify: `pnpm --filter mobile build` succeeds; OTP screen renders with phone input → code input → redirects to chat
  - Done when: New users see phone input, enter number, get OTP screen, enter 000000 in dev, and arrive at chat; returning users skip auth entirely

- [x] **T05: Enrich AI context with customer preferences and auto-populate customerId on bookings** `est:45m`
  - Why: This is the user-visible differentiator — the AI greeting returning customers by name and suggesting their usual service/stylist. Also wires customerId into new appointments and links chat sessions to customers.
  - Files: `apps/web/src/lib/server/ai/system-prompt.ts`, `apps/web/src/lib/server/ai/tools.ts`, `apps/web/src/routes/api/chat/+server.ts`, `apps/web/src/lib/server/ai/session.ts`
  - Do: Extend `buildSystemPrompt` with optional `customerContext` parameter: add customer name, preferred staff name, preferred service name, and booking count to the prompt. In `/api/chat` endpoint: extract `x-device-token` header → load customer via `getByDeviceToken` → if found, fetch preferences → pass to `buildSystemPrompt`. Link chat session to customer by updating `customerId` on session when customer is authenticated (retroactive linking for anonymous sessions). In `handleCreateAppointment`: if customer is authenticated (passed through tool executor context), auto-populate `customerId`, `customerName`, `customerPhone` from customer record instead of requiring AI to ask. Update session module with `linkSessionToCustomer` function.
  - Verify: `curl POST /api/chat` with x-device-token for a customer with booking history → AI system prompt includes customer preferences; new appointment created with customerId populated
  - Done when: Authenticated customer's chat includes preference context in AI prompt, new bookings have customerId set, chat sessions linked to customer

- [x] **T06: Add i18n keys for auth/OTP UI in all 5 locales** `est:30m`
  - Why: All user-facing strings in the OTP screen and auth flow must be internationalized per AGENTS.md convention. de.json is the source of truth.
  - Files: `apps/mobile/messages/de.json`, `apps/mobile/messages/en.json`, `apps/mobile/messages/es.json`, `apps/mobile/messages/fr.json`, `apps/mobile/messages/it.json`, `apps/mobile/src/lib/components/auth/PhoneInput.svelte`, `apps/mobile/src/lib/components/auth/OtpVerify.svelte`, `apps/mobile/src/lib/components/auth/AuthGate.svelte`
  - Do: Add i18n keys for: auth screen title, phone input label/placeholder/submit button, OTP screen title/subtitle, OTP error messages, rate limit message, resend button, loading states, welcome back message. Add keys to de.json first (source of truth), then translate to en, es, fr, it. Replace all hardcoded strings in auth components with `m.key()` calls. Verify key counts match across all 5 locale files.
  - Verify: `cd apps/mobile/messages && for f in *.json; do echo -n "$f: " && jq 'keys | length' "$f"; done` — all 5 files have same count; `pnpm --filter mobile build` succeeds
  - Done when: All auth UI strings use i18n, all 5 locale files have identical key sets with proper translations

## Files Likely Touched

- `packages/db/src/schema/customers.ts` (new)
- `packages/db/src/schema/appointments.ts` (add customerId FK)
- `packages/db/src/schema/chat.ts` (add customerId FK)
- `packages/db/src/schema/relations.ts` (add customer relations)
- `packages/db/src/schema/index.ts` (export customers)
- `packages/db/src/__tests__/customer-layer.test.ts` (new)
- `apps/web/src/lib/server/customers/index.ts` (new — customer service layer)
- `apps/web/src/lib/server/customers/phone.ts` (new — phone normalization)
- `apps/web/src/lib/server/auth/rate-limiter.ts` (new)
- `apps/web/src/lib/server/auth/twilio.ts` (new)
- `apps/web/src/lib/validation/schemas.ts` (add auth schemas)
- `apps/web/src/hooks.server.ts` (CORS header expansion)
- `apps/web/src/routes/api/auth/request-otp/+server.ts` (new)
- `apps/web/src/routes/api/auth/verify-otp/+server.ts` (new)
- `apps/web/src/routes/api/auth/me/+server.ts` (new)
- `apps/web/src/lib/server/ai/system-prompt.ts` (add customer context)
- `apps/web/src/lib/server/ai/tools.ts` (auto-populate customerId)
- `apps/web/src/lib/server/ai/session.ts` (linkSessionToCustomer)
- `apps/web/src/routes/api/chat/+server.ts` (auth extraction + preference loading)
- `apps/mobile/src/lib/auth.ts` (new — device token persistence)
- `apps/mobile/src/lib/api.ts` (add token injection)
- `apps/mobile/src/lib/customer-context.ts` (new)
- `apps/mobile/src/lib/components/auth/PhoneInput.svelte` (new)
- `apps/mobile/src/lib/components/auth/OtpVerify.svelte` (new)
- `apps/mobile/src/lib/components/auth/AuthGate.svelte` (new)
- `apps/mobile/src/routes/+layout.ts` (load device token)
- `apps/mobile/src/routes/+layout.svelte` (auth gate)
- `apps/mobile/messages/de.json`, `en.json`, `es.json`, `fr.json`, `it.json`
