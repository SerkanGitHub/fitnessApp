---
estimated_steps: 3
estimated_files: 2
---

# T07: i18n — Add notification keys to 2 web locales (de, en)

**Slice:** S01 — Push & SMS Notifications with Scheduled Reminders
**Milestone:** M003

## Description

Add server-side notification template keys to the 2 web locale files (de, en). These keys are used by `templates.ts` for generating notification body text on the server, including staff notification text. Wire `templates.ts` to use these localized strings instead of hardcoded templates.

## Steps

1. Add notification template keys to `apps/web/messages/de.json` (base locale). Keys to add: `notification_booking_confirmed_title`, `notification_booking_confirmed_body` (params: `{serviceName}`, `{staffName}`, `{date}`, `{time}`), `notification_reminder_24h_title`, `notification_reminder_24h_body`, `notification_reminder_1h_title`, `notification_reminder_1h_body`, `notification_cancelled_title`, `notification_cancelled_body`, `notification_rescheduled_title`, `notification_rescheduled_body`, `notification_staff_new_booking_title`, `notification_staff_new_booking_body` (params: `{customerName}`, `{serviceName}`, `{date}`, `{time}`). Use natural German with proper Umlaute.
2. Translate all keys to `apps/web/messages/en.json` with contextually accurate English translations. Verify parameter names match exactly.
3. Update `apps/web/src/lib/server/notifications/templates.ts` to use the web locale keys for notification body generation. If templates.ts already uses simple string interpolation, verify the template strings match the i18n key values. If it uses a hardcoded map, refactor to load from the locale files or use the same template strings. Ensure locale fallback to `de` when customer locale is null or unsupported.

## Must-Haves

- [ ] All 12 notification keys added to `de.json` (web base locale)
- [ ] All 12 keys translated to `en.json`
- [ ] Both files have identical key sets (same count, same keys)
- [ ] Parameter names match between de.json and en.json
- [ ] `templates.ts` generates notification bodies using localized strings
- [ ] Locale fallback to `de` when customer locale is null

## Verification

- `cd apps/web/messages && for file in *.json; do echo -n "$file: " && jq 'keys | length' "$file"; done` — both show same count
- `diff <(jq -r 'keys[]' de.json | sort) <(jq -r 'keys[]' en.json | sort)` — no differences
- JSON files are valid

## Observability Impact

- Signals added/changed: None — i18n is static. templates.ts already logs notification body generation.
- How a future agent inspects this: Key count verification command
- Failure state exposed: None

## Inputs

- `apps/web/messages/de.json` — existing web locale with ~161 keys
- `apps/web/messages/en.json` — existing web locale to extend
- `apps/web/src/lib/server/notifications/templates.ts` — notification body generation from T02

## Expected Output

- `apps/web/messages/de.json` — updated with 12 notification keys
- `apps/web/messages/en.json` — updated with 12 translated keys
- `apps/web/src/lib/server/notifications/templates.ts` — verified/updated to use localized strings
