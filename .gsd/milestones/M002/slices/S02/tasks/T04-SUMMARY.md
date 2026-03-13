---
id: T04
parent: S02
milestone: M002
provides:
  - OTP verification UI flow with phone input step and 6-digit code entry step
  - AuthGate orchestrator component managing phone→OTP→chat transitions
  - i18n keys for auth flow in all 5 locales (de, en, es, fr, it)
key_files:
  - apps/mobile/src/lib/components/auth/PhoneInput.svelte
  - apps/mobile/src/lib/components/auth/OtpVerify.svelte
  - apps/mobile/src/lib/components/auth/AuthGate.svelte
  - apps/mobile/src/routes/+layout.svelte
key_decisions:
  - "AuthGate uses simple state variable ('phone' | 'otp') rather than a full state machine library — flow is linear with only 2 steps and no parallel states"
  - "Layout auth state uses a reactive $state boolean (isAuthenticated) plus direct mutation of the context object — avoids full page reload on successful auth while preserving context for child components"
  - "60-second cooldown timer started immediately after successful OTP request — UX pattern matching standard OTP flows, with server-side rate limit (429) as fallback"
patterns_established:
  - "Auth UI components follow props-driven pattern: parent (AuthGate) owns all state/API calls, child components (PhoneInput, OtpVerify) are pure presentational with callback props"
  - "Auth i18n keys use 'auth_' prefix (auth_phone_*, auth_otp_*, auth_error_*) — separate namespace from chat_* keys"
observability_surfaces:
  - "Network tab shows request-otp and verify-otp API calls with full request/response"
  - "Error messages render in UI for all failure states (rate limit, invalid code, generic error)"
  - "Rate limit countdown visible to user as 'Erneut senden in X Sekunden'"
duration: 25min
verification_result: passed
completed_at: 2026-03-12
blocker_discovered: false
---

# T04: Build OTP verification screen with phone input and 6-digit code entry

**Built 2-step OTP verification UI (phone input → 6-digit code entry) using shadcn Card/InputOTP components, wired into layout auth gate with dev bypass (000000) working end-to-end.**

## What Happened

Created three auth components in `apps/mobile/src/lib/components/auth/`:

1. **PhoneInput.svelte** — Card-based phone number input with tel type, placeholder hint (+49 151 ...), submit button with loading spinner state, and inline error display.

2. **OtpVerify.svelte** — Card showing the target phone number, 6-slot InputOTP from shadcn (split 3-separator-3), auto-submit via `onComplete` when all digits entered, resend button with countdown timer, back link, loading/error states.

3. **AuthGate.svelte** — Orchestrates the 2-step flow with 'phone'|'otp' state. Calls request-otp and verify-otp via mobileFetch with tenant context. On success: saves device token + customer profile via auth module, calls `onAuthenticated` callback. Handles 429 rate limit (parses retryAfter), invalid code, and generic errors.

Updated `+layout.svelte` to replace the T03 auth placeholder with the real AuthGate component. Added CUTTIME branding header above the auth card. The `handleAuthenticated` callback mutates the context object in place and flips a reactive `isAuthenticated` state to transition from auth gate to chat view without page reload.

Added 12 new i18n keys across all 5 locales (de, en, es, fr, it) — all files now have 29 keys in sync.

## Verification

- `pnpm --filter mobile build` — passed, no TypeScript errors
- `pnpm --filter web build` — passed, no errors
- `pnpm --filter @repo/db test` — 177/177 tests passing
- Visual flow in browser: auth gate renders phone input → entered "+49 151 12345678" → clicked "Code anfordern" → transitioned to OTP step with 6-digit input → entered 000000 → verify-otp returned 200 → chat view appeared at /chat
- Network logs confirmed: POST request-otp → 200, POST verify-otp → 200
- i18n sync: all 5 locale files have identical 29 keys

### Slice-level checks (intermediate — T04 of T08):
- ✅ `pnpm --filter @repo/db test` — 177 tests pass
- ✅ `pnpm --filter web build` — passes
- ✅ `pnpm --filter mobile build` — passes (OTP screen compiles)
- ✅ Visual: phone input → OTP → 000000 → chat appears
- ⏳ curl auth endpoints — not re-tested (verified in T02)
- ⏳ curl POST /api/chat with x-device-token — not yet built (T05+)

## Diagnostics

- **Network tab**: API requests to `/api/auth/request-otp` and `/api/auth/verify-otp` visible with full request/response payloads
- **Component state**: AuthGate step visible in Svelte devtools (`step: 'phone' | 'otp'`), error/loading/resendCooldown reactive state
- **Error display**: All API error states render as inline text below the relevant input (phone input or OTP input)
- **Rate limit**: 429 responses parsed for `retryAfter` seconds, displayed as countdown text

## Deviations

None.

## Known Issues

None.

## Files Created/Modified

- `apps/mobile/src/lib/components/auth/PhoneInput.svelte` — phone number input component with Card layout, tel input, loading/error states
- `apps/mobile/src/lib/components/auth/OtpVerify.svelte` — 6-digit OTP entry using shadcn InputOTP, resend with countdown, back link
- `apps/mobile/src/lib/components/auth/AuthGate.svelte` — orchestrates phone→OTP flow, handles API calls, saves auth state
- `apps/mobile/src/routes/+layout.svelte` — replaced auth placeholder with AuthGate, added CUTTIME branding, reactive auth state transition
- `apps/mobile/messages/de.json` — added 12 auth i18n keys (base locale)
- `apps/mobile/messages/en.json` — added 12 auth i18n keys
- `apps/mobile/messages/es.json` — added 12 auth i18n keys
- `apps/mobile/messages/fr.json` — added 12 auth i18n keys
- `apps/mobile/messages/it.json` — added 12 auth i18n keys
