---
id: T02
parent: S04
milestone: M003
provides:
  - /privacy route with comprehensive DSGVO-compliant privacy policy
  - /terms route with terms of service covering all CUTTIME functionality
  - 43 new i18n keys (privacy_* and terms_*) in de.json and en.json
key_files:
  - apps/web/src/routes/privacy/+page.svelte
  - apps/web/src/routes/terms/+page.svelte
  - apps/web/messages/de.json
  - apps/web/messages/en.json
key_decisions: []
patterns_established:
  - Legal page pattern: static Svelte page using paraglide m.* functions, max-w-3xl container, h1+h2 sections, cross-linked at bottom
observability_surfaces:
  - /privacy and /terms are static pages viewable in browser — no runtime signals, no API calls
  - Build failure via `pnpm turbo build` surfaces if i18n keys mismatch or Svelte syntax breaks
duration: 8m
verification_result: passed
completed_at: 2026-03-14
blocker_discovered: false
---

# T02: Create privacy policy and terms of service web pages

**Added /privacy and /terms web routes with fully internationalized legal content covering all CUTTIME data collection and third-party services (Firebase, Twilio, Stripe, OpenAI).**

## What Happened

1. Added 25 `privacy_*` keys and 21 `terms_*` keys (46 total new keys, but 3 are shared-pattern like `_title`/`_contact`) to `apps/web/messages/de.json` as authoritative German source. Privacy policy covers: phone number collection, push notifications (Firebase), SMS (Twilio), payment processing (Stripe), AI chat (OpenAI), analytics, data retention, DSGVO rights, and contact. Terms cover: service description, user obligations, payments/deposits, cancellation policy, liability limitation, changes to terms, governing law, and contact.

2. Added matching English translations to `apps/web/messages/en.json` with identical key sets and parameter names.

3. Created `/privacy` route at `apps/web/src/routes/privacy/+page.svelte` using paraglide `m.*` message functions. Clean layout with `max-w-3xl mx-auto py-12 px-4`, proper h1/h2 headings, "Last updated" date, and link to `/terms`.

4. Created `/terms` route at `apps/web/src/routes/terms/+page.svelte` with same layout pattern, linking to `/privacy`.

5. Added Observability Impact section to T02-PLAN.md per pre-flight requirement.

## Verification

- `ls apps/web/src/routes/privacy/+page.svelte apps/web/src/routes/terms/+page.svelte` — both exist (PASS)
- `jq 'keys | length'` — de.json: 251, en.json: 251 — key parity (PASS)
- `grep -c 'privacy_'` de.json — 25 keys (>15 required) (PASS)
- `grep -c 'terms_'` de.json — 21 keys (>10 required) (PASS)
- `pnpm turbo build` — all 3 packages build successfully (PASS)
- No emojis in any content (PASS)
- All text uses paraglide i18n, no hardcoded strings (PASS)

### Slice-level checks (T02 is intermediate):
- [x] Android project exists (T01)
- [x] Firebase entries preserved (T01)
- [x] Android notification channel present (T01)
- [x] Branded source assets exist (T01)
- [x] Legal pages exist (T02)
- [ ] Fastlane config (T03)
- [ ] Store metadata (T03)
- [ ] Submission guide (T03)
- [x] Build passes
- [x] i18n key parity (web de=en=251)

## Diagnostics

- Open `/privacy` or `/terms` in browser to verify content renders with correct locale
- Check key parity: `jq 'keys | length' apps/web/messages/de.json` vs en.json
- Grep key groups: `grep -c 'privacy_\|terms_' apps/web/messages/de.json`
- No runtime behavior — purely static rendered pages

## Deviations

None.

## Known Issues

None.

## Files Created/Modified

- `apps/web/src/routes/privacy/+page.svelte` — new privacy policy page
- `apps/web/src/routes/terms/+page.svelte` — new terms of service page
- `apps/web/messages/de.json` — extended from 208 to 251 keys (+43 privacy/terms keys)
- `apps/web/messages/en.json` — extended from 208 to 251 keys (+43 matching translations)
- `.gsd/milestones/M003/slices/S04/tasks/T02-PLAN.md` — added Observability Impact section
