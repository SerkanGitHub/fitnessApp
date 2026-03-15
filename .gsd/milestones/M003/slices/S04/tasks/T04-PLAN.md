---
estimated_steps: 5
estimated_files: 5
---

# T04: Add mobile i18n keys for privacy/terms links and run final build verification

**Slice:** S04 — App Store Submission & Launch Polish
**Milestone:** M003

## Description

Add privacy policy and terms of service link text keys to all 5 mobile locale files. Run final build verification to confirm no regressions across the entire monorepo. Verify i18n key synchronization across all locale files. This is the final task of S04 and M003 — it ensures the app is in a clean, buildable state ready for the user to complete manual submission steps.

## Steps

1. **Add mobile i18n keys** to all 5 locale files (`apps/mobile/messages/{de,en,es,fr,it}.json`): Add keys for `privacy_policy_link` ("Datenschutzrichtlinie" / "Privacy Policy" / ...), `terms_of_service_link` ("Nutzungsbedingungen" / "Terms of Service" / ...), and `legal_section_title` ("Rechtliches" / "Legal" / ...). Proper Umlaute for German, accent marks for French/Spanish/Italian.

2. **Verify mobile i18n parity**: Run key count comparison across all 5 files. Run key diff to confirm zero differences.

3. **Verify web i18n parity**: Run key count comparison between de.json and en.json. Run key diff to confirm zero differences.

4. **Run final build**: `pnpm turbo build` — all 3 packages must build successfully.

5. **Run final checks**: `grep -rl '<<<<<<' apps/ packages/` for merge conflict markers (expect empty). Verify all S04 deliverables exist via file listing.

## Must-Haves

- [ ] 3 new keys added to all 5 mobile locale files
- [ ] All 5 mobile locale files have identical key counts
- [ ] Web de.json and en.json have identical key counts
- [ ] `pnpm turbo build` passes (3/3 packages)
- [ ] Zero merge conflict markers in codebase

## Verification

- `for f in apps/mobile/messages/*.json; do echo -n "$(basename $f): "; jq 'keys | length' "$f"; done` — all 5 show same number
- `for f in apps/web/messages/*.json; do echo -n "$(basename $f): "; jq 'keys | length' "$f"; done` — both show same number
- `pnpm turbo build` — 3 successful, 0 failed
- `grep -rl '<<<<<<' apps/ packages/` — empty output

## Inputs

- `apps/mobile/messages/de.json` — currently 76 keys (source of truth)
- `apps/mobile/messages/en.json` — currently 76 keys
- `apps/mobile/messages/es.json` — currently 76 keys
- `apps/mobile/messages/fr.json` — currently 76 keys
- `apps/mobile/messages/it.json` — currently 76 keys
- T02 output — web i18n keys already added for privacy/terms page content

## Expected Output

- `apps/mobile/messages/de.json` — 79 keys (76 + 3 new)
- `apps/mobile/messages/en.json` — 79 keys
- `apps/mobile/messages/es.json` — 79 keys
- `apps/mobile/messages/fr.json` — 79 keys
- `apps/mobile/messages/it.json` — 79 keys
- Clean `pnpm turbo build` output confirming 3/3 packages successful

## Observability Impact

This task adds static i18n keys — no new runtime signals are introduced. Verification is purely build-time:

- **i18n key parity**: `jq 'keys | length'` across all 5 mobile locale files must return identical counts. Any mismatch indicates a missed key addition.
- **Build health**: `pnpm turbo build` is the single integration signal — a failure here means a regression was introduced somewhere in the monorepo.
- **Merge conflict markers**: `grep -rl '<<<<<<' apps/ packages/` must return empty. Non-empty output means unresolved conflicts.
- **Future agent inspection**: To verify this task's output, check that `privacy_policy_link`, `terms_of_service_link`, and `legal_section_title` keys exist in all 5 mobile locale files.
