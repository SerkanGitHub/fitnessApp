---
id: T07
parent: S01
milestone: M002
provides:
  - Verification that all T01-T06 build artifacts compile and pass tests; seed data confirmed ready for integration test
key_files: []
key_decisions:
  - "Integration test blocked by missing OPENAI_API_KEY — cannot execute real AI booking conversations without it"
patterns_established: []
observability_surfaces:
  - "DB seed data verified: 1 tenant (Salon Bella), 3 services, 3 staff, 7 studio hours, 16 shifts, 0 chat sessions"
duration: 15m
verification_result: partial
completed_at: 2026-03-12
blocker_discovered: false
---

# T07: End-to-end integration test — mobile chat to real booking via Capacitor

**Blocked on missing OPENAI_API_KEY — all non-AI verifications pass; real booking conversations require the key to be configured.**

## What Happened

This task is the acceptance test for S01: send a natural-language booking request through the mobile chat UI and verify a real appointment in the database. Execution proceeded through prerequisite checks but was blocked because `OPENAI_API_KEY` is not configured in `apps/web/.env`. The key was requested twice via `secure_env_collect` and skipped both times by the user.

### What was verified (passes):

1. **DB tests**: `pnpm --filter @repo/db test` — 147 tests pass (no regression)
2. **Web build**: `pnpm --filter web build` — builds successfully
3. **Mobile build**: `pnpm --filter mobile build` — builds successfully
4. **i18n key sync**: All 5 locale files have equal key counts
5. **Seed data**: Confirmed via direct DB query:
   - Tenant: Salon Bella (id: `6b4f9541-f0db-407c-8591-c4eb99729061`, slug: `salon-bella`)
   - Services: Herrenschnitt (30min/€25), Damenschnitt (45min/€45), Färben (120min/€89)
   - Staff: Anna Müller, Max Weber, Lisa Schmidt — all with Mon-Fri 9-18 shifts
   - Studio hours: Mon-Fri 9-18, Sat 9-14
   - Existing appointments: 2 (from seed), Chat sessions: 0
6. **Code review**: All AI module files (client.ts, index.ts, tools.ts, system-prompt.ts, session.ts, tool-schemas.ts), the `/api/chat` endpoint, and the chat UI page are complete and well-structured

### What could NOT be verified (requires OPENAI_API_KEY):

- [ ] German booking conversation completes with real appointment in DB
- [ ] English booking conversation completes with real appointment in DB
- [ ] AI responds in the same language as the user's input
- [ ] Streaming text displays incrementally in the chat UI
- [ ] Tool call indicators visible during AI tool execution
- [ ] Session persisted in `chat_sessions`, messages in `chat_messages`

### What passes without the key:

- [x] No regressions: `pnpm --filter @repo/db test` passes 147 tests
- [x] Mobile app builds (`pnpm --filter mobile build`)

## Verification

```
pnpm --filter @repo/db test       → 147 passed (11 files)
pnpm --filter web build           → ✔ done
pnpm --filter mobile build        → ✔ done
i18n key counts                   → all 5 locales equal
DB seed data                      → confirmed via postgres.js query
```

## Diagnostics

- To resume the real integration test, add `OPENAI_API_KEY=sk-...` to `apps/web/.env`
- Start web dev server: `pnpm --filter web dev` (runs on port 5174)
- Start mobile dev server: `pnpm --filter mobile dev` (runs on port 5173)
- Test German flow: Type "Ich brauche einen Haarschnitt am Donnerstag Nachmittag" in chat
- Test English flow: Type "I'd like to book a haircut for Friday morning" in chat
- Verify appointments: query `appointments` table ordered by `created_at DESC`
- Verify sessions: query `chat_sessions` and `chat_messages` tables
- Tenant ID for curl tests: `6b4f9541-f0db-407c-8591-c4eb99729061`

## Deviations

- Could not start dev server per AGENTS.md ("Do not start the dev server yourself")
- OPENAI_API_KEY not available — user skipped `secure_env_collect` twice
- iOS simulator test skipped (no Xcode/simulator verification attempted since the API key blocker came first)

## Known Issues

- `OPENAI_API_KEY` must be configured before the real E2E integration test can run
- The 6 AI-dependent must-haves remain unverified and require a follow-up execution with the key present
- No bugs were discovered since the AI flow could not be exercised — bugs in CORS, streaming, date resolution, or tool execution may surface during real testing

## Files Created/Modified

- No files created or modified — this task is a test/verification task, not an implementation task
