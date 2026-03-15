---
id: T04
parent: S01
milestone: M003
provides:
  - POST /api/push/register endpoint that validates device token auth and upserts FCM push token on customer row
  - Capacitor push notification module (push.ts) with permissions, registration, token forwarding, foreground/tap handling
  - Push init wired into mobile layout on both OTP auth and app restart (D082)
key_files:
  - apps/web/src/routes/api/push/register/+server.ts
  - apps/mobile/src/lib/push.ts
  - apps/mobile/src/routes/+layout.svelte
  - apps/mobile/package.json
key_decisions:
  - FCM token body validation done inline (typeof check) rather than via zod schema — the body is a single { token: string } field, schema overhead not warranted
patterns_established:
  - "Push token registration called in two layout paths: (1) top-level script for already-authenticated app restart, (2) inside handleAuthenticated callback for fresh OTP login — both pass tenantId + deviceToken"
  - "Capacitor plugin listeners stored in array for batch cleanup via cleanupPushListeners()"
observability_surfaces:
  - "[push] Registered push token for customer ***1234 — server-side log on successful token persist"
  - "[push] Skipping push init — not a native platform — client-side log on web bail-out"
  - "[push] Registration error: ... — client-side log for APNs/FCM registration failure (expected on simulator)"
  - "[push] Token registration API error: <status> — client-side log for server-side rejection"
duration: 15m
verification_result: passed
completed_at: 2026-03-14
blocker_discovered: false
---

# T04: Push token registration endpoint and Capacitor push module

**Built server-side push token registration endpoint and Capacitor push notification module with dual-path initialization on every app launch (D082).**

## What Happened

1. **Created `POST /api/push/register` endpoint** — Follows existing API auth pattern from `/api/auth/me`: validates `x-tenant-id` header, validates `x-device-token` as UUID, looks up customer by device token, then parses `{ token: string }` from JSON body and upserts the customer's `pushToken` column. Returns `{ data: { registered: true } }` on success. Logs masked phone number per redaction constraints.

2. **Installed `@capacitor/push-notifications`** (`^8.0.2`) in the mobile app via `pnpm --filter mobile add`.

3. **Created `apps/mobile/src/lib/push.ts`** — Exports `initPushNotifications(tenantId, deviceToken)` which: bails on web platform, requests permissions, calls `PushNotifications.register()`, listens for `registration` event to cache FCM token in Preferences and forward to server via `mobileFetch`, listens for `registrationError`/`pushNotificationReceived`/`pushNotificationActionPerformed`. Exports `cleanupPushListeners()` for teardown.

4. **Updated mobile layout** — `initPushNotifications()` called in two paths: (a) at module initialization when user is already authenticated (app restart), (b) inside `handleAuthenticated()` after fresh OTP login. Both paths satisfy D082 (re-register on every launch since tokens rotate).

## Verification

- **`pnpm test --filter @repo/db`** — 203 tests pass, no regressions
- **Endpoint structure verified** — POST handler has 3 auth checks (401), 2 body checks (400), pushToken upsert, and `{ data: { registered: true } }` response
- **push.ts verified** — exports `initPushNotifications` and `cleanupPushListeners`, handles all 4 PushNotifications events, caches in Preferences, web bail-out present
- **Layout verified** — `initPushNotifications` called at line 35 (app restart) and line 58 (post-OTP)
- **Dependency verified** — `@capacitor/push-notifications: ^8.0.2` in mobile package.json

### Slice-level verification (intermediate — T04 of T07)
- ✅ `pnpm test --filter @repo/db` — 203 tests pass
- ✅ 14 notification-layer tests pass
- ✅ 7 pg-boss integration tests pass
- ✅ `POST /api/push/register` endpoint created
- ✅ Notification triggers wired (T03)
- ⬜ T05: Native iOS Firebase setup — pending
- ⬜ T06: i18n mobile locales — pending
- ⬜ T07: i18n web locales — pending

## Diagnostics

- **Push token on customer**: `SELECT push_token FROM customers WHERE id = '<customer-id>'` — shows persisted FCM token after registration.
- **Server registration log**: Console shows `[push] Registered push token for customer ***1234` on successful POST.
- **Client web bail-out**: Console shows `[push] Skipping push init — not a native platform` when running in browser.
- **Client registration error**: Console shows `[push] Registration error: ...` on simulator (expected — no APNs support).
- **API error response**: Server returns `{ error: "..." }` with 401 (auth) or 400 (body) status codes.

## Deviations

None.

## Known Issues

None.

## Files Created/Modified

- `apps/web/src/routes/api/push/register/+server.ts` — **created** — POST endpoint for push token registration
- `apps/mobile/src/lib/push.ts` — **created** — Capacitor push notification module
- `apps/mobile/src/routes/+layout.svelte` — **modified** — added push init import and calls in both auth paths
- `apps/mobile/package.json` — **modified** — added @capacitor/push-notifications dependency
