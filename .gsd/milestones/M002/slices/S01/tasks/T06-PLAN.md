---
estimated_steps: 4
estimated_files: 8
---

# T06: Add i18n keys for chat UI in all 5 locales

**Slice:** S01 — AI Chat Booking — End-to-End
**Milestone:** M002

## Description

Internationalize all user-facing strings in the chat UI. Base locale is `de` (German) — all keys added there first, then translated to `en`, `es`, `fr`, `it`. Replace hardcoded strings in chat components with paraglide `m.*()` function calls. This covers R019 (multilingual AI chat) at the UI level — the AI itself already detects language from input.

## Steps

1. Audit all chat UI components created in T05 for hardcoded strings. Expected keys (~25):
   - Chat input: placeholder ("Nachricht eingeben..."), send button aria-label
   - Welcome message: greeting text, help prompt
   - Tool status: per-tool descriptions (check_availability → "Prüfe Verfügbarkeit...", list_services → "Lade Dienstleistungen...", list_staff → "Lade Mitarbeiter...", create_appointment → "Erstelle Termin...")
   - Error messages: connection error, AI error, retry prompt
   - Empty state / loading state labels
   - Any accessibility labels (aria-label for scroll area, message list role)
2. Add all keys to `apps/mobile/messages/de.json` first (source of truth). Use descriptive key names prefixed with `chat_` (e.g., `chat_input_placeholder`, `chat_welcome_greeting`, `chat_tool_check_availability`). Also update the existing `app_title` to "CUTTIME" and `app_description` accordingly.
3. Translate all keys to `en.json`, `es.json`, `fr.json`, `it.json`. Use proper accent marks for French/Spanish/Italian. Use Umlaute for German (ä, ö, ü). Ensure parameter names match across all locales if any parameterized strings exist.
4. Update all chat components to import from `$lib/paraglide/messages` and replace hardcoded strings with `m.chat_*()` calls. Run `pnpm --filter mobile paraglide:compile` if generated code is stale. Verify build succeeds.

## Must-Haves

- [ ] All user-visible strings in chat UI replaced with `m.*()` calls
- [ ] `de.json` is the source of truth with all new keys
- [ ] All 5 locale files have identical key sets
- [ ] Parameter names consistent across all locales
- [ ] Proper Umlaute in German, accent marks in French/Spanish/Italian
- [ ] `pnpm --filter mobile build` succeeds after changes

## Verification

- Key count check: `cd apps/mobile/messages && for f in *.json; do echo -n "$f: " && jq 'keys | length' "$f"; done` — all 5 files show same count
- Key sync check: `jq -r 'keys[]' de.json | sort > /tmp/de_keys.txt && for lang in en es fr it; do diff /tmp/de_keys.txt <(jq -r 'keys[]' $lang.json | sort); done` — no differences
- `pnpm --filter mobile build` — succeeds
- `pnpm --filter mobile check` — TypeScript compiles
- Grep for remaining hardcoded strings: `rg -l '"(Hallo|Prüfe|Erstelle|Lade|Nachricht)' apps/mobile/src/lib/components/chat/` — no results

## Observability Impact

- Signals added/changed: None
- How a future agent inspects this: Check locale JSON files for key coverage. Run the key count verification command.
- Failure state exposed: None

## Inputs

- T05 output — chat UI components with hardcoded strings
- T01 output — locale files and i18n settings with 5 locales configured
- `apps/mobile/messages/de.json` — existing 2 keys as base
- AGENTS.md — i18n guidelines, base locale rules, Umlaute/accent requirements

## Expected Output

- `apps/mobile/messages/de.json` — extended with ~25 chat keys
- `apps/mobile/messages/en.json` — extended with ~25 chat keys (English translations)
- `apps/mobile/messages/es.json` — extended with ~25 chat keys (Spanish translations)
- `apps/mobile/messages/fr.json` — extended with ~25 chat keys (French translations)
- `apps/mobile/messages/it.json` — extended with ~25 chat keys (Italian translations)
- `apps/mobile/src/lib/components/chat/ChatMessage.svelte` — i18n applied
- `apps/mobile/src/lib/components/chat/ChatInput.svelte` — i18n applied
- `apps/mobile/src/lib/components/chat/ChatToolStatus.svelte` — i18n applied
- `apps/mobile/src/routes/chat/+page.svelte` — i18n applied
