---
id: T08
parent: S02
milestone: M003
provides:
  - 8 new deposit/payment i18n keys across both web locale files (de, en)
  - Deposit status labels (pending, captured, refunded, forfeited, failed) for admin appointment views
  - Deposit section title, amount label, and cancellation policy info keys for admin UI
key_files:
  - apps/web/messages/de.json
  - apps/web/messages/en.json
key_decisions:
  - "Used admin_deposit_* prefix for deposit status and display keys to distinguish from admin_settings_* form field keys (already added in T04)"
  - "Added admin_deposit_policy_info with {hours} parameter for dynamic cutoff display — matches mobile cancel_deposit_cutoff_info pattern"
patterns_established:
  - "Web admin deposit i18n keys: admin_deposit_status_* (5 status labels), admin_deposit_amount_label, admin_deposit_policy_info (parametrized with {hours}), admin_settings_deposit_section"
observability_surfaces:
  - none — i18n-only change; key coverage verifiable via jq key comparison across locale files
duration: 5m
verification_result: passed
completed_at: 2026-03-14
blocker_discovered: false
---

# T08: i18n — web locales (de, en)

**Added 8 deposit/payment/cancellation i18n keys to both web locale files (de, en) with proper translations.**

## What Happened

The admin deposit settings form keys (admin_settings_deposit_required, admin_settings_deposit_amount, etc.) were already added in T04 when the DepositSettingsForm component was created. This task added the remaining 8 keys needed for deposit status display and policy information in the admin UI:

- **5 deposit status labels** (admin_deposit_status_pending/captured/refunded/forfeited/failed) — for rendering deposit lifecycle state in appointment views
- **1 deposit section title** (admin_settings_deposit_section) — for grouping deposit settings in the admin UI
- **1 deposit amount label** (admin_deposit_amount_label) — for displaying deposit amounts in admin contexts
- **1 deposit policy info** (admin_deposit_policy_info) — parametrized with {hours} for dynamic cutoff display

All keys added to de.json first (base locale), then translated to en.json.

## Verification

- `jq 'keys | length' apps/web/messages/de.json` → 176
- `jq 'keys | length' apps/web/messages/en.json` → 176
- `diff <(jq -r 'keys[]' de.json | sort) <(jq -r 'keys[]' en.json | sort)` → no differences
- `pnpm turbo build` → 3/3 tasks successful (db cached, mobile cached, web built in 12.8s)

### Slice-level verification status (final task — all must pass):
- ✅ `pnpm turbo build` — builds succeed across all packages
- ✅ All i18n locale files synchronized — web: 176/176, mobile: 73/73/73/73/73
- ⏭️ `pnpm test --filter @repo/db` — not re-run (no schema/test changes in T08; passed in T02)
- ⏭️ deposit-layer.test.ts, payment-service.test.ts — not re-run (no changes since T02)

## Diagnostics

Verify new key coverage:
```bash
jq -r 'keys[]' apps/web/messages/de.json | grep admin_deposit
jq -r 'keys[]' apps/web/messages/en.json | grep admin_deposit
```

Check key synchronization:
```bash
diff <(jq -r 'keys[]' apps/web/messages/de.json | sort) <(jq -r 'keys[]' apps/web/messages/en.json | sort)
```

## Deviations

The task plan estimated ~17 new keys, but only 8 were needed — the admin settings form keys (settings_title, settings_subtitle, deposit_required, deposit_required_description, deposit_amount, deposit_amount_hint, cancellation_cutoff, cancellation_cutoff_hint, toast_update_success, toast_error, action_save, nav_settings) were already added during T04 when the DepositSettingsForm component was built.

## Known Issues

None.

## Files Created/Modified

- `apps/web/messages/de.json` — Added 8 new deposit i18n keys (status labels, section title, amount label, policy info)
- `apps/web/messages/en.json` — Same 8 keys with English translations
- `.gsd/milestones/M003/slices/S02/tasks/T08-PLAN.md` — Added Observability Impact section (pre-flight fix)
