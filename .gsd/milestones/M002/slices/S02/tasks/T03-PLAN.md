---
estimated_steps: 4
estimated_files: 5
---

# T03: Wire device token storage, mobileFetch auth injection, and customer context into mobile app

**Slice:** S02 — Customer Identity, OTP & Preferences
**Milestone:** M002

## Description

Bridge the server-side auth system (T02) to the mobile app. Persist the device token via `@capacitor/preferences` so returning users skip OTP. Inject the token into all API requests via `mobileFetch`. Create a `CustomerContext` for propagating auth state to all child components. Update the mobile layout to gate on auth state.

## Steps

1. Create `apps/mobile/src/lib/auth.ts`: `saveDeviceToken(token: string)` → `Preferences.set({ key: 'deviceToken', value: token })`. `loadDeviceToken(): Promise<string | null>` → `Preferences.get({ key: 'deviceToken' })`. `clearDeviceToken()` → `Preferences.remove({ key: 'deviceToken' })`. Also `saveCustomerProfile(profile)` / `loadCustomerProfile()` for cached customer info (JSON stringify/parse since Preferences is string-only).
2. Create `apps/mobile/src/lib/customer-context.ts`: Use runed `Context` class pattern (matching the existing tenant-context pattern). Store `customer` (profile object or null), `deviceToken` (string or null), and derived `isAuthenticated`. Provide `setCustomer(profile, token)` and `clearCustomer()` methods. Export `CUSTOMER_CONTEXT_KEY`, `setCustomerContext()`, `getCustomerContext()`.
3. Modify `apps/mobile/src/lib/api.ts`: Add optional `deviceToken` parameter to `mobileFetch`, `mobileFetchJSON`, `mobileFetchStream`. When present, set `x-device-token` header. Add helper `createAuthenticatedFetch(tenantId, deviceToken?)` that returns bound fetch functions so callers don't have to pass token repeatedly.
4. Update `apps/mobile/src/routes/+layout.ts`: After tenant resolution, call `loadDeviceToken()`. If token exists, call `mobileFetchJSON('/api/auth/me', tenantId, { headers: { 'x-device-token': token } })`. If successful, return `{ tenant, customer, deviceToken }`. If 401 or error, clear stored token and return `{ tenant, customer: null, deviceToken: null }`. Update `apps/mobile/src/routes/+layout.svelte`: Set customer context via `setContext`. Conditionally render: if `!data.customer && !data.deviceToken`, show auth gate placeholder (actual component built in T04); else show chat content.

## Must-Haves

- [ ] Device token persists across app restarts via `@capacitor/preferences`
- [ ] `mobileFetch` injects `x-device-token` header when token is provided
- [ ] CustomerContext available to all child components via `getCustomerContext()`
- [ ] Layout load attempts auth restoration from stored token on app start
- [ ] Invalid/expired token gracefully clears stored state (no infinite error loop)
- [ ] Layout gates: no token → auth screen; valid token → chat

## Verification

- `pnpm --filter mobile build` — no TypeScript errors
- Layout load correctly handles: no stored token (shows auth), valid token (shows chat), expired token (clears and shows auth)

## Observability Impact

- Signals added/changed: `console.error('[auth] Token validation failed, clearing stored auth')` on expired/invalid token; `console.log('[auth] Restored session for customer: <name>')` on successful auto-auth
- How a future agent inspects this: Check `@capacitor/preferences` for `deviceToken` key; check layout data for customer state; browser devtools network tab shows `x-device-token` header on API requests
- Failure state exposed: Layout data includes `customer: null` when auth fails — visible in Svelte devtools; console error on token validation failure

## Inputs

- `apps/mobile/src/lib/api.ts` — T04/S01's mobileFetch to extend with auth header
- `apps/mobile/src/lib/tenant-context.ts` — existing context pattern to follow
- `apps/mobile/src/routes/+layout.ts` — existing layout load to extend
- `apps/mobile/src/routes/+layout.svelte` — existing layout to add auth gate
- T02's auth endpoints (request-otp, verify-otp, me) — consumed via API calls

## Expected Output

- `apps/mobile/src/lib/auth.ts` — device token persistence module
- `apps/mobile/src/lib/customer-context.ts` — customer auth context
- `apps/mobile/src/lib/api.ts` — modified with auth header injection
- `apps/mobile/src/routes/+layout.ts` — extended with token loading + profile fetch
- `apps/mobile/src/routes/+layout.svelte` — extended with auth gate conditional
