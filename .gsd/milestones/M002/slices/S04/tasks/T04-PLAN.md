---
estimated_steps: 4
estimated_files: 5
---

# T04: Add i18n keys for calendar fallback UI in all 5 locales

**Slice:** S04 — Visual Calendar Fallback
**Milestone:** M002

## Description

Audit all new UI strings introduced in T01–T03 and add proper i18n keys to all 5 locale files. German (de.json) is the base locale and source of truth. All other locales (en, es, fr, it) must be synchronized with the same keys and semantically equivalent translations.

## Steps

1. **Audit all hardcoded strings** in the new/modified files:
   - `CalendarSlotPicker.svelte` — drawer title, date selection label, service/staff dropdown labels, "no slots" message, "book" button, auth-required message, loading text, "any staff" option
   - `ChatToolStatus.svelte` — `show_calendar` tool description
   - `ChatInput.svelte` — calendar button aria-label
   - `+page.svelte` — any booking message template text
   - Collect all strings that need i18n keys.

2. **Add keys to `de.json`** (base locale, source of truth). Expected keys (prefix `calendar_` for calendar-specific, `chat_` for chat-related):
   - `calendar_title` — "Termin buchen"
   - `calendar_select_date` — "Datum wählen"
   - `calendar_select_service` — "Leistung wählen"
   - `calendar_select_staff` — "Mitarbeiter wählen"
   - `calendar_any_staff` — "Beliebig"
   - `calendar_available_slots` — "Verfügbare Zeiten"
   - `calendar_no_slots` — "Keine verfügbaren Termine an diesem Tag. Bitte wählen Sie ein anderes Datum."
   - `calendar_book_slot` — "Termin buchen"
   - `calendar_loading` — "Verfügbarkeit wird geladen..."
   - `calendar_slot_conflict` — "Dieser Termin ist leider nicht mehr verfügbar."
   - `calendar_auth_required` — "Bitte verifizieren Sie Ihre Telefonnummer, um einen Termin zu buchen."
   - `calendar_booking_message` — "Bitte buche {serviceName} bei {staffName} am {date} um {time}"
   - `chat_tool_show_calendar` — "Kalender wird geladen..."
   - `chat_calendar_button_aria_label` — "Kalender öffnen"
   - Plus any other strings discovered during the audit.

3. **Translate to `en.json`**. Use context-appropriate English translations. Pay attention to parameter names — they must match `de.json` exactly (e.g., `{serviceName}`, `{staffName}`, `{date}`, `{time}`).

4. **Translate to `es.json`, `fr.json`, `it.json`**. Proper accent marks for French (è, é, ê), Spanish (ñ, á, é, í, ó, ú), and Italian (à, è, é, ì, ò, ù). Use German umlauts properly in de.json (ä, ö, ü — not ae, oe, ue). Verify parameter consistency across all files.

## Must-Haves

- [ ] All hardcoded strings in CalendarSlotPicker, ChatToolStatus, ChatInput, and chat page replaced with `m.key()` calls
- [ ] `de.json` contains all new keys as source of truth
- [ ] `en.json`, `es.json`, `fr.json`, `it.json` contain same keys with proper translations
- [ ] Parameter names identical across all locale files
- [ ] All 5 files have the same total key count
- [ ] Accents and umlauts used properly (no ae/oe/ue in German, proper accents in French/Spanish/Italian)

## Verification

- Key count check: `for file in apps/mobile/messages/*.json; do echo -n "$file: " && jq 'keys | length' "$file"; done` — all 5 files show the same count
- Key sync check: `for lang in en es fr it; do diff <(jq -r 'keys[]' apps/mobile/messages/de.json | sort) <(jq -r 'keys[]' apps/mobile/messages/$lang.json | sort); done` — no differences
- `pnpm --filter mobile build` — builds without errors (i18n compilation succeeds)

## Observability Impact

- Signals added/changed: None — i18n is a compile-time concern
- How a future agent inspects this: Check locale JSON files for key presence; `pnpm paraglide:compile` validates
- Failure state exposed: None

## Inputs

- T01 output: ChatToolStatus with `show_calendar` entry (hardcoded string to replace)
- T02 output: CalendarSlotPicker.svelte, ChatInput.svelte (hardcoded strings to replace)
- T03 output: booking message template, auth-required message, empty state message
- `apps/mobile/messages/de.json` — existing 32 keys as baseline

## Expected Output

- `apps/mobile/messages/de.json` — ~14+ new keys added (total ~46+)
- `apps/mobile/messages/en.json` — same new keys, English translations
- `apps/mobile/messages/es.json` — same new keys, Spanish translations
- `apps/mobile/messages/fr.json` — same new keys, French translations
- `apps/mobile/messages/it.json` — same new keys, Italian translations
- Updated `.svelte` files with `m.key()` calls replacing hardcoded strings
