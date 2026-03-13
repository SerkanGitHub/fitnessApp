---
estimated_steps: 5
estimated_files: 7
---

# T02: Build auth API endpoints (request-otp, verify-otp, me) with rate limiting and Twilio dev bypass

**Slice:** S02 — Customer Identity, OTP & Preferences
**Milestone:** M002

## Description

Create the three auth API endpoints that form the server-side identity system. Build the in-memory rate limiter and Twilio Verify wrapper with dev-mode bypass (D055). Expand CORS to allow the `x-device-token` header. Add auth validation schemas. All endpoints follow the existing API tuple pattern (requireTenantId → validateBody → service call → response).

## Steps

1. Create `apps/web/src/lib/server/auth/rate-limiter.ts`: in-memory `Map<string, { count: number, resetAt: number }>` keyed by normalized phone. `checkRateLimit(phone): { allowed: boolean, retryAfter?: number }` enforcing max 3 per 10 minutes. `getRateLimitState(phone)` for debug inspection. Auto-cleanup of expired entries.
2. Create `apps/web/src/lib/server/auth/twilio.ts`: `sendOtp(phone): Promise<{ success: boolean, error?: string }>` — in dev (`NODE_ENV !== 'production'`), return success immediately without calling Twilio. In prod, call `client.verify.v2.services(SID).verifications.create({ channel: 'sms', to: phone })`. `verifyOtp(phone, code): Promise<{ success: boolean, error?: string }>` — in dev, accept `000000` as valid. In prod, call `.verificationChecks.create()` and check status === 'approved'. Handle Twilio errors with 5-second timeout.
3. Add auth validation schemas to `apps/web/src/lib/validation/schemas.ts`: `requestOtpSchema = z.object({ phone: z.string().min(1) })`, `verifyOtpSchema = z.object({ phone: z.string().min(1), code: z.string().length(6) })`. Create 3 route files: `request-otp/+server.ts` (POST: normalize phone → rate limit → sendOtp → 200), `verify-otp/+server.ts` (POST: normalize phone → verifyOtp → upsert customer → generate UUID deviceToken → update customer → return { customer, deviceToken }), `me/+server.ts` (GET: extract x-device-token header → getByDeviceToken → return profile with preferences or 401).
4. Expand CORS in `apps/web/src/hooks.server.ts`: add `x-device-token` to `Access-Control-Allow-Headers`. Add `PUT, DELETE` to `Access-Control-Allow-Methods` (needed by S03).
5. Verify all endpoints via curl against running dev server (if available) or confirm `pnpm --filter web build` succeeds with no TS errors.

## Must-Haves

- [ ] Rate limiter rejects 4th request within 10-minute window with 429 + retryAfter seconds
- [ ] Dev bypass: `request-otp` succeeds without Twilio credentials; `verify-otp` accepts `000000`
- [ ] Dev bypass check happens BEFORE any Twilio API call (not after)
- [ ] `verify-otp` upserts customer by phone (handles first-time + returning), generates UUID device token
- [ ] `me` endpoint returns customer profile + preferences (preferred staff/service names) or 401
- [ ] CORS allows `x-device-token` header in preflight
- [ ] Phone normalized to E.164 before any operation
- [ ] All endpoints use existing tuple pattern and return `{ data }` / `{ error }` envelope
- [ ] Rate limit error response includes `retryAfter` field (seconds)

## Verification

- `pnpm --filter web build` — no TypeScript errors
- curl request-otp → 200
- curl verify-otp with `000000` → 200 with customer + token
- curl me with token → 200 with profile
- curl request-otp 4 times → 4th returns 429 with retryAfter

## Observability Impact

- Signals added/changed: `console.error('[auth] Rate limit exceeded for ***XXXX')` with last-4 digits on rate limit; `console.error('[auth] Twilio error: ...')` on Twilio failures; structured error codes in responses (`RATE_LIMITED`, `INVALID_CODE`, `TWILIO_ERROR`, `INVALID_TOKEN`)
- How a future agent inspects this: curl the 3 endpoints; `getRateLimitState(phone)` exported for test/debug use; customer table in DB
- Failure state exposed: 429 response with `retryAfter` for rate limiting; 401 for invalid tokens; specific error codes per failure type

## Inputs

- `apps/web/src/lib/server/customers/index.ts` — T01's customer service layer (createOrUpdateByPhone, getByDeviceToken, updateDeviceToken, getCustomerPreferences)
- `apps/web/src/lib/server/customers/phone.ts` — T01's normalizePhone utility
- `apps/web/src/lib/server/api/utils.ts` — existing API utility pattern (requireTenantId, validateBody)
- `apps/web/src/hooks.server.ts` — CORS middleware to expand
- `apps/web/src/lib/validation/schemas.ts` — existing zod4 validation schemas location

## Expected Output

- `apps/web/src/lib/server/auth/rate-limiter.ts` — in-memory rate limiter
- `apps/web/src/lib/server/auth/twilio.ts` — Twilio Verify wrapper with dev bypass
- `apps/web/src/routes/api/auth/request-otp/+server.ts` — request OTP endpoint
- `apps/web/src/routes/api/auth/verify-otp/+server.ts` — verify OTP endpoint
- `apps/web/src/routes/api/auth/me/+server.ts` — profile endpoint
- `apps/web/src/lib/validation/schemas.ts` — extended with auth schemas
- `apps/web/src/hooks.server.ts` — CORS expanded
