---
estimated_steps: 7
estimated_files: 8
---

# T01: Add chat DB schema, install OpenAI SDK, and configure Capacitor

**Slice:** S01 — AI Chat Booking — End-to-End
**Milestone:** M002

## Description

Foundation task that creates the infrastructure prerequisites for the entire slice: DB tables for conversation persistence, OpenAI SDK dependency, CORS middleware for mobile-to-server communication, Capacitor app identity and iOS scaffolding, and mobile i18n locale configuration fix. Nothing user-visible yet, but everything else depends on this.

## Steps

1. Create `packages/db/src/schema/chat.ts` with `chat_sessions` table (id, tenantId, status, locale, createdAt, updatedAt) and `chat_messages` table (id, sessionId, tenantId, role, content, toolCalls jsonb, toolResults jsonb, createdAt). Follow existing table patterns (pgTable, uuid PK with defaultRandom, FK references). No `customerId` column yet per research recommendation (b) — added in S02.
2. Add relation definitions for `chatSessions` and `chatMessages` to `packages/db/src/schema/relations.ts`. Chat sessions relate to tenants (many-to-one). Chat messages relate to sessions (many-to-one) and tenants (many-to-one).
3. Export new tables and relations from `packages/db/src/schema/index.ts` barrel.
4. Run `pnpm --filter @repo/db exec drizzle-kit push` to create tables in the database. Verify with `pnpm --filter @repo/db test` — all 147 tests must still pass.
5. Install OpenAI SDK: `pnpm --filter web add openai`. Verify it resolves and `zod/v3` compat works: create a quick test import.
6. Add CORS middleware to `apps/web/src/hooks.server.ts`: handle preflight OPTIONS requests and set `Access-Control-Allow-Origin` for `capacitor://localhost`, `http://localhost`, and `http://localhost:*` (dev ports). Set `Access-Control-Allow-Headers: content-type, x-tenant-id`. Set `Access-Control-Allow-Methods: GET, POST, OPTIONS`. Only apply to `/api/*` routes.
7. Update `apps/mobile/capacitor.config.ts`: change `appId` to `com.cuttime.app`, `appName` to `CUTTIME`. Fix `apps/mobile/project.inlang/settings.json`: set `baseLocale` to `"de"`, set `locales` to `["de", "en", "es", "fr", "it"]`. Create empty `es.json`, `fr.json`, `it.json` locale files in `apps/mobile/messages/` with the same 2 keys translated. Scaffold iOS: `cd apps/mobile && npx cap add ios`.

## Must-Haves

- [ ] `chat_sessions` table with columns: id (uuid PK), tenantId (uuid FK), status (text), locale (text nullable), createdAt, updatedAt
- [ ] `chat_messages` table with columns: id (uuid PK), sessionId (uuid FK), tenantId (uuid FK), role (text), content (text nullable), toolCalls (jsonb nullable), toolResults (jsonb nullable), createdAt
- [ ] Relations exported from barrel, drizzle-kit push succeeds
- [ ] `openai` package installed in `apps/web`
- [ ] CORS middleware active on `/api/*` routes
- [ ] Capacitor config: `com.cuttime.app` / `CUTTIME`
- [ ] Mobile i18n: baseLocale `de`, 5 locales configured, locale files created
- [ ] iOS project scaffolded (`apps/mobile/ios/` exists)
- [ ] 147 existing tests pass

## Verification

- `pnpm --filter @repo/db test` — 147 tests pass
- `pnpm --filter web build` — builds without errors
- `ls apps/mobile/ios/` — directory exists
- `jq '.baseLocale' apps/mobile/project.inlang/settings.json` — outputs `"de"`
- `jq '.locales' apps/mobile/project.inlang/settings.json` — outputs 5 locales
- `ls apps/mobile/messages/` — shows de.json, en.json, es.json, fr.json, it.json

## Observability Impact

- Signals added/changed: `chat_sessions` and `chat_messages` tables provide persistent inspection surface for all future AI conversation diagnostics. Tool calls and results stored as jsonb allow querying which tools were invoked, with what arguments, and what they returned.
- How a future agent inspects this: `SELECT * FROM chat_sessions WHERE tenant_id = '...'` and `SELECT * FROM chat_messages WHERE session_id = '...' ORDER BY created_at` to trace any conversation.
- Failure state exposed: None yet — the tables exist but are empty until T03 wires session persistence.

## Inputs

- `packages/db/src/schema/` — existing table patterns (tenants.ts, services.ts) as templates
- `packages/db/src/schema/relations.ts` — existing relation patterns to follow
- `apps/web/src/hooks.server.ts` — existing middleware to extend with CORS
- `apps/mobile/capacitor.config.ts` — existing config to update
- S01 Research — schema spec, CORS strategy, i18n locale fix

## Expected Output

- `packages/db/src/schema/chat.ts` — new file with chat_sessions and chat_messages tables
- `packages/db/src/schema/relations.ts` — extended with chatSessionsRelations, chatMessagesRelations
- `packages/db/src/schema/index.ts` — extended exports
- `apps/web/src/hooks.server.ts` — CORS middleware added
- `apps/mobile/capacitor.config.ts` — updated app identity
- `apps/mobile/project.inlang/settings.json` — fixed locale config
- `apps/mobile/messages/{es,fr,it}.json` — new locale files
- `apps/mobile/ios/` — Capacitor iOS project scaffolded
