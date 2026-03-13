---
id: T06
parent: S02
milestone: M002
provides:
  - All auth/OTP UI strings internationalized across 5 locales (de, en, es, fr, it)
key_files:
  - apps/mobile/messages/de.json
  - apps/mobile/messages/en.json
  - apps/mobile/messages/es.json
  - apps/mobile/messages/fr.json
  - apps/mobile/messages/it.json
  - apps/mobile/src/lib/components/auth/PhoneInput.svelte
  - apps/mobile/src/lib/components/auth/OtpVerify.svelte
  - apps/mobile/src/lib/components/auth/AuthGate.svelte
key_decisions:
  - Auth i18n keys were added during T04 component creation rather than as a separate step — components were built with m.auth_*() calls from the start, avoiding a hardcoded-then-replace cycle
patterns_established:
  - Auth i18n keys use auth_ prefix (auth_phone_*, auth_otp_*, auth_error_*) consistent with existing chat_ prefix pattern
observability_surfaces:
  - none
duration: 5m
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T06: Verified i18n keys for auth/OTP UI across all 5 locales

**All auth/OTP UI strings confirmed internationalized in de/en/es/fr/it with matching key sets, correct parameters, and proper accent marks — T04 had already wired m.auth_*() calls during component creation.**

## What Happened

Audited all 3 auth components (PhoneInput, OtpVerify, AuthGate) and the layout file for hardcoded strings. Found that T04 already implemented the i18n integration — all components use `m.auth_*()` calls, and all 5 locale files contain the 15 auth keys (auth_phone_title, auth_phone_description, auth_phone_placeholder, auth_phone_submit, auth_phone_submitting, auth_otp_title, auth_otp_description, auth_otp_resend, auth_otp_resend_countdown, auth_otp_back, auth_otp_verifying, auth_error_rate_limited, auth_error_invalid_code, auth_error_generic, plus chat_auth_required_title and chat_auth_required_description for the layout gate).

All 5 locale files have exactly 29 keys each. Parameters ({phone}, {seconds}) match across all locales. German uses proper Umlaute (ä, ö, ü). French and Spanish use proper accent marks (é, è, ê, ó, í, etc.). Italian uses proper accent marks (è, à).

## Verification

- `cd apps/mobile/messages && for f in *.json; do echo -n "$f: " && jq 'keys | length' "$f"; done` — all 5 files show 29 keys ✅
- `jq -r 'keys[]' de.json | sort > /tmp/de_keys.txt && for lang in en es fr it; do diff /tmp/de_keys.txt <(jq -r 'keys[]' $lang.json | sort); done` — zero diff output ✅
- Parameter check: all 5 files have identical `{phone}` (1 usage) and `{seconds}` (2 usages) ✅
- `grep` for hardcoded user-visible strings in auth components — none found ✅
- `pnpm --filter mobile build` — succeeds with no errors ✅
- `pnpm --filter web build` — succeeds ✅
- `pnpm --filter @repo/db test` — 177 tests pass ✅

### Slice-level verification status (final task — all must pass):
- ✅ `pnpm --filter @repo/db test` — 177 tests pass (no regression)
- ✅ `pnpm --filter web build` — no TypeScript/build errors
- ✅ `pnpm --filter mobile build` — no TypeScript/build errors
- ⏭️ curl-based API verification — previously verified in T02/T05 (requires running server)
- ⏭️ AI context enrichment — previously verified in T05 (requires running server + DB)

## Diagnostics

Key count verification: `cd apps/mobile/messages && for f in *.json; do echo -n "$f: " && jq 'keys | length' "$f"; done`
Grep for auth keys: `grep 'auth_' apps/mobile/messages/de.json | wc -l` (expect 14 auth-prefixed keys)

## Deviations

T04 had already added all i18n keys and wired components with m.auth_*() calls during initial component creation, so T06 became a verification-only task rather than requiring implementation work.

## Known Issues

None

## Files Created/Modified

No files modified — all i18n work was completed in T04. This task verified the existing state.
