# S01: AI Chat Booking — End-to-End — Research

**Date:** 2026-03-12

## Summary

S01 proves the core value proposition: a customer types "Haarschnitt Donnerstag Nachmittag" and gets a real booking confirmed through conversational AI. This is the highest-risk slice in M002 — if OpenAI function calling can't reliably translate natural language into structured booking actions, nothing else matters. The slice spans three domains: (1) server-side AI integration with OpenAI function calling that executes directly against the M001 service layer, (2) a new `/api/chat` streaming endpoint, and (3) a chat UI in the mobile app that communicates with the web API via a `mobileFetch()` wrapper.

The primary technical risk — zod v4 ↔ OpenAI SDK compatibility — is **retired by research**: zod v4.3.6 includes a `zod/v3` compatibility export, and the OpenAI SDK's `zodFunction()` imports from `zod/v3`. Verified locally: `require('zod/v3')` resolves correctly. This means `zodFunction()` can be used directly with zod v3-compatible schemas defined specifically for tool definitions, while the rest of the codebase continues using zod v4 syntax.

The approach is: build the AI module in `apps/web/src/lib/server/ai/` with tool definitions for `check_availability`, `list_services`, `list_staff`, and `create_appointment`. The tool executor calls M001 service layer functions directly (D051). The `/api/chat` endpoint accepts `{ message, sessionId?, locale? }`, manages conversation state in new `chat_sessions` + `chat_messages` DB tables, and returns a streaming response (D052) with text chunks and structured tool results. The mobile app renders this in a chat UI composed from existing shadcn-svelte primitives (Card, Avatar, ScrollArea, Skeleton). Capacitor scaffolding (`npx cap add ios`) and CORS handling on the web app are prerequisites for proving the full mobile → API → AI → booking flow.

## Requirements Covered

| ID | Requirement | How S01 addresses it |
|----|-------------|---------------------|
| R001 | Conversational AI Booking via Chat | **Primary owner.** Full flow: chat input → AI interpretation → function calling → booking confirmed. |
| R019 | Multilingual AI Chat | System prompt instructs AI to detect language from input and respond in kind. Tested with German and English. |
| R023 | OpenAI Integration (Function Calling) | **Primary owner.** `zodFunction()` tool definitions, `runTools`/streaming for multi-turn conversation. |
| R021 | Premium / Modern UI Aesthetic | **Supporting.** Chat UI composed from shadcn-svelte primitives with premium feel. |
| R011 | Stylist Suggestion Based on History | **Supporting.** Tool definitions include staff listing; personalized suggestion deferred to S02 when customer identity exists. |

## Recommendation

**Use `client.chat.completions.runTools()` with streaming for the AI conversation loop.** This is the OpenAI SDK's purpose-built helper for multi-turn function calling — it automatically executes tool functions, feeds results back to the model, and loops until the model produces a final response. Combined with streaming, it handles the entire conversation turn lifecycle.

**For tool parameter schemas, use `zod/v3`-compatible schemas specifically for OpenAI tool definitions.** The OpenAI SDK's `zodFunction()` imports `z from 'zod/v3'`. Define a separate small file (`apps/web/src/lib/server/ai/tool-schemas.ts`) that imports from `zod/v3` and defines the tool parameter schemas. This avoids mixing zod v3 and v4 syntax in the same files. The rest of the codebase stays on zod v4.

**For streaming to the mobile client, use SvelteKit's `ReadableStream` response** with a custom SSE-like protocol: each line is a JSON object with a `type` field (`text`, `tool_call`, `tool_result`, `error`, `done`). The mobile client parses these incrementally as they arrive. This is simpler and more debuggable than raw SSE.

**For chat persistence, use DB tables from the start** (not in-memory). The conversation history is needed for context window management (D053: 20-message sliding window) and for S02 to link sessions to customer identity. Two new tables: `chat_sessions` and `chat_messages`.

## Don't Hand-Roll

| Problem | Existing Solution | Why Use It |
|---------|------------------|------------|
| OpenAI function calling with auto tool execution | `openai` SDK `runTools()` helper | Handles tool call → function execution → result feedback loop automatically; supports streaming; avoids manual multi-turn orchestration |
| Tool parameter schema → JSON Schema conversion | `zodFunction()` from `openai/helpers/zod` | Auto-converts zod schemas to JSON Schema for tool definitions; auto-parses `parsed_arguments`; uses `zod/v3` compat layer |
| Chat message streaming to client | `ReadableStream` + `TextEncoder` in SvelteKit route | Native Web Streams API; SvelteKit supports returning `new Response(stream)` from server routes; no SSE library needed |
| Chat UI layout | shadcn-svelte `Card`, `Avatar`, `ScrollArea`, `Skeleton` | All already installed in `packages/ui/`; no Svelte 5 chat library exists worth using; full control over premium aesthetic |
| Date resolution ("Thursday" → actual date) | Server-side deterministic resolver | Do NOT let the AI pick dates. Compute "next Thursday" server-side from `new Date()` before passing to tools. Avoids hallucinated dates. |
| Mobile → API communication | Custom `mobileFetch()` wrapper (analogous to `adminFetch()`) | Injects `x-tenant-id`, configurable base URL, handles streaming responses. Follows established pattern from M001. |

## Existing Code and Patterns

### Service Layer (AI tool targets)
- `apps/web/src/lib/server/scheduling/index.ts` — `getAvailableSlots(db, tenantId, date, serviceId?, staffId?)` returns `{ staffId, startTime, endTime }[]`. This is the primary tool for the AI's `check_availability` function. Already handles studio hours, holidays, shifts, and existing bookings.
- `apps/web/src/lib/server/appointments/index.ts` — `createAppointment(db, tenantId, input)` with full validation (service active, staff active, capability check, availability check, advisory lock concurrency). Returns created appointment row. The AI's `create_appointment` tool calls this directly.
- `apps/web/src/lib/server/services/index.ts` — `getServices(db, tenantId)` lists active services with name, duration, price. The AI's `list_services` tool calls this.
- `apps/web/src/lib/server/staff/index.ts` — `getStaff(db, tenantId)` lists active staff. `getStaffForService(db, tenantId, serviceId)` filters by capability. The AI's `list_staff` tool calls these.

### API Patterns
- `apps/web/src/lib/server/api/utils.ts` — `requireTenantId()`, `validateBody()`, `validateUuid()` return `[value, null] | [null, Response]` tuples for clean early-return. New `/api/chat` endpoint follows the same pattern.
- `apps/web/src/hooks.server.ts` — Extracts tenant ID from `x-tenant-id` header. Mobile app must send this header.
- Response envelope: `{ data: T }` for success, `{ error: string }` for failure (D021). The chat endpoint is different — it streams, so no JSON envelope. But error responses before streaming starts should follow the envelope.

### Admin Fetch Pattern (template for mobileFetch)
- `apps/web/src/lib/admin/api.ts` — `adminFetch(path, tenantId, options)` wraps `fetch()` to inject `x-tenant-id` header and `Content-Type: application/json`. `mobileFetch()` will follow the same pattern but with a configurable base URL (`PUBLIC_API_BASE_URL`) since the mobile SPA runs on a different origin.

### Mobile App
- `apps/mobile/src/routes/+layout.ts` — `export const ssr = false;` confirms SPA mode. No server routes possible.
- `apps/mobile/svelte.config.js` — Uses `@sveltejs/adapter-static` with `fallback: 'index.html'` and `bundleStrategy: 'single'`.
- `apps/mobile/capacitor.config.ts` — Placeholder values: `appId: 'com.example.myapp'`, `appName: 'My App'`. Needs update to `com.cuttime.app` / `CUTTIME`.
- `apps/mobile/src/routes/+layout.svelte` — Minimal: `ModeWatcher` + slot. Good place to add chat layout wrapper.
- No `ios/` or `android/` directories exist yet — need `npx cap add ios` and/or `npx cap add android`.

### DB Schema Extension Points
- `packages/db/src/schema/index.ts` — Barrel export for all tables and relations. New tables (`chat_sessions`, `chat_messages`) must be added here.
- `packages/db/src/schema/relations.ts` — Centralized relation definitions (D017). New relations go here.
- `packages/db/drizzle.config.ts` — Points to `./src/schema/index.ts`. Schema changes picked up automatically by `drizzle-kit push`.

### i18n
- `apps/mobile/messages/de.json` — Only 2 keys (`app_title`, `app_description`). Chat UI strings will be ~20-30 new keys.
- `apps/mobile/project.inlang/settings.json` — `baseLocale: "en"`, `locales: ["en", "de"]`. Per AGENTS.md, base should be `de`. Only 2 keys exist, so switching is trivial. Also need to add `es`, `fr`, `it` locale files.
- Web app also has `baseLocale: "en"` with 159 keys. Changing web app's base locale is risky (159 keys). Mobile app's 2 keys are safe to remap.

### UI Components Available
All in `packages/ui/src/components/ui/`: `avatar`, `card`, `scroll-area`, `skeleton`, `badge`, `button`, `input`, `textarea`, `separator`, `spinner`, `drawer`, `dialog`, `tooltip` — all needed for chat UI. `input-otp` and `calendar` ready for S02/S04.

## Constraints

- **Mobile app is SPA (static adapter)** — No server routes. All API calls go to `apps/web/` server routes. The `mobileFetch()` wrapper must use an absolute URL with configurable base.
- **No CORS handling exists** — The web app has no CORS headers. The mobile app (via Capacitor) loads from `capacitor://localhost` on iOS and `http://localhost` on Android. In dev, the SPA runs on a different Vite port. CORS headers must be added to `hooks.server.ts` for the `/api/` routes, or use Capacitor's `CapacitorHttp` plugin which bypasses CORS.
- **OpenAI API key must be server-side only** — The key lives in `apps/web/.env` (or root `.env`). Never exposed to mobile client. All AI processing happens in web server routes.
- **Zod v3/v4 dual usage** — Tool schemas for OpenAI must use `zod/v3` import (what `zodFunction()` expects). Keep these in a dedicated file to avoid confusion. The rest of the codebase uses zod v4.
- **147 existing tests must pass** — All in `packages/db/src/__tests__/`. Schema extensions (new tables) must not break existing table exports or relations.
- **Tenant ID injection** — Mobile app hardcodes `salon-bella` slug resolution (D058), same as admin. Resolved to UUID via `GET /api/tenants/by-slug/salon-bella`.
- **`CreateAppointmentInput` requires `customerName` (required) and `customerPhone` (optional)** — The AI must collect the customer's name before booking. In S01 (no customer identity), the AI asks for the name. In S02+, it comes from the customer profile.
- **Streaming response parsing on client** — The mobile app must handle `ReadableStream` responses. Standard `fetch()` supports this. Need to parse the stream incrementally (line-by-line JSON objects).

## Common Pitfalls

- **Letting the AI hallucinate dates** — "Thursday afternoon" is ambiguous. The AI must NOT invent specific dates. The system prompt must instruct: resolve relative dates by calling `check_availability` with the computed date. Server-side date resolution (what is "next Thursday"?) must be deterministic, using the server's current date.
- **Not handling multi-tool sequential calls** — A typical booking requires: `list_services` → `check_availability` → `create_appointment`. The AI may need 2-3 tool calls in a single turn. `runTools()` handles this loop automatically, but the streaming protocol must convey intermediate tool calls to the client for UI feedback (e.g., "Checking availability...").
- **Sending entire conversation history to OpenAI** — Token costs explode. Implement 20-message sliding window (D053) from the start. Trim older messages before sending to API.
- **CORS blocking mobile → web API calls in dev** — Capacitor's WebView uses a different origin. Add CORS middleware to `hooks.server.ts` for `/api/*` routes. Alternatively, use `@capacitor/core`'s `CapacitorHttp` for native HTTP (bypasses CORS entirely), but this changes the fetch pattern significantly.
- **Missing `bufferMinutes` in AI-triggered bookings** — `createAppointment()` defaults to 0 buffer if not provided. The AI tool should either pass a tenant-configurable default (e.g., 15 minutes) or 0. Decide and document in tool definition.
- **Streaming response error handling** — If OpenAI returns a 429 (rate limit) or 500 mid-stream, the client must handle partial responses gracefully. Send an `{ type: 'error', message: '...' }` event and allow retry.
- **Mobile app base URL not configurable** — Must use `PUBLIC_API_BASE_URL` env var (SvelteKit public env). For dev: `http://localhost:5174`. For Capacitor build: the actual server URL. This must be set before `pnpm build` in the mobile app.
- **i18n base locale mismatch** — Mobile app has `baseLocale: "en"` but AGENTS.md says `de`. With only 2 keys, switching is trivial but must be done explicitly. Must also add `es`, `fr`, `it` locale configurations.

## Open Risks

- **OpenAI function calling reliability for German input** — The system prompt must be multilingual. GPT-4o handles German well, but accuracy of mapping "Herrenschnitt" → service lookup, "Donnerstag Nachmittag" → date+time resolution has not been tested. Mitigated by: the AI calls tools to look up real data, never invents service names or times.
- **Conversation latency** — Each OpenAI API call takes 500ms-3s. A booking conversation with 2-3 tool calls means 1.5-9s total latency per turn. Streaming mitigates perceived latency for text, but tool execution is blocking (the client sees "thinking..." while tools run). The `runTools()` helper with streaming shows text incrementally between tool calls, which helps.
- **CORS strategy decision** — Two valid approaches: (a) add CORS headers in `hooks.server.ts` for `/api/*`, or (b) use `CapacitorHttp` native plugin. Option (a) is simpler and works in browser dev mode too. Option (b) avoids CORS entirely but requires a different fetch API on native. Recommend (a) for simplicity — CORS headers are needed anyway for the web app if other clients ever connect.
- **Streaming protocol design** — The client needs to distinguish between: AI text chunks, tool call notifications (for "Checking availability..." UI), tool results (for showing available slots), and final confirmation. A line-delimited JSON protocol (`{ type, data }`) is straightforward but must be designed before implementation.
- **Capacitor iOS/Android scaffolding** — Running `npx cap add ios` requires Xcode. `npx cap add android` requires Android Studio. The dev may not have both. For S01 proof, iOS simulator is sufficient (the roadmap says "proven on mobile via Capacitor").
- **OpenAI SDK version** — The `openai` npm package is not yet a dependency. Need to verify the latest version's `runTools()` + streaming + `zodFunction()` work together. The docs show these features exist, but they may have evolved between versions.

## Architecture Sketch

```
┌─────────────────────┐     POST /api/chat      ┌──────────────────────┐
│   Mobile App (SPA)  │ ──────────────────────►  │   Web App (Server)   │
│   apps/mobile/      │ ◄────── streaming ────── │   apps/web/          │
│                     │    { type, data } lines   │                      │
│  ┌───────────────┐  │                           │  ┌────────────────┐  │
│  │  Chat UI      │  │                           │  │ /api/chat      │  │
│  │  (Svelte 5)   │  │                           │  │ POST handler   │  │
│  └───────────────┘  │                           │  └───────┬────────┘  │
│  ┌───────────────┐  │                           │          │           │
│  │ mobileFetch() │  │                           │  ┌───────▼────────┐  │
│  │ (API wrapper) │  │                           │  │ AI Module      │  │
│  └───────────────┘  │                           │  │ - system prompt│  │
└─────────────────────┘                           │  │ - tool defs    │  │
                                                  │  │ - tool executor│  │
                                                  │  └───────┬────────┘  │
                                                  │          │           │
                                                  │  ┌───────▼────────┐  │
                                                  │  │ OpenAI SDK     │  │
                                                  │  │ runTools()     │  │
                                                  │  │ + streaming    │  │
                                                  │  └───────┬────────┘  │
                                                  │          │           │
                                                  │  ┌───────▼────────┐  │
                                                  │  │ Service Layer  │  │
                                                  │  │ (M001)         │  │
                                                  │  │ - scheduling   │  │
                                                  │  │ - appointments │  │
                                                  │  │ - services     │  │
                                                  │  │ - staff        │  │
                                                  │  └───────┬────────┘  │
                                                  │          │           │
                                                  │  ┌───────▼────────┐  │
                                                  │  │ PostgreSQL     │  │
                                                  │  │ + chat tables  │  │
                                                  │  └────────────────┘  │
                                                  └──────────────────────┘
```

## Streaming Protocol Design

Each line in the streaming response is a JSON object:

```
{ "type": "text", "content": "Gerne! " }
{ "type": "text", "content": "Ich schaue " }
{ "type": "text", "content": "nach verfügbaren Terminen..." }
{ "type": "tool_call", "name": "check_availability", "args": { "date": "2026-03-19", "serviceId": "..." } }
{ "type": "tool_result", "name": "check_availability", "result": { "slots": [...] } }
{ "type": "text", "content": "Am Donnerstag sind folgende Termine verfügbar: ..." }
{ "type": "done", "sessionId": "..." }
```

Error during stream:
```
{ "type": "error", "message": "AI service temporarily unavailable. Please try again." }
```

## Schema Extensions

Two new tables needed for S01:

### `chat_sessions`
| Column | Type | Notes |
|--------|------|-------|
| id | uuid PK | `defaultRandom()` |
| tenantId | uuid FK → tenants | Required, tenant-scoped |
| customerId | uuid FK → customers | Nullable (no customers table yet in S01; added in S02) |
| status | text | `'active'` \| `'archived'` |
| locale | text | Detected language, nullable |
| createdAt | timestamp with tz | `defaultNow()` |
| updatedAt | timestamp with tz | `defaultNow()` |

### `chat_messages`
| Column | Type | Notes |
|--------|------|-------|
| id | uuid PK | `defaultRandom()` |
| sessionId | uuid FK → chat_sessions | Required |
| tenantId | uuid FK → tenants | Required (for tenant isolation queries) |
| role | text | `'user'` \| `'assistant'` \| `'system'` \| `'tool'` |
| content | text | Message text, nullable (tool-only messages may have no text) |
| toolCalls | jsonb | Array of tool calls made by assistant, nullable |
| toolResults | jsonb | Tool execution results, nullable |
| createdAt | timestamp with tz | `defaultNow()` |

Note: `customerId` FK on `chat_sessions` references a table that doesn't exist yet in S01. Two options: (a) add the column as nullable with no FK constraint in S01, add FK in S02, or (b) omit the column in S01, add it in S02. **Recommend (b)** — cleaner schema evolution, no dangling nullable FK. S01 sessions are anonymous.

## AI Tool Definitions

Four tools for S01:

### `list_services`
- **Purpose:** List available services (name, duration, price)
- **Parameters:** none
- **Calls:** `getServices(db, tenantId)`
- **Returns:** `{ services: { id, name, description, durationMinutes, price }[] }`

### `list_staff`
- **Purpose:** List available staff, optionally filtered by service
- **Parameters:** `{ serviceId?: string }`
- **Calls:** `serviceId ? getStaffForService(db, tenantId, serviceId) : getStaff(db, tenantId)`
- **Returns:** `{ staff: { id, name }[] }`

### `check_availability`
- **Purpose:** Check available appointment slots for a date
- **Parameters:** `{ date: string (YYYY-MM-DD), serviceId?: string, staffId?: string }`
- **Calls:** `getAvailableSlots(db, tenantId, date, serviceId, staffId)`
- **Returns:** `{ date, slots: { staffId, staffName, startTime, endTime }[] }` (enriched with staff names for AI readability)

### `create_appointment`
- **Purpose:** Book an appointment
- **Parameters:** `{ staffId: string, serviceId: string, startTime: string (ISO), endTime: string (ISO), customerName: string, customerPhone?: string, bufferMinutes?: number }`
- **Calls:** `createAppointment(db, tenantId, input)`
- **Returns:** `{ appointment: { id, staffName, serviceName, startTime, endTime, status } }` (enriched for AI readability)

## System Prompt Design

Key elements:
1. **Role:** "You are CUTTIME, a friendly salon booking assistant for {tenantName}."
2. **Language:** "Detect the customer's language from their message and respond in the same language. You support German and English."
3. **Strict data rule (D059):** "NEVER invent appointment times, staff names, or service names. ALWAYS use tool calls to get real data. If you don't have the information, ask the customer or call the appropriate tool."
4. **Date handling:** "The current date is {today}. When the customer mentions relative dates (e.g., 'Thursday', 'next week'), resolve them to specific YYYY-MM-DD dates before calling check_availability."
5. **Conversation flow:** "Guide the customer through: (1) What service do they need? (2) Any staff preference? (3) When? (4) Confirm and book."
6. **Context:** Include the current date/time, tenant name, and (later in S02) customer preferences.

## Skills Discovered

| Technology | Skill | Status |
|------------|-------|--------|
| OpenAI | `openai/skills@openai-docs` (387 installs) | available — directly relevant for function calling API patterns |
| Capacitor | `cap-go/capacitor-skills@capacitor-best-practices` (296 installs) | available — useful for native HTTP, preferences, and platform patterns |
| Capacitor | `cap-go/capacitor-skills@capacitor-plugins` (129 installs) | available — relevant for preferences plugin usage |
| SvelteKit | `spences10/svelte-skills-kit@sveltekit-structure` (268 installs) | available — general patterns, already well-established in codebase |
| Frontend Design | `frontend-design` | installed — useful for chat UI premium aesthetic |

**Recommendation:** `openai/skills@openai-docs` is the highest value — direct reference for function calling patterns during implementation. `cap-go/capacitor-skills@capacitor-best-practices` is worth considering for Capacitor-specific patterns (native HTTP, platform detection).

Install commands:
- `npx skills add openai/skills@openai-docs`
- `npx skills add cap-go/capacitor-skills@capacitor-best-practices`

## Sources

- OpenAI Node SDK `zodFunction()` helper with `zod/v3` import for auto-parsing function tool calls (source: [openai-node helpers.md](https://github.com/openai/openai-node/blob/master/helpers.md))
- OpenAI `runTools()` helper for automatic multi-turn function calling with streaming support (source: [openai-node helpers.md](https://github.com/openai/openai-node/blob/master/helpers.md))
- OpenAI streaming chat completions with `stream: true` and `.stream()` helper (source: [openai-node docs](https://github.com/openai/openai-node))
- Zod v4.3.6 `zod/v3` compatibility export — verified locally with `require('zod/v3')` resolving correctly
- Existing M001 service layer: scheduling engine, appointment CRUD, service/staff management (source: local codebase at `apps/web/src/lib/server/`)
- SvelteKit `ReadableStream` support for streaming responses from server routes (source: SvelteKit docs)
- Existing admin API pattern: `adminFetch()` wrapper in `apps/web/src/lib/admin/api.ts` (source: local codebase)
