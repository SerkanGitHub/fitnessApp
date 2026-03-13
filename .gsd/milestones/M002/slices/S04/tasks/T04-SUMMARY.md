---
id: T04
parent: S04
milestone: M002
provides:
  - calendar_booking_message i18n key with parameterized translations in all 5 locales
  - Full i18n coverage for all calendar fallback UI strings across de, en, es, fr, it
key_files:
  - apps/mobile/messages/de.json
  - apps/mobile/messages/en.json
  - apps/mobile/messages/es.json
  - apps/mobile/messages/fr.json
  - apps/mobile/messages/it.json
  - apps/mobile/src/routes/chat/+page.svelte
key_decisions:
  - Booking message uses parameterized i18n key (calendar_booking_message) with {serviceName}, {staffName}, {date}, {time} placeholders instead of hardcoded German template string
patterns_established:
  - none (follows existing i18n patterns)
observability_surfaces:
  - none — i18n is a compile-time concern
duration: 10m
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T04: Add i18n keys for calendar fallback UI in all 5 locales

**Replaced the last hardcoded booking message template with a parameterized i18n key and verified all 5 locales are synchronized at 45 keys.**

## What Happened

Audited all files modified in T01–T03 (CalendarSlotPicker.svelte, ChatToolStatus.svelte, ChatInput.svelte, +page.svelte). Found that T02/T03 had already added most i18n keys correctly — the components already used `m.*()` calls for all calendar UI strings (title, descriptions, select labels, slot states, auth message, tool status, aria labels, etc.).

The only remaining hardcoded string was the booking message template in `+page.svelte` line 162: `` `Bitte buche: ${params.serviceName} bei ${params.staffName} am ${params.date} um ${timeStr}` ``. Added `calendar_booking_message` key with `{serviceName}`, `{staffName}`, `{date}`, `{time}` parameters to all 5 locale files and replaced the template literal with `m.calendar_booking_message(...)`.

## Verification

- **Key count**: All 5 locale files have 45 keys (up from 44) — ✅
- **Key sync**: `diff` between de.json keys and en/es/fr/it keys shows zero differences — ✅
- **Parameter consistency**: All 5 locales use identical `{serviceName}`, `{staffName}`, `{date}`, `{time}` parameters — ✅
- **No hardcoded strings**: grep for German text in calendar/chat component files returns no hits — ✅
- **`pnpm --filter mobile build`**: Builds successfully with adapter-static output — ✅
- **Slice verification — `pnpm --filter web exec vitest run`**: N/A — web app has no vitest configured (no test script in package.json)
- **Slice verification — `pnpm --filter mobile build`**: ✅ passed
- **Manual verification checks**: Not executed (T04 is i18n-only, no runtime behavior changes)

## Diagnostics

None — i18n keys are a compile-time concern. Verify key presence with: `jq '.calendar_booking_message' apps/mobile/messages/*.json`

## Deviations

The task plan listed ~14 new keys to add, but the audit revealed T02/T03 had already added all calendar i18n keys except `calendar_booking_message`. Only 1 new key was needed rather than 14.

## Known Issues

None.

## Files Created/Modified

- `apps/mobile/messages/de.json` — Added `calendar_booking_message` key (45 total)
- `apps/mobile/messages/en.json` — Added `calendar_booking_message` key (45 total)
- `apps/mobile/messages/es.json` — Added `calendar_booking_message` key (45 total)
- `apps/mobile/messages/fr.json` — Added `calendar_booking_message` key (45 total)
- `apps/mobile/messages/it.json` — Added `calendar_booking_message` key (45 total)
- `apps/mobile/src/routes/chat/+page.svelte` — Replaced hardcoded booking message template with `m.calendar_booking_message()` call
