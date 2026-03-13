---
id: T03
parent: S03
milestone: M002
provides:
  - deviceToken injection in chat page connecting customer identity to streaming API
  - ChatToolStatus mapping for all 7 AI tools (4 existing + 3 new)
  - i18n keys for 3 new tool statuses in all 5 locales (de, en, es, fr, it)
key_files:
  - apps/mobile/src/routes/chat/+page.svelte
  - apps/mobile/src/lib/components/chat/ChatToolStatus.svelte
  - apps/mobile/messages/de.json
key_decisions: none
patterns_established: none
observability_surfaces:
  - "If deviceToken is missing, server returns NOT_AUTHENTICATED — visible in chat_messages table as tool result with code field"
duration: 10m
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T03: Wire deviceToken in chat page, update ChatToolStatus, and add i18n keys for all locales

**Wired deviceToken from customer context into chat streaming API, added 3 new tool status entries to ChatToolStatus, and added localized descriptions for list_my_appointments/reschedule_appointment/cancel_appointment in all 5 locales.**

## What Happened

Three changes to complete the client-side wiring for S03:

1. **Chat page deviceToken injection** — Imported `getCustomerContext` in `+page.svelte`, called it during component init, and passed `customerCtx.deviceToken` as the 4th argument to `mobileFetchStream`. The streaming API function already accepted this parameter — it just wasn't being passed. This enables the server's customer resolution middleware to identify the authenticated customer for the new appointment management tools.

2. **ChatToolStatus update** — Added 3 new entries to the `toolDescriptions` map: `list_my_appointments`, `reschedule_appointment`, `cancel_appointment`. The component now maps all 7 AI tools to localized descriptions.

3. **i18n keys** — Added `chat_tool_list_my_appointments`, `chat_tool_reschedule_appointment`, `chat_tool_cancel_appointment` to all 5 locale files with proper translations. All files remain synchronized at 32 keys each.

## Verification

- `pnpm --filter mobile build` — succeeded (built in 5.19s, adapter-static wrote site to build/)
- Key count check: all 5 locale files show 32 keys (identical counts)
- `grep "chat_tool_list_my_appointments" apps/mobile/messages/de.json` — confirmed present
- `pnpm --filter db test` — 182 tests passed across 12 test files (no regressions)
- Grep confirms `getCustomerContext` import, `customerCtx` initialization, and `deviceToken` pass-through in `+page.svelte`
- ChatToolStatus has 7 tool entries confirmed

### Slice-Level Verification Status

- ✅ `pnpm --filter db test` — all 182 tests pass (includes T01 customerId filter/propagation tests)
- ⏳ Manual: open chat as authenticated customer → say "Meine Termine" — requires running app
- ⏳ Manual: say "Termin absagen" → AI confirms and cancels — requires running app
- ⏳ Manual: say "Verschiebe meinen Termin auf Freitag" → AI reschedules — requires running app
- ⏳ Manual: as unauthenticated user, try reschedule → AI tells user to verify phone — requires running app

## Diagnostics

- Check `+page.svelte` for `getCustomerContext()` import and `customerCtx.deviceToken` usage in `mobileFetchStream` call
- Check `ChatToolStatus.svelte` for the 7-entry `toolDescriptions` map
- Check any locale JSON for the 3 new `chat_tool_*` keys
- If deviceToken is missing at runtime, the server's customer resolution returns null, and `list_my_appointments` returns `NOT_AUTHENTICATED` error code — visible in chat as a "please verify your phone" message

## Deviations

None.

## Known Issues

None.

## Files Created/Modified

- `apps/mobile/src/routes/chat/+page.svelte` — imported getCustomerContext, passed deviceToken to mobileFetchStream
- `apps/mobile/src/lib/components/chat/ChatToolStatus.svelte` — added 3 new tool entries to toolDescriptions map
- `apps/mobile/messages/de.json` — added 3 new chat_tool_* i18n keys (German)
- `apps/mobile/messages/en.json` — added 3 new chat_tool_* i18n keys (English)
- `apps/mobile/messages/es.json` — added 3 new chat_tool_* i18n keys (Spanish)
- `apps/mobile/messages/fr.json` — added 3 new chat_tool_* i18n keys (French)
- `apps/mobile/messages/it.json` — added 3 new chat_tool_* i18n keys (Italian)
