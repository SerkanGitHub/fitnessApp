---
id: T06
parent: S01
milestone: M002
provides:
  - i18n keys for all chat UI strings across 5 locales (de, en, es, fr, it)
  - Layout connection error title internationalized
key_files:
  - apps/mobile/messages/de.json
  - apps/mobile/messages/en.json
  - apps/mobile/messages/es.json
  - apps/mobile/messages/fr.json
  - apps/mobile/messages/it.json
  - apps/mobile/src/lib/components/chat/ChatToolStatus.svelte
  - apps/mobile/src/lib/components/chat/ChatInput.svelte
  - apps/mobile/src/routes/chat/+page.svelte
  - apps/mobile/src/routes/+layout.svelte
key_decisions: []
patterns_established:
  - "Chat i18n keys use `chat_` prefix (e.g. chat_input_placeholder, chat_tool_list_services)"
  - "Tool descriptions in ChatToolStatus use lazy getter functions `() => m.chat_tool_*()` in the map to ensure locale-reactive evaluation"
observability_surfaces:
  - "Key count verification: `cd apps/mobile/messages && for f in *.json; do echo -n \"$f: \" && jq 'keys | length' \"$f\"; done` — all 5 files show 13"
duration: 1 step
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T06: Add i18n keys for chat UI in all 5 locales

**Replaced all hardcoded German strings in chat UI components with paraglide i18n message calls across 5 locales (de, en, es, fr, it) — 13 keys total.**

## What Happened

Audited all chat UI components (ChatMessage, ChatInput, ChatToolStatus, +page.svelte, +layout.svelte) for hardcoded strings. Found 9 distinct user-facing strings plus updated 2 existing keys (app_title → "CUTTIME", app_description) and added 2 new accessibility keys.

Created 13 i18n keys in de.json (source of truth), then translated to en, es, fr, it with proper Umlaute (ä, ö, ü) for German and accent marks for French (é, è, ê), Spanish (ó, á, é, í), and Italian (à, è).

Updated 4 component files to import `m` from `$lib/paraglide/messages` and replaced all hardcoded strings with `m.*()` calls:
- ChatInput: placeholder and send button aria-label
- ChatToolStatus: tool description map converted to lazy getter functions
- +page.svelte: welcome greeting, error messages, connection error, scroll area aria-label
- +layout.svelte: connection error title

## Verification

- **Key count**: All 5 locale files show 13 keys ✅
- **Key sync**: `diff` between de.json keys and en/es/fr/it — no differences ✅
- **No hardcoded strings**: `rg` for German strings in chat components — 0 results ✅
- **Build**: `pnpm --filter mobile build` — succeeds ✅
- **TypeScript**: `pnpm --filter mobile check` — 0 errors, 1 pre-existing warning ✅

### Slice-level checks:
- `pnpm --filter mobile build` — ✅ passes
- `pnpm --filter mobile check` — ✅ passes (0 errors)
- i18n key count equal across all 5 locales — ✅ passes

## Diagnostics

- Check locale JSON files: `cd apps/mobile/messages && for f in *.json; do echo -n "$f: " && jq 'keys | length' "$f"; done`
- Key sync: `cd apps/mobile/messages && jq -r 'keys[]' de.json | sort > /tmp/de_keys.txt && for lang in en es fr it; do diff /tmp/de_keys.txt <(jq -r 'keys[]' $lang.json | sort); done`
- Recompile paraglide after adding keys: `pnpm --filter mobile paraglide:compile`

## Deviations

- ChatMessage.svelte required no changes — it has no hardcoded user-facing strings (content comes from data, formatting is purely structural)
- Added `chat_connection_error_title` key and updated +layout.svelte (not originally listed in task plan components but contained a hardcoded "Verbindungsfehler")
- Updated app_title to "CUTTIME" and app_description as noted in the plan

## Known Issues

None.

## Files Created/Modified

- `apps/mobile/messages/de.json` — Extended from 2 to 13 keys, updated app_title to "CUTTIME"
- `apps/mobile/messages/en.json` — Extended from 2 to 13 keys with English translations
- `apps/mobile/messages/es.json` — Extended from 2 to 13 keys with Spanish translations
- `apps/mobile/messages/fr.json` — Extended from 2 to 13 keys with French translations
- `apps/mobile/messages/it.json` — Extended from 2 to 13 keys with Italian translations
- `apps/mobile/src/lib/components/chat/ChatToolStatus.svelte` — Replaced hardcoded tool descriptions with `m.*()` calls via lazy getter map
- `apps/mobile/src/lib/components/chat/ChatInput.svelte` — Replaced hardcoded placeholder and added aria-label with `m.*()` calls
- `apps/mobile/src/routes/chat/+page.svelte` — Replaced welcome greeting, error messages, and added aria-label with `m.*()` calls
- `apps/mobile/src/routes/+layout.svelte` — Replaced hardcoded "Verbindungsfehler" with `m.chat_connection_error_title()`
