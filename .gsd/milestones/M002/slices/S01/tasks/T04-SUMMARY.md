---
id: T04
parent: S01
milestone: M002
provides:
  - mobileFetch(), mobileFetchJSON(), mobileFetchStream() API wrappers with absolute URLs and tenant header injection
  - resolveTenant() for mobile — resolves tenant by slug against the web API
  - Tenant context available to all child pages via getTenantContext()
  - PUBLIC_API_BASE_URL env var configuration
key_files:
  - apps/mobile/src/lib/api.ts
  - apps/mobile/src/lib/tenant-context.ts
  - apps/mobile/src/routes/+layout.ts
  - apps/mobile/src/routes/+layout.svelte
key_decisions:
  - "mobileFetch uses import.meta.env.PUBLIC_API_BASE_URL with fallback to localhost:5174 — works in both SPA/Vite and Capacitor builds"
  - "Tenant context uses Svelte setContext/getContext (standard pattern already used by shadcn-svelte sidebar/carousel in this project) rather than prop drilling"
  - "Layout load returns { tenant, tenantError } — graceful degradation shows error UI instead of crashing when API is unreachable"
patterns_established:
  - "mobileFetch pattern mirrors adminFetch but with absolute URLs — same header injection, same JSON envelope convention"
  - "mobileFetchStream async generator buffers partial chunks and splits on newlines — streaming protocol matches /api/chat endpoint's line-delimited JSON format"
  - "getTenantContext() throws with descriptive error if tenant is null — child pages should only render when tenant is available (layout guards this)"
observability_surfaces:
  - "Console error: '[mobile] Tenant resolution failed: <message>' when API is unreachable"
  - "mobileFetchJSON throws with API error message on non-OK responses"
  - "mobileFetchStream throws on non-OK or null body, propagates stream errors"
  - "Layout shows tenantError message in UI when resolution fails"
duration: 1 step
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T04: Build `mobileFetch()` wrapper and tenant resolution for mobile app

**Created the mobile API communication layer with absolute-URL fetch wrappers, streaming support, and tenant resolution with Svelte context propagation.**

## What Happened

Built 4 files that form the mobile app's API communication bridge:

1. **`apps/mobile/src/lib/api.ts`** — Core API module with 5 exports:
   - `mobileFetch(path, tenantId, options?)` — absolute URL construction + x-tenant-id header injection
   - `mobileFetchJSON<T>(path, tenantId, options?)` — JSON parse + error envelope handling
   - `mobileFetchStream<T>(path, tenantId, options?)` — async generator that reads line-delimited JSON streams with partial-chunk buffering (key function for chat UI)
   - `resolveTenant(slug)` — resolves tenant via `GET /api/tenants/by-slug/:slug`
   - `SEED_TENANT_SLUG` constant (`'salon-bella'`)

2. **`apps/mobile/src/lib/tenant-context.ts`** — Context utilities:
   - `TENANT_CONTEXT_KEY` — shared key for setContext/getContext
   - `getTenantContext()` — typed accessor that throws descriptive error if tenant is unavailable

3. **`apps/mobile/src/routes/+layout.ts`** — Load function resolves tenant at app startup, returns `{ tenant, tenantError }` with graceful error handling

4. **`apps/mobile/src/routes/+layout.svelte`** — Sets tenant in Svelte context, shows error state UI (German "Verbindungsfehler") when API is unreachable

Also created `apps/mobile/.env` and updated `.env.example` with `PUBLIC_API_BASE_URL`.

## Verification

- `pnpm --filter mobile check` — 0 errors, 1 warning (expected: setContext captures initial value by design)
- `pnpm --filter mobile build` — builds successfully, adapter-static writes to `build/`
- `pnpm --filter web build` — web app still builds (no regressions)
- `pnpm --filter @repo/db test` — 147 tests pass
- Code review: `mobileFetch('/api/services', 'some-uuid')` constructs `http://localhost:5174/api/services` with `x-tenant-id: some-uuid` header
- i18n: all 5 locale files have 2 keys each (equal counts, no new UI strings needed)

### Slice-level checks (T04 is intermediate):
- [x] `pnpm --filter @repo/db test` — 147 tests pass
- [x] `pnpm --filter web build` — passes
- [x] `pnpm --filter mobile build` — passes
- [ ] Manual curl test of /api/chat — not yet applicable (needs running server + T03 wired)
- [ ] Manual mobile app chat flow — not yet applicable (T05/T06 build the UI)
- [x] i18n key counts equal across all 5 locales

## Diagnostics

- Check `PUBLIC_API_BASE_URL` in `apps/mobile/.env` to see where the mobile app points
- Network tab in browser/Capacitor devtools shows all requests to the API server
- `mobileFetchJSON()` throws with the API error message on non-OK responses
- `mobileFetchStream()` propagates stream errors and yields parsed JSON events
- If API is unreachable, the layout shows "Verbindungsfehler" with the error message
- Console shows `[mobile] Tenant resolution failed: <message>` on stderr

## Deviations

- Added `apps/mobile/src/lib/tenant-context.ts` as a separate file (not in the plan) — provides a clean `getTenantContext()` accessor for child pages instead of raw `getContext` calls. This follows the same separation pattern used by shadcn-svelte components in the project.
- Updated `apps/mobile/.env.example` with the new env var (not explicitly in the plan but standard practice).

## Known Issues

- Svelte warning `state_referenced_locally` on `setContext(key, data.tenant)` — this is intentional behavior since tenant is resolved once at load time and never changes. The warning is informational only.

## Files Created/Modified

- `apps/mobile/src/lib/api.ts` — mobileFetch, mobileFetchJSON, mobileFetchStream, resolveTenant, SEED_TENANT_SLUG exports
- `apps/mobile/src/lib/tenant-context.ts` — getTenantContext() and TENANT_CONTEXT_KEY for Svelte context
- `apps/mobile/src/routes/+layout.ts` — tenant resolution in load function with error handling
- `apps/mobile/src/routes/+layout.svelte` — tenant context setup and error state UI
- `apps/mobile/.env` — PUBLIC_API_BASE_URL=http://localhost:5174
- `apps/mobile/.env.example` — added PUBLIC_API_BASE_URL documentation
