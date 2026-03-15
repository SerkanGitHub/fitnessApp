---
id: T06
parent: S01
milestone: M003
provides:
  - 12 notification i18n keys in all 5 mobile locales (de, en, es, fr, it)
  - push permission UI strings (push_permission_title, push_permission_description)
  - notification title/body keys for 5 customer-facing notification types (booking_confirmed, reminder_24h, reminder_1h, cancelled, rescheduled)
key_files:
  - apps/mobile/messages/de.json
  - apps/mobile/messages/en.json
  - apps/mobile/messages/es.json
  - apps/mobile/messages/fr.json
  - apps/mobile/messages/it.json
key_decisions: []
patterns_established:
  - "Notification i18n keys use notification_ prefix followed by type and _title/_body suffix — matches server-side template naming from T02"
observability_surfaces:
  - "Key count verification: cd apps/mobile/messages && for file in *.json; do echo -n \"$file: \" && jq 'keys | length' \"$file\"; done — all 5 must show 57"
  - "Key set diff: diff <(jq -r 'keys[]' de.json | sort) <(jq -r 'keys[]' $lang.json | sort) — must show no differences"
duration: 10m
verification_result: passed
completed_at: 2026-03-14
blocker_discovered: false
---

# T06: i18n — Add notification keys to all 5 mobile locales

**Added 12 notification i18n keys to all 5 mobile locale files with contextually accurate translations and consistent parameters.**

## What Happened

Added 12 keys to each of the 5 mobile locale files (de, en, es, fr, it), going from 45 to 57 keys per file. Keys cover:

- **Booking confirmation** — title + body with `{serviceName}`, `{staffName}`, `{date}`, `{time}` params
- **24h reminder** — title + body with `{serviceName}`, `{staffName}`, `{time}` params
- **1h reminder** — title + body with `{serviceName}`, `{staffName}`, `{time}` params
- **Cancellation** — title + body with `{serviceName}`, `{date}`, `{time}` params
- **Rescheduled** — title + body with `{serviceName}`, `{date}`, `{time}` params
- **Push permission UI** — title + description (no params)

Key names and parameter placeholders were aligned with the server-side notification templates in `apps/web/src/lib/server/notifications/templates.ts` (T02). German base locale uses proper Umlaute; French, Spanish, and Italian use proper accent marks. Translations are contextually natural, not literal.

## Verification

- **Key counts**: All 5 files show 57 keys — PASS
- **Key set diffs**: `diff` between de.json and each of en/es/fr/it shows no differences — PASS
- **JSON validity**: All 5 files pass `jq empty` — PASS
- **Parameter consistency**: All body keys use identical `{serviceName}`, `{staffName}`, `{date}`, `{time}` parameter names across all locales — PASS
- **Paraglide compile**: `pnpm paraglide:compile` succeeds (2 tasks successful) — PASS
- **DB tests**: `pnpm test --filter @repo/db` — 203 tests pass (no regressions) — PASS

### Slice-level verification (partial — T06 is intermediate task):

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
- Verification: `cd apps/mobile/messages && for file in *.json; do echo -n "$file: " && jq 'keys | length' "$file"; done` — all 5 must show 57.
- If a key is missing, paraglide compiler emits build-time diagnostics. At runtime, missing keys render as raw key names.

## Deviations

None. The plan called for ~12 keys and exactly 12 were added (5 notification type pairs + 1 push permission pair).

## Known Issues

None.

## Files Created/Modified

- `apps/mobile/messages/de.json` — Added 12 notification i18n keys (base locale, source of truth)
- `apps/mobile/messages/en.json` — Added 12 notification i18n keys (English translations)
- `apps/mobile/messages/es.json` — Added 12 notification i18n keys (Spanish translations)
- `apps/mobile/messages/fr.json` — Added 12 notification i18n keys (French translations)
- `apps/mobile/messages/it.json` — Added 12 notification i18n keys (Italian translations)
- `.gsd/milestones/M003/slices/S01/tasks/T06-PLAN.md` — Added Observability Impact section (pre-flight fix)
