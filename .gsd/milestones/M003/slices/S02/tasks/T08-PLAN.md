---
estimated_steps: 3
estimated_files: 2
---

# T08: i18n — web locales (de, en)

**Slice:** S02 — Stripe Deposits & Cancellation Policy
**Milestone:** M003

## Description

Add all admin deposit settings and payment-related i18n keys to both web locale files. Covers the settings page (section title, field labels, descriptions, validation messages, save button, toast messages), deposit status labels for appointment views, and any payment-related admin strings.

## Steps

1. Define the key set: admin settings page (settings_title, settings_deposit_section, settings_deposit_required_label, settings_deposit_required_description, settings_deposit_amount_label, settings_deposit_amount_description, settings_cutoff_hours_label, settings_cutoff_hours_description, settings_save, settings_saved_success), deposit status labels (deposit_status_pending, deposit_status_captured, deposit_status_refunded, deposit_status_forfeited, deposit_status_failed), deposit display (deposit_amount_label, deposit_policy_info). Add all to `apps/web/messages/de.json` first.
2. Translate all new keys to en. Use context from DepositSettingsForm.svelte for accurate translations.
3. Verify both files have identical key sets.

## Must-Haves

- [ ] All new admin/deposit keys added to de.json (base locale)
- [ ] All keys translated to en
- [ ] Both locale files have identical key sets

## Verification

- `jq 'keys | length' apps/web/messages/de.json` equals `jq 'keys | length' apps/web/messages/en.json`
- `diff <(jq -r 'keys[]' apps/web/messages/de.json | sort) <(jq -r 'keys[]' apps/web/messages/en.json | sort)` — no differences

## Inputs

- T04 output: DepositSettingsForm.svelte with i18n key references
- Existing web locale files at 171 keys each (from S01)
- Base locale is `de` per AGENTS.md

## Expected Output

- `apps/web/messages/de.json` — ~17 new keys added
- `apps/web/messages/en.json` — same keys, English translations

## Observability Impact

This task is i18n-only and adds no runtime signals, logs, or metrics. The observable effect is purely static: new translation keys in locale JSON files. A future agent can verify coverage by comparing key sets across locale files (`jq 'keys[]' de.json | grep admin_deposit`). Missing or mismatched keys surface as build-time paraglide compilation errors or runtime `undefined` message function calls.
