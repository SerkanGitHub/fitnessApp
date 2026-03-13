---
estimated_steps: 3
estimated_files: 8
---

# T06: Add i18n keys for auth/OTP UI in all 5 locales

**Slice:** S02 — Customer Identity, OTP & Preferences
**Milestone:** M002

## Description

Internationalize all user-facing strings in the OTP verification screen and auth flow components. Add keys to `de.json` first (source of truth per AGENTS.md), then translate to en, es, fr, it. Replace hardcoded strings in auth components with `m.key()` calls. Verify key counts match across all locale files.

## Steps

1. Audit auth components (`PhoneInput.svelte`, `OtpVerify.svelte`, `AuthGate.svelte`) for all hardcoded strings. Define i18n keys with `auth_` prefix. Expected keys (~12-15): `auth_title`, `auth_subtitle`, `auth_phone_label`, `auth_phone_placeholder`, `auth_phone_submit`, `auth_phone_sending`, `auth_otp_title`, `auth_otp_subtitle` (with `{phone}` param), `auth_otp_verifying`, `auth_otp_resend`, `auth_otp_resend_countdown` (with `{seconds}` param), `auth_otp_back`, `auth_error_rate_limit` (with `{seconds}` param), `auth_error_invalid_code`, `auth_error_generic`, `auth_welcome_back` (with `{name}` param).
2. Add all keys to `apps/mobile/messages/de.json` with proper German translations (using Umlaute: ä, ö, ü). Then translate and add to `en.json`, `es.json`, `fr.json`, `it.json` — ensuring same keys, same parameter names, semantically equivalent translations. For German use natural phrasing ("Telefonnummer eingeben", "Code wird gesendet..."). Check context of each key by looking at component usage.
3. Replace all hardcoded strings in `PhoneInput.svelte`, `OtpVerify.svelte`, `AuthGate.svelte` (and layout.svelte if any auth-related strings) with `m.auth_*()` calls. Import `m` from `$lib/paraglide/messages`. Verify: run `cd apps/mobile/messages && for f in *.json; do echo -n "$f: " && jq 'keys | length' "$f"; done` to confirm all 5 files have identical key count. Run `pnpm --filter mobile build` to confirm no missing keys.

## Must-Haves

- [ ] All auth UI strings use i18n keys (no hardcoded user-visible text)
- [ ] de.json is source of truth — keys added there first
- [ ] All 5 locale files have identical key sets
- [ ] Parameter names match across all locales (e.g. `{phone}`, `{seconds}`, `{name}`)
- [ ] German translations use proper Umlaute (ä, ö, ü)
- [ ] French/Spanish/Italian translations use proper accent marks
- [ ] Key prefix is `auth_` for consistency with existing `chat_` prefix pattern

## Verification

- `cd apps/mobile/messages && for f in *.json; do echo -n "$f: " && jq 'keys | length' "$f"; done` — all 5 files show same count
- `pnpm --filter mobile build` — no TypeScript errors, no missing key warnings
- `jq -r 'keys[]' de.json | sort > /tmp/de_keys.txt && for lang in en es fr it; do diff /tmp/de_keys.txt <(jq -r 'keys[]' $lang.json | sort); done` — no diff output

## Observability Impact

- Signals added/changed: None — pure i18n, no runtime signals
- How a future agent inspects this: Key count verification command above; grep for `auth_` prefix in locale files
- Failure state exposed: None

## Inputs

- `apps/mobile/src/lib/components/auth/PhoneInput.svelte` — T04's phone input (strings to replace)
- `apps/mobile/src/lib/components/auth/OtpVerify.svelte` — T04's OTP verify (strings to replace)
- `apps/mobile/src/lib/components/auth/AuthGate.svelte` — T04's auth gate (strings to replace)
- `apps/mobile/messages/de.json` — existing keys from S01 (13 chat_ keys)
- AGENTS.md i18n guidelines — source of truth rules, Umlaute, verification commands

## Expected Output

- `apps/mobile/messages/de.json` — extended with ~12-15 auth_ keys
- `apps/mobile/messages/en.json` — extended with matching auth_ keys
- `apps/mobile/messages/es.json` — extended with matching auth_ keys
- `apps/mobile/messages/fr.json` — extended with matching auth_ keys
- `apps/mobile/messages/it.json` — extended with matching auth_ keys
- `apps/mobile/src/lib/components/auth/PhoneInput.svelte` — strings replaced with m.auth_*()
- `apps/mobile/src/lib/components/auth/OtpVerify.svelte` — strings replaced with m.auth_*()
- `apps/mobile/src/lib/components/auth/AuthGate.svelte` — strings replaced with m.auth_*()
