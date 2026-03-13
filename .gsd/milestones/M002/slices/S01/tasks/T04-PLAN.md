---
estimated_steps: 4
estimated_files: 3
---

# T04: Build `mobileFetch()` wrapper and tenant resolution for mobile app

**Slice:** S01 — AI Chat Booking — End-to-End
**Milestone:** M002

## Description

The mobile SPA runs on a different origin than the web API server. This task creates the communication bridge — a `mobileFetch()` wrapper analogous to `adminFetch()` (D057/D058) but with absolute URLs and streaming support. Also sets up tenant resolution in the mobile app layout so all downstream pages have tenant context.

## Steps

1. Create `apps/mobile/src/lib/api.ts` with:
   - `PUBLIC_API_BASE_URL` read from `$env/static/public` (or fallback to `import.meta.env.PUBLIC_API_BASE_URL` for SPA mode). Default to `'http://localhost:5174'` in `.env`.
   - `mobileFetch(path, tenantId, options?)` — constructs absolute URL (`${baseUrl}${path}`), injects `x-tenant-id` and `Content-Type: application/json` headers. Returns `Response`.
   - `mobileFetchJSON<T>(path, tenantId, options?)` — convenience wrapper that parses JSON and throws on non-OK.
   - `mobileFetchStream(path, tenantId, options?)` — returns an async generator that reads the response body as a stream, splits on newlines, and yields parsed JSON objects. Handles incomplete lines (buffering partial chunks). This is the key function for the chat UI.
   - `resolveTenant(slug)` — calls `GET ${baseUrl}/api/tenants/by-slug/${slug}` and returns `{ id, name, slug }`. Same pattern as admin's `resolveTenant()`.
   - `SEED_TENANT_SLUG = 'salon-bella'` constant (D058).
2. Create `apps/mobile/.env` with `PUBLIC_API_BASE_URL=http://localhost:5174`.
3. Update `apps/mobile/src/routes/+layout.ts`: In the `load` function, resolve the tenant via `resolveTenant(SEED_TENANT_SLUG)` using the SPA fetch, and return `{ tenant }` so child pages can access it via `let { data } = $props()`. Handle errors gracefully (show error state if API is unreachable).
4. Update `apps/mobile/src/routes/+layout.svelte`: Accept `data` prop with tenant info. Pass tenant context down via Svelte context (using `setContext` from `svelte` or `Context` from `runed`) so chat pages can access `tenantId` and `tenantName` without prop drilling.

## Must-Haves

- [ ] `mobileFetch()` constructs absolute URLs with `PUBLIC_API_BASE_URL`
- [ ] `mobileFetchStream()` returns async generator of parsed JSON lines
- [ ] Tenant resolution via by-slug endpoint in layout load
- [ ] Tenant context available to child pages via context/props
- [ ] `PUBLIC_API_BASE_URL` configurable via environment variable

## Verification

- `pnpm --filter mobile check` — TypeScript compiles
- `pnpm --filter mobile build` — builds successfully
- Code review: `mobileFetch('/api/services', 'some-uuid')` would produce a request to `http://localhost:5174/api/services` with correct headers

## Observability Impact

- Signals added/changed: None directly. The fetch wrapper surfaces HTTP errors from the API.
- How a future agent inspects this: Check `PUBLIC_API_BASE_URL` in `.env` to understand where the mobile app points. Network tab in browser/Capacitor devtools shows requests.
- Failure state exposed: `mobileFetchJSON()` throws with the API error message on non-OK responses. `mobileFetchStream()` yields `{ type: 'error' }` events from the stream. If the API is unreachable, the layout load shows an error state.

## Inputs

- `apps/web/src/lib/admin/api.ts` — `adminFetch()` pattern to follow
- T01 output — Capacitor config, CORS middleware
- S01 Research — mobileFetch design, streaming protocol, tenant slug resolution

## Expected Output

- `apps/mobile/src/lib/api.ts` — mobileFetch, mobileFetchJSON, mobileFetchStream, resolveTenant exports
- `apps/mobile/.env` — PUBLIC_API_BASE_URL configured
- `apps/mobile/src/routes/+layout.ts` — tenant resolution in load function
- `apps/mobile/src/routes/+layout.svelte` — tenant context setup
