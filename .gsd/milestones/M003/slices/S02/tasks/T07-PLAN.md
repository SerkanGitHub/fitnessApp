---
estimated_steps: 3
estimated_files: 5
---

# T07: i18n — mobile locales (de, en, es, fr, it)

**Slice:** S02 — Stripe Deposits & Cancellation Policy
**Milestone:** M003

## Description

Add all deposit, payment, and cancellation policy i18n keys to all 5 mobile locale files. Keys cover the payment form UI (title, pay button, processing state, success/error messages), cancellation policy information (deposit forfeit warning, refund confirmation, cutoff info), and deposit status displays. German (de) is the base locale — add keys there first, then translate to en, es, fr, it.

## Steps

1. Define the key set needed: payment form (pay_deposit_title, pay_deposit_button, pay_deposit_processing, pay_deposit_success, pay_deposit_error, pay_deposit_amount, pay_deposit_dev_bypass), cancellation policy (cancel_deposit_refunded, cancel_deposit_forfeited, cancel_deposit_cutoff_info), deposit status (deposit_status_pending, deposit_status_captured, deposit_status_refunded, deposit_status_forfeited). Add all keys to `apps/mobile/messages/de.json` first.
2. Translate all new keys to en, es, fr, it — maintaining proper Umlaute for de, accent marks for fr/es/it. Look at key usage context in PaymentForm.svelte and chat page for context-specific meaning.
3. Verify all 5 files have identical key sets: compare key counts and run diff on sorted key lists.

## Must-Haves

- [ ] All new payment/deposit/cancellation keys added to de.json (base locale)
- [ ] All keys translated to en, es, fr, it with proper diacritics
- [ ] All 5 locale files have identical key sets
- [ ] Key count matches across all files

## Verification

- `for f in apps/mobile/messages/*.json; do echo "$f: $(jq 'keys | length' $f)"; done` — all 5 files show same count
- `jq -r 'keys[]' apps/mobile/messages/de.json | sort > /tmp/de_keys.txt && for lang in en es fr it; do diff /tmp/de_keys.txt <(jq -r 'keys[]' apps/mobile/messages/$lang.json | sort); done` — no differences

## Inputs

- T05 output: PaymentForm.svelte component with i18n key references
- Existing mobile locale files at 57 keys each (from S01)
- Base locale is `de` per AGENTS.md

## Expected Output

- `apps/mobile/messages/de.json` — ~13 new keys added
- `apps/mobile/messages/en.json` — same keys, English translations
- `apps/mobile/messages/es.json` — same keys, Spanish translations
- `apps/mobile/messages/fr.json` — same keys, French translations
- `apps/mobile/messages/it.json` — same keys, Italian translations

## Observability Impact

This task adds static i18n key definitions only — no runtime behavior changes.

- **Inspection:** Verify key presence via `jq 'keys[]' apps/mobile/messages/<lang>.json | grep pay_deposit` or `grep cancel_deposit`.
- **Failure visibility:** Missing or mismatched keys surface as paraglide compile errors or blank UI strings at runtime. Run `pnpm paraglide:compile` in the mobile app to detect missing keys.
- **No new runtime signals.** The keys are consumed by PaymentForm.svelte and chat page components; logging is handled by those components (T05/T06).
