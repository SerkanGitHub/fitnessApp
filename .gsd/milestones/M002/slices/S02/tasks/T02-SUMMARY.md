---
id: T02
parent: S02
milestone: M002
provides:
  - auth API endpoints (request-otp, verify-otp, me) with rate limiting and Twilio dev bypass
  - in-memory rate limiter (3 per 10 min per phone)
  - CORS expanded for x-device-token header and PUT/DELETE methods
key_files:
  - apps/web/src/lib/server/auth/rate-limiter.ts
  - apps/web/src/lib/server/auth/twilio.ts
  - apps/web/src/routes/api/auth/request-otp/+server.ts
  - apps/web/src/routes/api/auth/verify-otp/+server.ts
  - apps/web/src/routes/api/auth/me/+server.ts
  - apps/web/src/lib/validation/schemas.ts
  - apps/web/src/hooks.server.ts
key_decisions:
  - "Twilio wrapper uses raw fetch with Twilio REST API instead of twilio npm package — avoids adding a large dependency when dev mode bypasses it entirely; prod calls use Basic auth with 5s timeout"
  - "Device token validated as UUID before querying — device_token column is UUID type, passing non-UUID strings causes Postgres errors; validateUuid from existing utils reused"
patterns_established:
  - "Auth endpoints follow existing tuple pattern: requireTenantId → validateBody → normalizePhone → service call → json response with { data } / { error } envelope"
  - "Rate limiter is an in-memory Map with auto-cleanup of expired entries; exports getRateLimitState for debug inspection and resetRateLimiter for testing"
  - "Dev bypass check happens BEFORE any Twilio API call — controlled by NODE_ENV !== 'production'"
observability_surfaces:
  - "console.error('[auth] Rate limit exceeded for ***XXXX') on rate limit hits with last-4 phone digits"
  - "console.error('[auth] Twilio error: ...') on Twilio API failures"
  - "Structured error codes in responses: RATE_LIMITED (429 + retryAfter), INVALID_CODE (400), TWILIO_ERROR (502), INVALID_TOKEN (401)"
  - "getRateLimitState(phone) exported for debug/test inspection"
duration: 25m
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T02: Built auth API endpoints (request-otp, verify-otp, me) with rate limiting and Twilio dev bypass

**Created 3 auth endpoints with in-memory rate limiting, Twilio Verify wrapper with dev bypass (000000), and expanded CORS for x-device-token header**

## What Happened

Built the complete server-side customer identity system:

1. **Rate limiter** (`rate-limiter.ts`): In-memory Map keyed by normalized phone, enforcing max 3 requests per 10-minute window. Auto-cleanup of expired entries on each check. Exports `getRateLimitState` for debug and `resetRateLimiter` for testing.

2. **Twilio wrapper** (`twilio.ts`): Uses raw fetch against Twilio Verify V2 REST API with Basic auth and 5-second timeout. In dev (NODE_ENV !== 'production'): `sendOtp` returns success immediately, `verifyOtp` accepts "000000". Dev bypass check happens BEFORE any Twilio API call.

3. **Three route endpoints** following existing tuple pattern:
   - `POST /api/auth/request-otp`: normalize phone → rate limit → sendOtp → 200
   - `POST /api/auth/verify-otp`: normalize phone → verifyOtp → upsert customer → generate UUID deviceToken → update customer → return { customer, deviceToken }
   - `GET /api/auth/me`: extract x-device-token header → validate UUID format → getByDeviceToken → return profile with preferences or 401

4. **Auth validation schemas**: `requestOtpSchema` and `verifyOtpSchema` added to canonical `$lib/validation/schemas.ts`.

5. **CORS expanded**: Added `x-device-token` to allowed headers, `PUT, DELETE` to allowed methods (needed by S03).

## Verification

- `pnpm --filter web build` — no TypeScript errors ✅
- `pnpm --filter @repo/db test` — all 177 tests pass (no regression) ✅
- curl POST /api/auth/request-otp → 200 `{"data":{"sent":true}}` ✅
- curl POST /api/auth/verify-otp with 000000 → 200 with customer + deviceToken ✅
- curl GET /api/auth/me with valid device token → 200 with profile + preferences ✅
- curl GET /api/auth/me with invalid token → 401 `{"error":"INVALID_TOKEN"}` ✅
- curl GET /api/auth/me with no token → 401 ✅
- curl POST /api/auth/verify-otp with wrong code → 400 `{"error":"INVALID_CODE"}` ✅
- curl POST /api/auth/request-otp x4 → first 3 return 200, 4th returns 429 with `retryAfter: 600` ✅
- CORS preflight with x-device-token header → includes x-device-token in Access-Control-Allow-Headers ✅

### Slice Verification Status (Intermediate — T02 of T05)
- `pnpm --filter @repo/db test` — 177 tests pass ✅
- `curl POST /api/auth/request-otp` → 200 ✅
- `curl POST /api/auth/verify-otp` with 000000 → customer + token ✅
- `curl GET /api/auth/me` with x-device-token → customer profile ✅
- `pnpm --filter web build` — no errors ✅
- `curl POST /api/chat` with x-device-token → pending (T03/T04)
- `pnpm --filter mobile build` → pending (T05)

## Diagnostics

- **Rate limit state**: Call `getRateLimitState(phone)` with normalized E.164 phone to see `{ count, resetAt }` or null
- **Auth endpoint errors**: All logged with `[auth]` prefix to stderr
- **Rate limit rejection**: 429 response with `{ error: "RATE_LIMITED", retryAfter: <seconds> }`
- **Invalid OTP**: 400 response with `{ error: "INVALID_CODE" }`
- **Invalid token**: 401 response with `{ error: "INVALID_TOKEN" }`
- **Twilio failures**: 502 response with `{ error: "TWILIO_ERROR" }`, details logged to console.error
- **Customer lookup**: `SELECT * FROM customers WHERE tenant_id = '...' AND device_token = '...'`

## Deviations

- Added UUID validation for `x-device-token` in the `/me` endpoint before querying — the `device_token` column is UUID type, so non-UUID strings cause Postgres errors. Used existing `validateUuid` utility.
- Used raw fetch against Twilio REST API instead of twilio npm package — the package is heavy and unnecessary when dev mode bypasses all Twilio calls.

## Known Issues

None.

## Files Created/Modified

- `apps/web/src/lib/server/auth/rate-limiter.ts` — **created** — in-memory rate limiter (3 per 10 min per phone)
- `apps/web/src/lib/server/auth/twilio.ts` — **created** — Twilio Verify wrapper with dev bypass
- `apps/web/src/routes/api/auth/request-otp/+server.ts` — **created** — POST endpoint to request OTP
- `apps/web/src/routes/api/auth/verify-otp/+server.ts` — **created** — POST endpoint to verify OTP and create customer
- `apps/web/src/routes/api/auth/me/+server.ts` — **created** — GET endpoint to retrieve customer profile
- `apps/web/src/lib/validation/schemas.ts` — **modified** — added requestOtpSchema and verifyOtpSchema
- `apps/web/src/hooks.server.ts` — **modified** — expanded CORS (x-device-token header, PUT/DELETE methods)
