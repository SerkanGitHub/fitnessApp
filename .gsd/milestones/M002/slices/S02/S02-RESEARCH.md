# S02: Customer Identity, OTP & Preferences — Research

**Date:** 2026-03-12

## Summary

S02 introduces customer identity to the previously anonymous chat system built in S01. The slice covers: (1) a `customers` table with E.164 phone number as identity key, (2) OTP verification via Twilio Verify (with dev bypass), (3) device token storage via `@capacitor/preferences` for returning customers, (4) customer preference extraction from booking history, and (5) AI system prompt enrichment with customer context ("Wie beim letzten Mal bei Anna?"). It also adds a `customerId` FK column to `appointments` and links chat sessions to customers.

The primary recommendation is to **build schema + service layer first, then OTP flow, then device token + session linking, then preference extraction + AI enrichment, and finally the OTP UI screen**. The schema work is prerequisite to everything else. OTP is the highest-risk sub-task (external dependency, rate limiting, dev bypass). The AI enrichment is the most user-visible differentiator and should come last so it builds on solid identity foundations.

**Key architectural decisions needed:**
- The Twilio Verify API handles OTP state management server-side (code generation, expiry, attempt limits), so the `otp_codes` table from M002-RESEARCH is unnecessary — Twilio is the source of truth for OTP state. We only need rate-limiting state server-side. However, for dev-mode bypass (D055) where Twilio isn't called, we need a minimal fallback. **Recommendation:** Skip the `otp_codes` table entirely. Use an in-memory rate limiter for dev and Twilio's built-in rate limiting for prod. The dev bypass accepts `000000` without any DB state.
- Customer auth tokens should be simple opaque tokens (UUID) stored on the `customers` table as `deviceToken`. No JWT complexity needed — the token is verified by DB lookup on each request. This matches the zero-friction identity approach (D004).
- CORS middleware needs `authorization` added to `Access-Control-Allow-Headers` for auth token injection from mobile.

**Requirements covered:**
- **R002** (Phone-Number Identity) — primary owner: customers table, OTP flow, device token
- **R010** (Full Customer Preference Memory) — primary owner: preference extraction from booking history, AI prompt enrichment
- **R024** (OTP Verification) — primary owner: Twilio Verify integration, rate limiting, dev bypass

## Recommendation

**Task ordering: Schema → Auth endpoints → Device token + session linking → Preference extraction + AI enrichment → OTP UI → i18n.**

1. **Schema & service layer** — `customers` table, `appointments.customerId` column, phone normalization utility. Pure DB work, no external deps.
2. **Auth endpoints** — `POST /api/auth/request-otp`, `POST /api/auth/verify-otp`, `GET /api/auth/me`. Twilio Verify integration with dev bypass (D055). Rate limiting.
3. **Device token + mobile auth flow** — `@capacitor/preferences` for token storage. `mobileFetch` gets auth header injection. Chat sessions linked to customer on creation. `/api/auth/me` endpoint for profile retrieval.
4. **Preference extraction + AI enrichment** — Service function to derive preferred staff/service from last 3 appointments. `buildSystemPrompt()` extended with customer context block.
5. **OTP verification screen** — Mobile UI using `input-otp` component. Entry gate before chat. Phone number input + OTP input flow.
6. **i18n** — All new keys (auth, OTP, preferences) added to 5 locales (de, en, es, fr, it).

**Why this order:** Schema is prerequisite. Auth endpoints can be tested via curl. Device token integration depends on working auth. Preferences depend on working customerId linkage. UI is last because it composes all the above.

## Don't Hand-Roll

| Problem | Existing Solution | Why Use It |
|---------|------------------|------------|
| OTP code generation & verification | Twilio Verify API (`client.verify.v2.services(SID).verifications.create()` / `.verificationChecks.create()`) | Handles code generation, delivery, expiry, attempt limits. Avoid building your own OTP state machine. |
| OTP input UI | `packages/ui/src/components/ui/input-otp/` (already installed, wraps bits-ui PinInput) | 6-slot OTP input with auto-focus, caret animation. Premium aesthetic already matches project. |
| Device token persistence | `@capacitor/preferences` (already in `apps/mobile/package.json`) | Native key-value store persists across app restarts. Simple `get`/`set` API. Already a project dependency. |
| Phone number normalization | Custom utility (~15 lines) | No need for `libphonenumber-js` (250KB+). Simple regex: strip spaces/dashes/parens, ensure `+` prefix. E.164 format. |
| Rate limiting | In-memory `Map<string, { count, resetAt }>` | For dev, in-memory is sufficient. Twilio Verify has its own built-in rate limits in prod. No need for Redis. |
| Customer auth token | UUID v4 stored in `customers.deviceToken` | Opaque token, DB lookup on each request. No JWT complexity. Matches zero-friction approach. |

## Existing Code and Patterns

- **`packages/db/src/schema/chat.ts`** — S01 chat sessions have no `customerId` column (D062). S02 adds it as a nullable FK. The chat schema follows the standard pgTable pattern with uuid PK, FK references, and timestamp columns.
- **`packages/db/src/schema/appointments.ts`** — Currently has `customerName` (text, not null) and `customerPhone` (text, nullable) but no `customerId` FK. S02 adds `customerId` as nullable UUID FK to maintain backward compatibility with M01 seed data and existing appointments.
- **`packages/db/src/tenant.ts`** — `tenantDb()` wrapper provides `query()`, `insert()`, `update()`, `delete()` with automatic tenant scoping. All new customer/auth operations must use this pattern.
- **`apps/web/src/lib/server/api/utils.ts`** — `requireTenantId()`, `validateBody()`, `validateUuid()` tuple pattern. New `/api/auth/*` endpoints follow the same linear sequence: tenant → params → body → service call → response.
- **`apps/mobile/src/lib/api.ts`** — `mobileFetch()` injects `x-tenant-id` header. S02 adds auth token injection (`Authorization: Bearer <token>` or custom `x-device-token` header). `mobileFetchJSON()` and `mobileFetchStream()` inherit the header.
- **`apps/mobile/src/lib/tenant-context.ts`** — Uses Svelte `setContext`/`getContext`. S02 adds a similar `CustomerContext` for auth state propagation (customer info + token).
- **`apps/web/src/lib/server/ai/system-prompt.ts`** — `buildSystemPrompt(tenantName, currentDate, locale)`. S02 extends this with a 4th parameter for customer context (preferences, name) to enable "Wie beim letzten Mal?" suggestions.
- **`apps/web/src/lib/server/ai/tools.ts`** — `handleCreateAppointment()` currently takes `customerName`/`customerPhone` from AI args. S02 should auto-populate these from the authenticated customer + add `customerId` to the appointment.
- **`apps/web/src/routes/api/chat/+server.ts`** — Currently requires `x-tenant-id` but no auth. S02 adds optional customer auth: if device token present, load customer and enrich AI context. Anonymous chat still works (backward compat with S01).
- **`apps/web/src/hooks.server.ts`** — CORS middleware allows `content-type, x-tenant-id` headers. S02 must add `x-device-token` (or `authorization`) to `Access-Control-Allow-Headers`. Also, only `GET, POST, OPTIONS` methods are allowed — sufficient for S02 (all auth endpoints use POST), but S03 will need DELETE added.
- **`apps/mobile/src/routes/+layout.svelte`** — Root layout sets tenant context and shows error state. S02 adds auth gate: if no device token, show OTP verification; else show chat.
- **`apps/mobile/src/routes/+layout.ts`** — Load function resolves tenant. S02 extends this to also load stored device token from `@capacitor/preferences` and attempt customer profile fetch via `/api/auth/me`.
- **`apps/web/src/lib/validation/schemas.ts`** — Uses zod4 syntax (`z.uuid()`, `z.int()`, `z.email()`). New auth schemas go here or in a new `auth-schemas.ts` file.

## Constraints

- **Twilio Verify requires 3 env vars** — `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SERVICE_SID`. These are server-side only (`apps/web/.env`). The Service SID is created in the Twilio console under Verify > Services.
- **Dev-mode OTP bypass (D055)** — When `NODE_ENV !== 'production'`, code `000000` always succeeds without Twilio API call. The `request-otp` endpoint should still respond normally (just skip the Twilio call). This means development doesn't require Twilio credentials at all.
- **No `otp_codes` table needed** — Twilio Verify manages OTP state (creation, expiry, attempts). In dev mode, the bypass is stateless. Rate limiting uses in-memory state (acceptable for single-server dev/initial launch).
- **Phone number format: E.164 (D056)** — All phones must be normalized before storage and comparison. Existing `customerPhone` values in appointments may not be E.164 — normalization should be applied when linking existing appointments to customers.
- **CORS header expansion** — Must add auth header (`x-device-token` or `authorization`) to `Access-Control-Allow-Headers` in `hooks.server.ts`. Without this, mobile app's preflight request fails for authenticated API calls.
- **Chat session → customer linking is retroactive** — S01 sessions are anonymous. When a customer authenticates, their existing session (identified by `sessionId` cookie or client state) should be linked by updating `customerId` on the chat session.
- **`appointments.customerId` is nullable** — All existing M01 appointments and S01 AI-created appointments have `customerId = null`. New authenticated bookings populate it. This is backward compatible.
- **`@capacitor/preferences` is string-only** — Values must be stringified. For the device token (a UUID string), this is trivial. For customer profile caching, JSON stringify/parse.
- **Mobile app is SPA (static adapter)** — No server routes in mobile. All auth logic goes through `/api/auth/*` endpoints on the web app.
- **Twilio Verify rate limits** — Twilio enforces 5 verification attempts per phone per service. Our custom rate limit (3 per 10 min per phone, per M002-RESEARCH) is stricter and applied before Twilio to avoid unnecessary API costs.

## Common Pitfalls

- **Forgetting to normalize phone before comparison** — `+49 151 1111111` and `+491511111111` must resolve to the same customer. Always call `normalizePhone()` before any DB lookup or insert. The normalization function should strip spaces, dashes, parentheses and ensure `+` prefix.
- **CORS preflight failure for auth headers** — The mobile app sends `x-device-token` header. If this isn't in `Access-Control-Allow-Headers`, the browser rejects the preflight and the request never reaches the server. Error appears as a generic network failure in the mobile app, not a clear CORS error.
- **Twilio API timeout blocking OTP request** — The `request-otp` endpoint calls Twilio, which can take 1-3 seconds. The mobile UI needs a loading state. Worse: if Twilio is down, the endpoint hangs. Set a 5-second timeout on the Twilio call and return a user-friendly error.
- **Device token leak between tenants** — A device token must be scoped to a specific tenant. If the mobile app later supports multiple tenants, the stored token must include tenant context. For now (D058, single tenant), a simple `deviceToken` key in Preferences is fine.
- **Not enriching AI context when customer is authenticated** — If the system prompt doesn't mention the customer's preferences, the AI won't suggest "the usual." The prompt enrichment must happen in the `/api/chat` endpoint based on the authenticated customer, not in the mobile app.
- **Overwriting existing customerPhone format in appointments** — Don't retroactively update `customerPhone` on old appointments to E.164. Just normalize on read when linking. The `customerId` FK is the reliable link.
- **Sending Twilio API calls in dev mode** — The dev bypass (D055) must be checked BEFORE calling Twilio. If the environment check is after the Twilio call, developers without Twilio credentials will get errors.
- **Race condition in customer creation** — Two OTP verifications for the same phone could create duplicate customers. Use a unique index on `(tenant_id, phone)` and handle the conflict with `ON CONFLICT DO UPDATE` (upsert).
- **Preference extraction from zero appointments** — A brand-new customer has no history. The preference enrichment must gracefully handle the empty case — no preferences in the system prompt, no "Wie beim letzten Mal?" suggestion.

## Open Risks

- **Phone normalization edge cases** — International phone numbers have complex formats. The simple strip-and-prefix approach handles most European numbers but may fail for some international formats (e.g., numbers with country-specific formatting conventions). For a German salon's customer base, this is low risk.
- **Twilio Verify service creation** — The Verify Service SID must be created manually in the Twilio console. There's no API to auto-create it during setup. This is a one-time setup step that could confuse developers. Document it clearly.
- **Customer impersonation via device token theft** — If someone extracts the device token from a device (root access, backup extraction), they can impersonate the customer. This is acceptable for a salon booking app (low-value data) but should be noted. The token can be revoked by clearing the `deviceToken` column.
- **In-memory rate limiting resets on server restart** — The rate limiter state is lost when the web app restarts. In dev this is fine. In production, this means an attacker could trigger server restarts to bypass rate limits. For launch volume this is acceptable; Redis-backed rate limiting can be added later.
- **Preference staleness** — Using last 3 appointments means a customer who changed stylists 4 appointments ago still gets their old preference. The "last 3" window is a reasonable heuristic but won't handle all cases. Start simple, tune later.

## Skills Discovered

| Technology | Skill | Status |
|------------|-------|--------|
| Twilio | `sickn33/antigravity-awesome-skills@twilio-communications` (366 installs) | available — covers Twilio communications patterns |
| Capacitor | `cap-go/capacitor-skills@capacitor-plugins` (130 installs) | available — covers Preferences and other native plugins |
| Capacitor | `cap-go/capacitor-skills@capacitor-best-practices` (296 installs) | available — general Capacitor patterns |
| Drizzle ORM | `bobmatnyc/claude-mpm-skills@drizzle-orm` (1.7K installs) | available — schema patterns, may help with migrations |
| Frontend design | `frontend-design` | installed — useful for OTP verification screen UI |

**Recommendation:** `sickn33/antigravity-awesome-skills@twilio-communications` is the most relevant for the Twilio Verify integration. `cap-go/capacitor-skills@capacitor-plugins` could help with Preferences patterns. The others have limited incremental value given existing codebase patterns.

## Sources

- Twilio Verify API: `client.verify.v2.services(SID).verifications.create({ channel: 'sms', to: phone })` to send OTP, `.verificationChecks.create({ to: phone, code })` to verify. Status returns `'approved'` on success. (source: [Twilio Verify API docs](https://www.twilio.com/docs/verify/api))
- Twilio Node SDK requires `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` env vars. ESM import: `import twilio from 'twilio'`. Error handling via `RestException` class. (source: [twilio-node README](https://github.com/twilio/twilio-node))
- `@capacitor/preferences`: `Preferences.set({ key, value })`, `Preferences.get({ key })` returns `{ value }` (string or null), `Preferences.remove({ key })`. Persists via iOS UserDefaults / Android SharedPreferences. (source: [Capacitor Preferences plugin docs](https://github.com/ionic-team/capacitor-plugins/blob/main/preferences/README.md))
- Existing M001 codebase patterns: tenant-scoped queries via `tenantDb()`, API route tuple pattern, CORS middleware, validation schemas (source: local codebase exploration)
- S01 chat infrastructure: anonymous sessions, streaming protocol, `mobileFetch` wrapper, tenant context (source: S01 task summaries T01-T07)
