---
estimated_steps: 4
estimated_files: 5
---

# T04: Push token registration endpoint and Capacitor push module

**Slice:** S01 — Push & SMS Notifications with Scheduled Reminders
**Milestone:** M003

## Description

Build the mobile-to-server push token round-trip. The server gets a new `POST /api/push/register` endpoint that persists FCM tokens on customer rows. The mobile app gets a new `push.ts` module that uses `@capacitor/push-notifications` to request permissions, register for push, forward the FCM token to the server, and handle foreground/tap notification events.

## Steps

1. Create `apps/web/src/routes/api/push/register/+server.ts`. POST handler: validate `x-tenant-id` (401 if missing), validate `x-device-token` as UUID and look up customer (401 if invalid/not found), parse JSON body `{ token: string }` (400 if missing), update customer's `pushToken` column with the provided token. Return `{ data: { registered: true } }` (200). Log `[push] Registered push token for customer ***<last4phone>`.
2. Install `@capacitor/push-notifications` in mobile app: `pnpm --filter mobile add @capacitor/push-notifications`.
3. Create `apps/mobile/src/lib/push.ts`. Export `initPushNotifications(tenantId: string, deviceToken: string)`. Flow: (a) `PushNotifications.requestPermissions()` — if not granted, log and return. (b) `PushNotifications.register()`. (c) Listen `registration` event → save FCM token to Preferences (key: `pushFcmToken`), call `mobileFetch('POST', '/api/push/register', { token })` with tenantId and deviceToken. (d) Listen `registrationError` → log `[push] Registration error: ...`. (e) Listen `pushNotificationReceived` (foreground) → log notification data (basic handling, no toast for now). (f) Listen `pushNotificationActionPerformed` (tap) → log action data (basic handling, no navigation for now). Export `cleanupPushListeners()` for teardown.
4. Update `apps/mobile/src/routes/+layout.svelte` — after `handleAuthenticated()` callback, call `initPushNotifications(data.tenant.id, deviceToken)`. Also in the already-authenticated path (app restart with existing token), call `initPushNotifications()` to re-register token on every launch (D082 — tokens can rotate).

## Must-Haves

- [ ] `POST /api/push/register` validates auth, accepts token, upserts pushToken on customer row
- [ ] `@capacitor/push-notifications` installed in mobile app
- [ ] `push.ts` handles permissions, registration, token forwarding, foreground, and tap events
- [ ] Push registration called after auth and on every app launch (D082)
- [ ] FCM token cached in Preferences for offline access

## Verification

- Manual: `curl -X POST http://localhost:5174/api/push/register -H 'x-tenant-id: <id>' -H 'x-device-token: <token>' -H 'Content-Type: application/json' -d '{"token":"fake-fcm-token"}' ` → 200 with `{ data: { registered: true } }`. Query customer row → `push_token = 'fake-fcm-token'`.
- Manual on iOS simulator: app launches, `registrationError` fires (expected — simulators can't register for push). Console logs `[push] Registration error`.
- Manual on real device: app launches, `registration` event fires, token sent to server, customer `pushToken` updated.
- `pnpm test --filter @repo/db` — all tests pass

## Observability Impact

- Signals added/changed: `[push]` prefixed logs for token registration (success/error) on both client and server side. Server logs masked phone number on registration.
- How a future agent inspects this: Query customer `push_token` column to verify token persisted. Server console shows `[push] Registered push token for customer ***1234`.
- Failure state exposed: `registrationError` event logged on client. Server returns 401/400 with clear error messages. Failed fetch logged on client.

## Inputs

- `apps/web/src/lib/server/api/` — existing API route patterns for auth validation
- `packages/db/src/schema/customers.ts` — customer table with pushToken column from T01
- `apps/mobile/src/lib/api.ts` — `mobileFetch` for API calls
- `apps/mobile/src/lib/auth.ts` — Preferences pattern for token caching
- `apps/mobile/src/routes/+layout.svelte` — auth gate and layout

## Expected Output

- `apps/web/src/routes/api/push/register/+server.ts` — push token registration endpoint
- `apps/mobile/src/lib/push.ts` — Capacitor push notification module
- `apps/mobile/src/routes/+layout.svelte` — updated with push init calls
- `apps/mobile/package.json` — updated with @capacitor/push-notifications dependency
