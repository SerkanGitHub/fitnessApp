---
id: T07
parent: S02
milestone: M003
provides:
  - 16 new deposit/payment/cancellation i18n keys across all 5 mobile locale files (de, en, es, fr, it)
  - Complete coverage for PaymentForm UI, cancellation policy messages, and deposit status labels
key_files:
  - apps/mobile/messages/de.json
  - apps/mobile/messages/en.json
  - apps/mobile/messages/es.json
  - apps/mobile/messages/fr.json
  - apps/mobile/messages/it.json
key_decisions:
  - "Added 16 keys (vs plan's ~13) to cover all PaymentForm hardcoded strings including retry button, dev info text, and separate error message key"
  - "Key naming follows existing conventions: pay_deposit_* for payment form, cancel_deposit_* for cancellation policy, deposit_status_* for status labels"
patterns_established:
  - "Deposit i18n key groups: pay_deposit_* (10 keys), cancel_deposit_* (3 keys), deposit_status_* (4 keys) — matches PaymentForm.svelte UI states and cancellation handler outcomes"
  - "Parametrized keys use {amount} for formatted currency amounts and {hours} for cutoff duration — consistent across all locales"
observability_surfaces:
  - "none — static i18n key definitions only; missing keys would surface as paraglide compile errors or blank strings at runtime"
duration: ~10 minutes
verification_result: passed
completed_at: 2026-03-14
blocker_discovered: false
---

# T07: i18n — mobile locales (de, en, es, fr, it)

**Added 16 deposit/payment/cancellation i18n keys to all 5 mobile locale files with proper translations and diacritics.**

## What Happened

Defined 16 new i18n keys covering three groups: payment form UI (pay_deposit_title, pay_deposit_button, pay_deposit_processing, pay_deposit_success, pay_deposit_error, pay_deposit_retry, pay_deposit_amount, pay_deposit_dev_bypass, pay_deposit_dev_info), cancellation policy (cancel_deposit_cutoff_info, cancel_deposit_refunded, cancel_deposit_forfeited), and deposit status labels (deposit_status_pending, deposit_status_captured, deposit_status_refunded, deposit_status_forfeited). Added all keys to de.json first (base locale), then translated to en, es, fr, it with proper Umlaute (de), accent marks (fr/es/it), and context-specific meaning derived from PaymentForm.svelte hardcoded strings and cancellation handler outcomes.

## Verification

- **Key count:** All 5 locale files at 73 keys (57 original + 16 new) — verified via `jq 'keys | length'`
- **Key identity:** `diff` on sorted key lists between de.json and en/es/fr/it — zero differences
- **Parameter consistency:** All parametrized keys ({amount}, {hours}) verified identical across all 5 locales
- **Valid JSON:** All 5 files pass `jq empty` validation
- **Build:** `pnpm turbo build` succeeds across all 3 packages (3 successful, 3 total)
- **DB tests:** Fail due to no local PostgreSQL (ECONNREFUSED) — infrastructure issue, not code regression
- **Web locales:** Unaffected, still synchronized at 168 keys each

## Diagnostics

- Verify new keys: `jq 'keys[]' apps/mobile/messages/de.json | grep -E 'pay_deposit|cancel_deposit|deposit_status'`
- Check key synchronization: `for f in apps/mobile/messages/*.json; do echo "$f: $(jq 'keys | length' $f)"; done`

## Deviations

Added 16 keys instead of the plan's estimated ~13. The extra 3 keys (pay_deposit_retry, pay_deposit_dev_info, pay_deposit_error as distinct from generic error) were needed to cover all hardcoded German strings in PaymentForm.svelte.

## Known Issues

None.

## Files Created/Modified

- `apps/mobile/messages/de.json` — 16 new deposit/payment/cancellation keys (base locale)
- `apps/mobile/messages/en.json` — English translations of all 16 new keys
- `apps/mobile/messages/es.json` — Spanish translations of all 16 new keys
- `apps/mobile/messages/fr.json` — French translations of all 16 new keys
- `apps/mobile/messages/it.json` — Italian translations of all 16 new keys
- `.gsd/milestones/M003/slices/S02/tasks/T07-PLAN.md` — Added Observability Impact section (pre-flight fix)
