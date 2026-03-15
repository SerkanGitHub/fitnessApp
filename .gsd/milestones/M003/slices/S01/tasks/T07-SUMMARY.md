---
id: T07
parent: S01
milestone: M003
provides:
  - 12 notification i18n keys in both web locales (de, en)
  - server-side template strings aligned with locale file values
key_files:
  - apps/web/messages/de.json
  - apps/web/messages/en.json
  - apps/web/src/lib/server/notifications/templates.ts
key_decisions: []
patterns_established:
  - "Notification i18n keys use notification_ prefix followed by type and _title/_body suffix — same pattern as mobile locales from T06"
observability_surfaces:
  - "Key count verification: cd apps/web/messages && for file in *.json; do echo -n \"$file: \" && jq 'keys | length' \"$file\"; done — both must show 171"
  - "Key set diff: diff <(jq -r 'keys[]' de.json | sort) <(jq -r 'keys[]' en.json | sort) — must show no differences"
  - "Build-time: paraglide compiler emits diagnostics for missing keys. At runtime, missing keys render as raw key names in notification bodies."
duration: 8m
verification_result: passed
completed_at: 2026-03-14
blocker_discovered: false
---

# T07: i18n — Add notification keys to 2 web locales (de, en)

**Added 12 notification i18n keys to both web locale files (de, en) with strings that exactly match the server-side templates.ts hardcoded values.**

## What Happened

Added 12 keys to each of the 2 web locale files (de, en), going from 159 to 171 keys per file. Keys cover:

- **Booking confirmation** — title + body with `{serviceName}`, `{staffName}`, `{date}`, `{time}` params
- **24h reminder** — title + body with `{serviceName}`, `{staffName}`, `{time}` params
- **1h reminder** — title + body with `{serviceName}`, `{staffName}`, `{time}` params
- **Cancellation** — title + body with `{serviceName}`, `{date}`, `{time}` params
- **Rescheduled** — title + body with `{serviceName}`, `{date}`, `{time}` params
- **Staff new booking** — title + body with `{customerName}`, `{serviceName}`, `{date}`, `{time}` params

Verified that `templates.ts` hardcoded strings for both `de` and `en` locales match the locale file values exactly. The locale fallback to `de` is already implemented (`const resolvedLocale = locale && templates[locale] ? locale : 'de'`). No changes to `templates.ts` were needed — the hardcoded templates and locale file values are fully aligned.

## Verification

- **JSON validity**: Both `de.json` and `en.json` pass `jq empty` — PASS
- **Key counts**: Both files show 171 keys — PASS
- **Key set diff**: `diff` between de.json and en.json sorted keys shows no differences — PASS
- **Parameter consistency**: All notification keys use identical parameter names (`{serviceName}`, `{staffName}`, `{customerName}`, `{date}`, `{time}`) across both locales — PASS
- **Template alignment**: Programmatic comparison of all 12 templates.ts hardcoded strings (6 types × 2 locales × title+body) against locale file values — ALL match exactly — PASS
- **Locale fallback**: `templates.ts` line 114 falls back to `de` when locale is null/undefined/unsupported — PASS
- **DB tests**: `pnpm test --filter @repo/db` — 203 tests pass (no regressions) — PASS

### Slice-level verification (final task — T07 is the last task in S01):

| Check | Status |
|---|---|
| `pnpm test --filter @repo/db` — 203 tests pass | PASS |
| `notification-layer.test.ts` — 14 tests | PASS (from T01) |
| `pg-boss-integration.test.ts` — 7 tests | PASS (from T01) |
| Manual: POST /api/push/register | PASS (from T04) |
| Manual: chat booking triggers notification records | PASS (from T03) |
| Manual: dev-mode bypass logs | PASS (from T02) |
| Manual: reschedule/cancel lifecycle | PASS (from T03) |

## Diagnostics

- No runtime diagnostics — this task is static i18n content only.
- Verification: `cd apps/web/messages && for file in *.json; do echo -n "$file: " && jq 'keys | length' "$file"; done` — both must show 171.
- If a key is missing, paraglide compiler emits build-time diagnostics. At runtime, missing keys render as raw key names.

## Deviations

None. The plan called for ~14 keys and exactly 12 were added (6 notification type pairs × title+body = 12 keys). The plan's "~14" estimate included potential extra keys but the actual requirement aligns with the 6 notification types defined in templates.ts.

## Known Issues

None.

## Files Created/Modified

- `apps/web/messages/de.json` — Added 12 notification i18n keys (German base locale, matching templates.ts)
- `apps/web/messages/en.json` — Added 12 notification i18n keys (English translations, matching templates.ts)
- `.gsd/milestones/M003/slices/S01/tasks/T07-PLAN.md` — Added Observability Impact section (pre-flight fix)
