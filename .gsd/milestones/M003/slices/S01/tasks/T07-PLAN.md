---
estimated_steps: 3
estimated_files: 3
---

# T07: i18n — Add notification keys to 2 web locales (de, en)

**Slice:** S01 — Push & SMS Notifications with Scheduled Reminders
**Milestone:** M003

## Description

Add server-side notification template keys to the 2 web locale files (de, en). These keys are used by `templates.ts` for generating notification body text on the server. Includes staff notification text for R026. Verify that `templates.ts` uses these localized strings for notification body generation.

## Steps

1. Add notification template keys to `apps/web/messages/de.json` (base locale). Keys to add: `notification_booking_confirmed_title`, `notification_booking_confirmed_body` (params: `{serviceName}`, `{staffName}`, `{date}`, `{time}`), `notification_reminder_24h_title`, `notification_reminder_24h_body`, `notification_reminder_1h_title`, `notification_reminder_1h_body`, `notification_cancelled_title`, `notification_cancelled_body`, `notification_rescheduled_title`, `notification_rescheduled_body`, `notification_staff_new_booking_title`, `notification_staff_new_booking_body` (params: `{customerName}`, `{serviceName}`, `{date}`, `{time}`). Use natural German with proper Umlaute.

2. Translate all keys to `apps/web/messages/en.json` with contextually accurate English translations. Verify parameter names match exactly.

3. Verify `apps/web/src/lib/server/notifications/templates.ts` aligns with these i18n keys — either update it to load from locale files or verify that its hardcoded template strings match the i18n values. Ensure locale fallback to `de` when customer locale is null or unsupported.

## Must-Haves

- [ ] All ~14 notification keys added to `de.json` (web base locale)
- [ ] All keys translated to `en.json`
- [ ] Both files have identical key sets (same count, same keys)
- [ ] Parameter names match between de.json and en.json
- [ ] `templates.ts` generates notification bodies aligned with localized strings
- [ ] Locale fallback to `de` when customer locale is null

## Verification

- `cd apps/web/messages && for file in *.json; do echo -n "$file: " && jq 'keys | length' "$file"; done` — both show same count
- `diff <(jq -r 'keys[]' de.json | sort) <(jq -r 'keys[]' en.json | sort)` — no differences
- JSON files are valid (no syntax errors)

## Observability Impact

- **Build-time**: If a notification key is missing from a locale file, the paraglide compiler emits a diagnostic. At runtime, missing keys render as raw key names in notification bodies — visible in notification records (`SELECT body FROM notifications`).
- **Key count verification**: `cd apps/web/messages && for file in *.json; do echo -n "$file: " && jq 'keys | length' "$file"; done` — both must show the same count.
- **Key set diff**: `diff <(jq -r 'keys[]' de.json | sort) <(jq -r 'keys[]' en.json | sort)` — no differences.
- **Template alignment**: `templates.ts` hardcoded strings must match the locale file values for de and en. Future refactoring to load from locale files would remove this coupling.

## Inputs

- `apps/web/messages/de.json` — existing web locale
- `apps/web/messages/en.json` — existing web locale to extend
- `apps/web/src/lib/server/notifications/templates.ts` — notification body generation from T02

## Expected Output

- `apps/web/messages/de.json` — updated with ~14 notification keys
- `apps/web/messages/en.json` — updated with ~14 translated keys
- `apps/web/src/lib/server/notifications/templates.ts` — verified/updated to use localized strings
