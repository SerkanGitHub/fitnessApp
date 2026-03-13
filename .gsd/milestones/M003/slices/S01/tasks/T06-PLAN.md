---
estimated_steps: 3
estimated_files: 5
---

# T06: i18n — Add notification keys to all 5 mobile locales (de, en, es, fr, it)

**Slice:** S01 — Push & SMS Notifications with Scheduled Reminders
**Milestone:** M003

## Description

Add all notification-related i18n keys to the 5 mobile locale files. Base locale is `de` (source of truth per AGENTS.md). Keys cover push notification titles/bodies for all 6 notification types, plus push permission UI strings. All locales must have identical key sets with contextually accurate translations.

## Steps

1. Add notification keys to `apps/mobile/messages/de.json` (base locale, source of truth). Keys to add: `notification_booking_confirmed_title`, `notification_booking_confirmed_body` (params: `{serviceName}`, `{staffName}`, `{date}`, `{time}`), `notification_reminder_24h_title`, `notification_reminder_24h_body` (same params), `notification_reminder_1h_title`, `notification_reminder_1h_body`, `notification_cancelled_title`, `notification_cancelled_body`, `notification_rescheduled_title`, `notification_rescheduled_body`, `push_permission_title`, `push_permission_description`. Use natural German with proper Umlaute (ä, ö, ü).
2. Translate all keys to `en.json`, `es.json`, `fr.json`, `it.json` with context-aware translations. Look at how each key is used (push notification display, reminder text) to ensure translations are natural and context-appropriate. For example, "Dein Termin" → "Your appointment" (en), "Tu cita" (es), "Votre rendez-vous" (fr), "Il tuo appuntamento" (it). Ensure accent marks are properly added (é, è, ñ, etc.).
3. Verify all 5 files have identical key counts: `cd apps/mobile/messages && for file in *.json; do echo -n "$file: " && jq 'keys | length' "$file"; done`. Run `pnpm paraglide:compile` if available, or verify JSON is valid.

## Must-Haves

- [ ] All 12 notification keys added to `de.json` (base locale)
- [ ] All 12 keys translated to `en.json`, `es.json`, `fr.json`, `it.json`
- [ ] All 5 files have identical key sets (same count, same keys)
- [ ] Parameter names match across all locales (`{serviceName}`, `{staffName}`, `{date}`, `{time}`)
- [ ] German uses proper Umlaute, French/Spanish/Italian use proper accent marks
- [ ] Translations are contextually accurate (not literal word-for-word)

## Verification

- `cd apps/mobile/messages && for file in *.json; do echo -n "$file: " && jq 'keys | length' "$file"; done` — all 5 show same count
- `for lang in en es fr it; do diff <(jq -r 'keys[]' de.json | sort) <(jq -r 'keys[]' $lang.json | sort); done` — no differences
- JSON files are valid (no syntax errors)

## Observability Impact

- Signals added/changed: None — i18n files are static resources
- How a future agent inspects this: Key count verification command above
- Failure state exposed: None

## Inputs

- `apps/mobile/messages/de.json` — existing mobile locale with ~47 keys
- `apps/mobile/messages/en.json`, `es.json`, `fr.json`, `it.json` — existing locales to extend
- T02 `templates.ts` — notification types and parameter names to align with

## Expected Output

- `apps/mobile/messages/de.json` — updated with 12 notification keys
- `apps/mobile/messages/en.json` — updated with 12 translated keys
- `apps/mobile/messages/es.json` — updated with 12 translated keys
- `apps/mobile/messages/fr.json` — updated with 12 translated keys
- `apps/mobile/messages/it.json` — updated with 12 translated keys
