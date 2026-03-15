---
estimated_steps: 4
estimated_files: 4
---

# T02: Create privacy policy and terms of service web pages

**Slice:** S04 — App Store Submission & Launch Polish
**Milestone:** M003

## Description

Create `/privacy` and `/terms` web routes with comprehensive legal content. Both App Store and Google Play require a live privacy policy URL. Stripe requires a privacy policy for payment processing. Content covers all data collection and third-party services used by CUTTIME. All text is internationalized via paraglide (de base locale, en translation). No emojis per AGENTS.md.

## Steps

1. **Add i18n keys to `apps/web/messages/de.json`**: Add keys for privacy policy and terms of service page content. Structure as section headers + body paragraphs. Key groups: `privacy_*` (title, intro, data collection sections for phone, push, SMS, payments, AI chat, analytics, data retention, rights, contact) and `terms_*` (title, intro, service description, user obligations, payments, cancellation, liability, changes, governing law, contact). Keep the German text as the authoritative source.

2. **Add matching i18n keys to `apps/web/messages/en.json`**: Translate all privacy and terms keys to English. Ensure parameter names match exactly.

3. **Create `/privacy` route** at `apps/web/src/routes/privacy/+page.svelte`: Render the privacy policy using paraglide message functions. Use a clean, readable layout with proper headings (h1, h2), paragraphs, and lists. Style with tailwind: `max-w-3xl mx-auto py-12 px-4` container, prose-like typography. Include a "Last updated" date. Link to `/terms` at the bottom.

4. **Create `/terms` route** at `apps/web/src/routes/terms/+page.svelte`: Same layout pattern as privacy. Render terms of service content. Link to `/privacy` at the bottom.

## Must-Haves

- [ ] `/privacy` route exists with comprehensive privacy policy covering phone, push (Firebase), SMS (Twilio), payments (Stripe), AI (OpenAI), analytics
- [ ] `/terms` route exists with terms of service covering service description, user obligations, payments, cancellation policy, liability
- [ ] All text uses paraglide i18n (no hardcoded strings)
- [ ] de.json and en.json have identical key sets
- [ ] No emojis in any content
- [ ] `pnpm turbo build` passes

## Verification

- `ls apps/web/src/routes/privacy/+page.svelte apps/web/src/routes/terms/+page.svelte` — both pages exist
- `jq 'keys | length' apps/web/messages/de.json` equals `jq 'keys | length' apps/web/messages/en.json` — key parity
- `grep -c 'privacy_' apps/web/messages/de.json` — privacy keys present (expect 15+)
- `grep -c 'terms_' apps/web/messages/de.json` — terms keys present (expect 10+)
- `pnpm turbo build` — build passes

## Observability Impact

- **New inspection surfaces:** `/privacy` and `/terms` web routes are viewable in any browser. These are static content pages — no API calls, no state, no async behavior.
- **Failure signals:** Build failure via `pnpm turbo build` if i18n keys are mismatched or Svelte syntax is invalid. Missing keys surface as TypeScript errors during compilation.
- **How a future agent inspects:** Open `/privacy` or `/terms` in the browser to verify content renders. Check `apps/web/messages/de.json` and `en.json` key parity with `jq 'keys | length'`. Grep for `privacy_` and `terms_` prefixes to confirm key groups exist.
- **No runtime behavior:** These are purely static rendered pages with no client-side interactivity beyond links.

## Inputs

- `apps/web/src/routes/+layout.svelte` — root layout for public pages (simple flex container)
- `apps/web/messages/de.json` — currently 207 keys, extend with privacy + terms
- `apps/web/messages/en.json` — currently 207 keys, must stay in sync
- S02 summary — Stripe is used for deposits (mention in privacy)
- S01 summary — Firebase (push), Twilio (SMS) are used (mention in privacy)
- M002/S01 — OpenAI is used for AI chat (mention in privacy)

## Expected Output

- `apps/web/src/routes/privacy/+page.svelte` — privacy policy page
- `apps/web/src/routes/terms/+page.svelte` — terms of service page
- `apps/web/messages/de.json` — extended with ~25 privacy + terms keys
- `apps/web/messages/en.json` — extended with matching ~25 keys
