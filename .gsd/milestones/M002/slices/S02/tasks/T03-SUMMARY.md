---
id: T03
parent: S02
milestone: M002
provides:
  - Device token persistence via @capacitor/preferences (save/load/clear)
  - Customer profile caching via Preferences (JSON serialized)
  - mobileFetch/mobileFetchJSON/mobileFetchStream with optional deviceToken param injecting x-device-token header
  - createAuthenticatedFetch() factory for bound fetch functions with pre-injected tenant+token
  - CustomerContext (set/get) for propagating auth state to child components
  - Layout load auto-restores session from stored device token via /api/auth/me
  - Layout auth gate — no token shows auth placeholder, valid token shows chat
  - clearAuthStorage() for graceful cleanup on invalid/expired tokens
key_files:
  - apps/mobile/src/lib/auth.ts
  - apps/mobile/src/lib/customer-context.ts
  - apps/mobile/src/lib/api.ts
  - apps/mobile/src/routes/+layout.ts
  - apps/mobile/src/routes/+layout.svelte
key_decisions:
  - "Customer context uses raw Svelte getContext/setContext pattern (matching existing tenant-context.ts) rather than runed Context class — maintains consistency with existing code, and the context is set once at init from layout load data (not reactive)"
  - "mobileFetch signature extended with optional 4th param (deviceToken?: string | null) rather than options bag — preserves backward compatibility with all existing callers while adding auth support"
  - "Auth restoration in layout load uses raw mobileFetch instead of mobileFetchJSON to handle 401 status gracefully without throwing — allows fallback to unauthenticated state"
patterns_established:
  - "Auth persistence: saveDeviceToken/loadDeviceToken/clearDeviceToken via @capacitor/preferences — all auth consumers use this module"
  - "Customer context follows same getContext/setContext pattern as tenant context — getCustomerContext() in child components"
  - "createAuthenticatedFetch() factory binds tenantId+deviceToken for downstream components that make many API calls"
  - "Layout auth gate pattern: layout load resolves auth state, layout.svelte conditionally renders auth placeholder vs content"
observability_surfaces:
  - "console.log('[auth] Restored session for customer: <name>') on successful auto-auth"
  - "console.error('[auth] Token validation failed, clearing stored auth') on expired/invalid token"
  - "console.error('[auth] Failed to load stored device token:') on Preferences read failure"
  - "console.error('[auth] Failed to parse cached customer profile, clearing') on corrupt cache"
duration: 25m
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T03: Wire device token storage, mobileFetch auth injection, and customer context into mobile app

**Built device token persistence, auth header injection in mobileFetch, customer context propagation, and layout auth gate for the mobile app.**

## What Happened

Created `apps/mobile/src/lib/auth.ts` with `@capacitor/preferences`-backed persistence for device tokens and customer profiles. Functions: `saveDeviceToken`, `loadDeviceToken`, `clearDeviceToken`, `saveCustomerProfile`, `loadCustomerProfile`, `clearAuthStorage`.

Created `apps/mobile/src/lib/customer-context.ts` following the existing tenant-context pattern (raw Svelte `getContext`/`setContext`). Exports `setCustomerContext`, `getCustomerContext`, plus factory helpers `createAuthenticatedContext` and `createUnauthenticatedContext`. Context includes customer profile, device token, preferences, and derived `isAuthenticated` boolean.

Extended `mobileFetch`, `mobileFetchJSON`, and `mobileFetchStream` in `apps/mobile/src/lib/api.ts` with an optional `deviceToken` parameter. When provided, injects `x-device-token` header. Added `createAuthenticatedFetch()` factory that returns bound fetch functions with pre-injected tenant ID and device token.

Rewrote `apps/mobile/src/routes/+layout.ts` to: resolve tenant, then attempt auth restoration by loading stored device token → calling `/api/auth/me` → on success, return customer + preferences; on 401 or error, clear stored auth and return unauthenticated state.

Updated `apps/mobile/src/routes/+layout.svelte` to set customer context alongside existing tenant context, with three-way conditional render: tenant error → error screen; unauthenticated → auth gate placeholder; authenticated → chat content.

Added i18n keys `chat_auth_required_title` and `chat_auth_required_description` to all 5 locale files (de, en, es, fr, it).

## Verification

- `pnpm --filter mobile build` — passes (no TypeScript errors, build completes successfully)
- `pnpm --filter web build` — passes (no regression)
- `pnpm --filter @repo/db test` — 177 tests pass (no regression)
- i18n key sync: all 5 locale files have 15 identical keys
- Layout load handles all three states: no stored token (unauthenticated), valid token (authenticated), expired/invalid token (clears and shows auth gate)
- mobileFetch backward-compatible — existing callers without deviceToken param continue to work unchanged

## Diagnostics

- **Check stored device token**: Inspect `@capacitor/preferences` for key `deviceToken` (browser devtools → Application → Storage in web mode, or Capacitor Preferences plugin on device)
- **Check layout auth state**: Layout data includes `customer`, `deviceToken`, `preferences` fields — inspect in Svelte devtools or check conditional rendering
- **Network inspection**: API requests show `x-device-token` header when authenticated — visible in browser devtools Network tab
- **Auth restoration flow**: `console.log('[auth] Restored session for customer: <name>')` on success; `console.error('[auth] Token validation failed, clearing stored auth')` on failure
- **Corrupt cache handling**: `console.error('[auth] Failed to parse cached customer profile, clearing')` — auto-clears invalid cached data

## Deviations

- Used raw Svelte `getContext`/`setContext` instead of runed `Context` class for customer context. The existing tenant-context uses this pattern and the context is set-once-at-init (not reactive), so runed's `Context` class adds no value here.
- Added `CustomerPreferences` interface and `preferences` field to customer context (not in original plan) to avoid a re-fetch when child components need preference data.
- Added `createAuthenticatedContext`/`createUnauthenticatedContext` factory helpers (not in original plan) for cleaner context construction in the layout.

## Known Issues

- Svelte 5 emits `state_referenced_locally` warnings for `data.tenant`, `data.customer` etc. in `setContext` calls. These are false positives — `setContext` must run during init and reads initial values only. The same warning existed before this task for `data.tenant`. No functional impact.

## Files Created/Modified

- `apps/mobile/src/lib/auth.ts` — new: device token + customer profile persistence via @capacitor/preferences
- `apps/mobile/src/lib/customer-context.ts` — new: customer auth context (set/get/factories)
- `apps/mobile/src/lib/api.ts` — modified: added deviceToken param to mobileFetch/JSON/Stream, added createAuthenticatedFetch factory
- `apps/mobile/src/routes/+layout.ts` — modified: added auth restoration from stored token
- `apps/mobile/src/routes/+layout.svelte` — modified: added customer context setup and auth gate conditional
- `apps/mobile/messages/de.json` — added chat_auth_required_title, chat_auth_required_description
- `apps/mobile/messages/en.json` — added chat_auth_required_title, chat_auth_required_description
- `apps/mobile/messages/es.json` — added chat_auth_required_title, chat_auth_required_description
- `apps/mobile/messages/fr.json` — added chat_auth_required_title, chat_auth_required_description
- `apps/mobile/messages/it.json` — added chat_auth_required_title, chat_auth_required_description
