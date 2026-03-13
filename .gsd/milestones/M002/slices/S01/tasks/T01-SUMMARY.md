---
id: T01
parent: S01
milestone: M002
provides:
  - chat_sessions and chat_messages DB tables
  - OpenAI SDK dependency in web app
  - CORS middleware for Capacitor mobile-to-server API calls
  - Capacitor app identity (com.cuttime.app / CUTTIME)
  - Mobile i18n locale fix (baseLocale de, 5 locales)
  - iOS project scaffold
key_files:
  - packages/db/src/schema/chat.ts
  - packages/db/src/schema/relations.ts
  - apps/web/src/hooks.server.ts
  - apps/mobile/capacitor.config.ts
  - apps/mobile/project.inlang/settings.json
key_decisions:
  - CORS middleware scoped to /api/* routes only, allowing capacitor://localhost, http://localhost, and http://localhost:<port> origins
  - chat_messages has no updatedAt column (messages are append-only)
  - toolCalls and toolResults stored as jsonb for flexible schema evolution
patterns_established:
  - Chat schema follows existing pgTable pattern with uuid PK defaultRandom, FK references, timestamp columns
  - CORS handler runs first in sequence (before tenant and paraglide) to handle OPTIONS preflight early
observability_surfaces:
  - chat_sessions and chat_messages tables — query with SELECT * FROM chat_sessions WHERE tenant_id = '...' and SELECT * FROM chat_messages WHERE session_id = '...' ORDER BY created_at
duration: 1 session
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T01: Add chat DB schema, install OpenAI SDK, and configure Capacitor

**Created chat persistence tables, installed OpenAI SDK, added CORS middleware for mobile API access, configured Capacitor app identity, fixed mobile i18n locales, and scaffolded iOS project.**

## What Happened

1. Created `packages/db/src/schema/chat.ts` with `chat_sessions` (id, tenantId, status, locale, createdAt, updatedAt) and `chat_messages` (id, sessionId, tenantId, role, content, toolCalls jsonb, toolResults jsonb, createdAt) tables following existing schema patterns.
2. Added `chatSessionsRelations` and `chatMessagesRelations` to `relations.ts` with proper many-to-one/one-to-many links. Extended `tenantsRelations` with `chatSessions` and `chatMessages`.
3. Exported new tables and relations from `index.ts` barrel.
4. Ran `drizzle-kit push` — tables created successfully. All 147 existing tests pass (cascade truncate notices for new tables confirm FK relationships are working).
5. Installed `openai` package in `apps/web` via pnpm.
6. Added CORS middleware to `hooks.server.ts` — handles OPTIONS preflight and sets CORS headers for `/api/*` routes. Allows `capacitor://localhost`, `http://localhost`, and `http://localhost:<port>` origins. Runs first in the sequence chain.
7. Updated `capacitor.config.ts` with `appId: 'com.cuttime.app'` and `appName: 'CUTTIME'`.
8. Fixed `project.inlang/settings.json`: `baseLocale` set to `"de"`, `locales` set to `["de", "en", "es", "fr", "it"]`.
9. Created `es.json`, `fr.json`, `it.json` locale files with translated `app_title` and `app_description` keys.
10. Scaffolded iOS project with `npx cap add ios` — `apps/mobile/ios/` directory created.

## Verification

- `pnpm --filter @repo/db test` — 147 tests passed
- `pnpm --filter web build` — builds without errors
- `pnpm --filter mobile build` — builds without errors
- `ls apps/mobile/ios/` — directory exists (App, debug.xcconfig)
- `jq '.baseLocale' apps/mobile/project.inlang/settings.json` — outputs `"de"`
- `jq '.locales' apps/mobile/project.inlang/settings.json` — outputs 5 locales
- `ls apps/mobile/messages/` — shows de.json, en.json, es.json, fr.json, it.json
- `node -e "require('openai')"` — OpenAI SDK imports successfully

## Diagnostics

- Chat tables can be inspected via SQL: `SELECT * FROM chat_sessions WHERE tenant_id = '...'` and `SELECT * FROM chat_messages WHERE session_id = '...' ORDER BY created_at`
- Tables are currently empty — will be populated by T03 when session persistence is wired
- CORS middleware can be tested via `curl -X OPTIONS http://localhost:5173/api/test -H 'Origin: capacitor://localhost' -v` — should return 204 with CORS headers

## Deviations

None.

## Known Issues

None.

## Files Created/Modified

- `packages/db/src/schema/chat.ts` — new file with chat_sessions and chat_messages tables
- `packages/db/src/schema/relations.ts` — extended with chatSessionsRelations, chatMessagesRelations, and updated tenantsRelations
- `packages/db/src/schema/index.ts` — added exports for chat tables and relations
- `apps/web/src/hooks.server.ts` — added CORS middleware for /api/* routes
- `apps/mobile/capacitor.config.ts` — updated appId to com.cuttime.app, appName to CUTTIME
- `apps/mobile/project.inlang/settings.json` — fixed baseLocale to de, locales to 5 languages
- `apps/mobile/messages/es.json` — new Spanish locale file
- `apps/mobile/messages/fr.json` — new French locale file
- `apps/mobile/messages/it.json` — new Italian locale file
- `apps/mobile/ios/` — scaffolded Capacitor iOS project
