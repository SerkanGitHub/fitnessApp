# M002: Conversational AI & Customer App — Research

**Date:** 2026-03-12

## Summary

M002 introduces four major capabilities on top of M001's booking engine: (1) a conversational AI chat powered by OpenAI function calling, (2) phone-number identity with OTP verification, (3) customer preference memory, and (4) a visual calendar fallback. The mobile app at `apps/mobile/` is a SvelteKit SPA wrapped in Capacitor 8 — all API calls must go to the web app's server routes. There is no customer data model yet — appointments reference customers only by `customerName` and `customerPhone` strings, so a proper `customers` table is the first schema extension needed.

The primary recommendation is to **prove the AI conversation loop end-to-end first** (chat UI → OpenAI function calling → booking API → confirmation) before adding identity, preferences, or calendar fallback. The AI integration is the highest-risk, highest-value slice. If function calling doesn't reliably translate natural language to structured booking actions, nothing else matters. The second-highest risk is OTP delivery — it requires an external SMS provider with real cost and deliverability concerns, so it should be isolated into its own slice with a dev-mode bypass.

The existing M001 APIs are well-structured for consumption: `GET /api/availability`, `POST /api/appointments`, `POST /api/appointments/[id]/reschedule`, `DELETE /api/appointments/[id]` (cancel), `GET /api/services`, `GET /api/staff`. The OpenAI integration should live in `apps/web/src/lib/server/ai/` as a new server-side module that wraps the Chat Completions API with function calling, sends tool definitions matching these existing endpoints, and executes the resulting function calls against the service layer directly (not via HTTP). The mobile app sends chat messages to a new `/api/chat` endpoint and receives streamed responses.

## Recommendation

**Slice ordering: AI chat loop → customer identity + preferences → conversational modifications → visual calendar fallback.**

1. **S01: AI Chat Core** — Build the chat UI in mobile, the `/api/chat` endpoint, OpenAI function calling integration with tool definitions for booking. Prove the full loop: user says "I need a haircut Thursday" → AI calls `check_availability` → finds slots → calls `create_appointment` → user gets confirmation. This is the make-or-break slice.

2. **S02: Customer Identity & Preferences** — Add `customers` table, OTP verification flow, device token storage, preference memory (preferred stylist, usual service). This enables "the usual?" for returning customers.

3. **S03: Conversational Reschedule & Cancel** — Extend the AI tools to support appointment lookup, rescheduling, and cancellation through conversation. Depends on customer identity to find "my appointments."

4. **S04: Visual Calendar Fallback** — When the AI can't resolve a booking conversationally (complex constraints, user preference), offer an interactive calendar slot picker. Uses existing `GET /api/availability` and the shadcn calendar component.

## Don't Hand-Roll

| Problem | Existing Solution | Why Use It |
|---------|------------------|------------|
| OpenAI function calling with type-safe schemas | `openai` npm + `zodFunction()` helper | Auto-parses tool call arguments via Zod; matches project's zod4 convention; avoids manual JSON schema authoring and runtime parsing |
| OTP input UI | `input-otp` component already in `packages/ui/` | shadcn-svelte OTP input is already installed; matches premium aesthetic |
| Calendar date display | `calendar` and `range-calendar` components in `packages/ui/` | Already installed; bits-ui Calendar with `@internationalized/date` is proven in M001's appointment calendar |
| Chat message streaming | OpenAI SDK streaming + `ReadableStream` | SDK handles SSE parsing, backpressure, and error recovery; don't hand-roll stream parsing |
| SMS OTP delivery | Twilio Verify API | Purpose-built for OTP; handles delivery, retry, rate limiting, and code verification server-side; avoid building your own OTP state machine |
| Chat UI layout | Custom with shadcn primitives (`Card`, `Avatar`, `Skeleton`, `ScrollArea`) | No suitable Svelte 5 chat UI library exists; compose from existing components for full control over premium aesthetic |
| Conversation state management | Server-side message array per session | OpenAI Chat Completions API is stateless; store conversation history server-side keyed by session, send relevant window per request |
| Device token storage | `@capacitor/preferences` (already in deps) | Key-value storage that persists across app restarts; already a project dependency |

## Existing Code and Patterns

- `apps/web/src/lib/server/appointments/index.ts` — Full booking engine: `createAppointment()`, `rescheduleAppointment()`, `cancelAppointment()`, `getAppointments()`. The AI layer should call these directly, not via HTTP.
- `apps/web/src/lib/server/scheduling/index.ts` — `getAvailableSlots(db, tenantId, date, serviceId?, staffId?)` returns `{ staffId, startTime, endTime }[]`. This is what the AI's `check_availability` tool will call.
- `apps/web/src/lib/server/services/index.ts` — `getServices(db, tenantId)` lists services. AI needs this to resolve "haircut" → service ID.
- `apps/web/src/lib/server/staff/index.ts` — `getStaff(db, tenantId)`, `getStaffForService()`. AI uses this for "I want Anna" → staff ID.
- `apps/web/src/lib/server/api/utils.ts` — `requireTenantId()`, `validateBody()` tuple pattern. New `/api/chat` endpoint should follow the same pattern.
- `apps/web/src/lib/admin/api.ts` — `adminFetch()` wrapper injects `x-tenant-id`. Mobile app needs an analogous `mobileFetch()` wrapper that injects tenant ID + customer auth token.
- `packages/db/src/schema/appointments.ts` — Appointments have `customerName` (text, required) and `customerPhone` (text, nullable). No customer entity yet.
- `packages/db/src/tenant.ts` — `tenantDb()` wrapper for all tenant-scoped queries. New `customers` table must follow the same pattern.
- `apps/mobile/src/routes/+layout.ts` — `ssr: false` already set. SPA mode confirmed.
- `apps/mobile/capacitor.config.ts` — Needs `appId` and `appName` update from placeholders (`com.example.myapp` → `com.cuttime.app`).
- `packages/ui/src/components/ui/input-otp/` — OTP input component ready to use.
- `packages/ui/src/components/ui/calendar/` — Calendar component ready for fallback view.
- `packages/ui/src/components/ui/scroll-area/` — Needed for chat message scrolling.
- `packages/ui/src/components/ui/avatar/` — For chat message avatars (AI vs customer).
- `packages/ui/src/components/ui/skeleton/` — For loading states during AI response.
- `packages/ui/src/components/ui/drawer/` — For mobile-native bottom sheet interactions.

## Constraints

- **Mobile app is SPA (static adapter)** — no server routes in `apps/mobile/`. All API calls go to `apps/web/` server routes. Need a configurable API base URL (dev: `http://localhost:5174`, prod: actual domain).
- **No iOS/Android project scaffolded yet** — `ios/` and `android/` directories don't exist. Need `npx cap add ios` / `npx cap add android` before device testing.
- **Tenant ID injection** — Currently via `x-tenant-id` header (D014). Mobile app needs to know which tenant it belongs to. For single-tenant launch, hardcode `salon-bella` slug resolution (same as admin). For multi-tenant, the app needs a tenant selector or deep-link scoping.
- **No customer auth mechanism** — M001 has no auth at all (D010). M002 must add customer authentication via phone/OTP without adding admin auth (that's M003). These are separate auth flows.
- **OpenAI API key required** — Must be server-side only. Never expose to mobile client. All AI processing happens in `apps/web` server routes.
- **Mobile app i18n base locale mismatch** — `apps/mobile/project.inlang/settings.json` has `baseLocale: "en"` but the project convention (AGENTS.md) says `de`. The web app also has `baseLocale: "en"`. Need to decide: follow AGENTS.md convention or align with what's already deployed. Both apps currently have only 2 keys each.
- **Zod version** — Project uses zod4 (`z.uuid()`, `z.int()`, `z.email()`). OpenAI's `zodFunction()` helper currently imports from `zod/v3`. Need to verify compatibility or use `zod-to-json-schema` bridge.
- **Chat message persistence** — Conversation history must be stored server-side. In-memory won't survive server restarts. Need a `chat_sessions` + `chat_messages` table or a simpler approach for dev (in-memory is fine initially, persist in a later task).
- **Streaming responses** — The AI response should stream to the mobile client for perceived performance. SvelteKit supports `ReadableStream` responses.

## Common Pitfalls

- **Sending entire conversation history to OpenAI every turn** — Token costs explode and you hit context limits. Implement a sliding window (last N messages + system prompt + tool results) with optional summarization of older context. Start with a 20-message window.
- **Letting the AI hallucinate appointment details** — The AI must NOT invent slot times, staff names, or service IDs. Every booking parameter must come from a tool call result (availability check, service list, staff list). The system prompt must explicitly forbid making up data.
- **Free-form date parsing in AI responses** — "Thursday afternoon" is ambiguous. The AI should resolve relative dates server-side before calling tools (e.g., determine which Thursday based on current date). Use a deterministic date resolver, not the AI's interpretation.
- **OTP rate limiting absent** — Without rate limiting, SMS costs can explode from abuse. Implement per-phone rate limits (max 3 OTPs per 10 minutes) server-side before integrating the SMS provider.
- **Mobile app CORS issues** — The SPA runs on a different origin than the API in dev. Capacitor's native HTTP plugin or proper CORS headers on the web app are both valid solutions. In production, Capacitor loads from `capacitor://` origin.
- **Blocking on SMS provider for development** — OTP verification requires Twilio or similar. Don't block S01 (AI chat) on SMS integration. Use a dev-bypass (hardcoded OTP like `000000`) until S02.
- **Not handling OpenAI API errors gracefully** — Rate limits (429), timeouts, and model errors happen. The chat must show a user-friendly error and allow retry, not crash silently.
- **Forgetting buffer time in AI-triggered bookings** — The existing `createAppointment` requires `bufferMinutes`. The AI tool definition must include this (or default it from tenant config).
- **Customer phone number format inconsistency** — Existing appointments have phone numbers in various formats (`+49 151 1111111`, `+491234567`). Need a phone normalization function (E.164 format) before using phone as identity key.

## Open Risks

- **OpenAI function calling reliability for German input** — The system prompt will be multilingual, but function calling accuracy in German has not been tested. May need model-specific tuning (gpt-4o handles German well, but cheaper models may not).
- **Zod v4 ↔ OpenAI `zodFunction()` compatibility** — The OpenAI Node SDK's `zodFunction()` imports from `zod/v3`. The project uses zod v4. Need to verify if `zodFunction()` works with zod4 schemas or if a compatibility shim is needed. Worst case: define tool JSON schemas manually instead of using `zodFunction()`.
- **Conversation latency** — OpenAI API round-trip is 500ms-3s depending on model and load. Multi-tool conversations (check availability → book) require sequential API calls. Total latency for a booking could be 3-8 seconds. Streaming mitigates perceived latency for text, but tool execution is blocking.
- **SMS provider cost** — Twilio Verify is ~$0.05/verification. For a salon with 100 new customers/month, this is $5/month. But abuse without rate limiting could be expensive.
- **Preference memory scope** — How much history to consider? Last 5 appointments? All time? Staleness of preferences (customer may have changed stylists). Start simple: last 3 appointments, most-used service and staff.
- **Offline behavior** — The chat is useless offline (requires OpenAI API). Need graceful degradation: show cached appointment data, queue actions for when connectivity returns. This is complex and may be better deferred to M003.

## Candidate Requirements (Advisory)

These surfaced during research and may warrant being added to REQUIREMENTS.md or explicitly scoped out:

- **CR-A: API base URL configuration for mobile app** — Mobile SPA needs a configurable API endpoint. Not in current requirements. Table stakes for the architecture to work.
- **CR-B: Phone number normalization (E.164)** — Implied by R002 but not explicit. Without normalization, the same customer with `+49 151 1111111` and `+491511111111` would be two different identities.
- **CR-C: OTP rate limiting** — Implied by R024 but not explicit. Security and cost concern.
- **CR-D: Chat session persistence** — Not in requirements. Conversation history needs to survive across app sessions (customer closes and reopens app). Could be stored server-side keyed by customer ID.
- **CR-E: Conversation context window management** — Not in requirements. Directly affects AI quality and token costs. Technical necessity, not user-facing.
- **CR-F: AI error recovery UX** — Not in requirements. What happens when OpenAI API is down? Customer needs a fallback path (visual calendar directly, or retry).
- **CR-G: Tenant scoping for mobile app** — M001 uses `x-tenant-id` header. Mobile app needs to know its tenant. For single-studio launch, this is trivial; for multi-tenant, needs tenant discovery/selection UI.
- **CR-H: Offline appointment viewing** — Partially implied by "work offline-gracefully" in M002-CONTEXT. Show cached appointment data when offline. Queue modifications for sync when back online.

## Schema Extensions Needed

The current `appointments` table references customers by name/phone strings. M002 needs:

1. **`customers` table** — `id`, `tenantId`, `phone` (unique per tenant, E.164), `name`, `deviceToken`, `preferredStaffId`, `preferredServiceId`, `locale`, `createdAt`, `updatedAt`.
2. **`otp_codes` table** — `id`, `tenantId`, `phone`, `code`, `expiresAt`, `verified`, `createdAt`. Short-lived rows for verification flow.
3. **`chat_sessions` table** — `id`, `tenantId`, `customerId`, `status` (active/archived), `createdAt`, `updatedAt`.
4. **`chat_messages` table** — `id`, `sessionId`, `role` (user/assistant/system/tool), `content`, `toolCalls` (jsonb), `toolResults` (jsonb), `createdAt`.
5. **`appointments.customerId`** column — FK to `customers` table. Nullable initially (backward compat with M001 data). New bookings via AI will populate both `customerId` and `customerName`/`customerPhone`.

## Skills Discovered

| Technology | Skill | Status |
|------------|-------|--------|
| OpenAI | `openai/skills@openai-docs` (387 installs) | available — useful for API docs reference during AI integration |
| Capacitor | `cap-go/capacitor-skills@capacitor-best-practices` (296 installs) | available — may help with native plugin patterns |
| Capacitor | `cap-go/capacitor-skills@capacitor-plugins` (129 installs) | available — relevant for preferences, haptics usage |
| SvelteKit | `spences10/svelte-skills-kit@sveltekit-structure` (268 installs) | available — general SvelteKit patterns, already well-established in codebase |
| Frontend design | `frontend-design` | installed — useful for chat UI premium aesthetic |

**Recommendation:** `openai/skills@openai-docs` is the most valuable for M002 — direct OpenAI API reference during function calling implementation. `cap-go/capacitor-skills@capacitor-best-practices` is nice-to-have. The others overlap with knowledge already embedded in the codebase patterns.

## Sources

- OpenAI Node SDK `zodFunction()` helper for auto-parsing function tool calls with Zod schemas (source: [openai-node helpers.md](https://github.com/openai/openai-node/blob/master/helpers.md))
- OpenAI Chat Completions API with function calling: tools array, tool_choice, multi-turn conversation management (source: [OpenAI API Docs](https://developers.openai.com/api/docs/guides/function-calling))
- OpenAI Chat Completions streaming and multi-turn conversation state management (source: [OpenAI API Docs](https://developers.openai.com/api/docs/guides/conversation-state))
- Existing M001 codebase: scheduling engine, appointment CRUD, service/staff APIs, tenant isolation patterns (source: local codebase exploration)
- shadcn-svelte component inventory: `input-otp`, `calendar`, `scroll-area`, `avatar`, `skeleton`, `drawer`, `card` (source: `packages/ui/src/components/ui/`)
- Capacitor 8 plugin ecosystem: `@capacitor/preferences` for device token storage, `@capacitor/haptics` for feedback (source: `apps/mobile/package.json`)
