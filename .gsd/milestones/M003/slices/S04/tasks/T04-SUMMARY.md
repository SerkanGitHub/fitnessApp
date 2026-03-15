---
id: T04
parent: S04
milestone: M003
provides:
  - 3 new i18n keys (legal_section_title, privacy_policy_link, terms_of_service_link) in all 5 mobile locale files
  - Clean monorepo build (3/3 packages) confirming zero regressions for S04
key_files:
  - apps/mobile/messages/de.json
  - apps/mobile/messages/en.json
  - apps/mobile/messages/es.json
  - apps/mobile/messages/fr.json
  - apps/mobile/messages/it.json
key_decisions: []
patterns_established: []
observability_surfaces:
  - "none — static i18n keys; verification is build-time only"
duration: 5m
verification_result: passed
completed_at: 2026-03-14
blocker_discovered: false
---

# T04: Add mobile i18n keys for privacy/terms links and run final build verification

**Added 3 i18n keys (legal_section_title, privacy_policy_link, terms_of_service_link) to all 5 mobile locale files and verified full monorepo build with zero regressions — completing S04 and M003.**

## What Happened

Added three new keys to all 5 mobile locale files (de, en, es, fr, it):
- `legal_section_title` — "Rechtliches" / "Legal" / "Legal" / "Mentions légales" / "Note legali"
- `privacy_policy_link` — "Datenschutzrichtlinie" / "Privacy Policy" / "Política de privacidad" / "Politique de confidentialité" / "Informativa sulla privacy"
- `terms_of_service_link` — "Nutzungsbedingungen" / "Terms of Service" / "Términos de servicio" / "Conditions d'utilisation" / "Termini di servizio"

All files now have 79 keys (76 + 3 new). German uses proper Umlaute, French/Spanish/Italian have correct accent marks. Ran full monorepo build and all slice-level verification checks.

## Verification

**Must-haves:**
- ✅ 3 new keys added to all 5 mobile locale files (79 each)
- ✅ All 5 mobile locale files have identical key counts (79)
- ✅ Web de.json and en.json have identical key counts (251)
- ✅ `pnpm turbo build` passes — 3 successful, 0 failed
- ✅ Zero merge conflict markers (`grep -rl '<<<<<<' apps/ packages/` — empty)

**Slice-level verification (10/10 pass — final task):**
- ✅ Android project exists at `apps/mobile/android/app/build.gradle`
- ✅ Firebase entries preserved in Package.swift
- ✅ Android notification channel in push.ts
- ✅ Branded source assets (logo.png, splash.png)
- ✅ Legal pages (/privacy, /terms)
- ✅ Fastlane config (Appfile, Matchfile, Fastfile)
- ✅ Store metadata (de-DE, en-US for both platforms)
- ✅ Submission guide (SUBMISSION-GUIDE.md)
- ✅ Build green (3/3)
- ✅ i18n parity (mobile 5×79, web 2×251)

## Diagnostics

None — this task adds static i18n keys with no runtime behavior. Verify via:
- `grep 'privacy_policy_link\|terms_of_service_link\|legal_section_title' apps/mobile/messages/de.json`
- `for f in apps/mobile/messages/*.json; do echo -n "$(basename $f): "; jq 'keys | length' "$f"; done`

## Deviations

None.

## Known Issues

Pre-existing Svelte warnings (state_referenced_locally, a11y_label_has_associated_control) appear during build but are non-blocking — they existed before S04 and are not regressions.

## Files Created/Modified

- `apps/mobile/messages/de.json` — added 3 new i18n keys (legal_section_title, privacy_policy_link, terms_of_service_link)
- `apps/mobile/messages/en.json` — added 3 new i18n keys
- `apps/mobile/messages/es.json` — added 3 new i18n keys
- `apps/mobile/messages/fr.json` — added 3 new i18n keys
- `apps/mobile/messages/it.json` — added 3 new i18n keys
- `.gsd/milestones/M003/slices/S04/tasks/T04-PLAN.md` — added Observability Impact section (pre-flight fix)
