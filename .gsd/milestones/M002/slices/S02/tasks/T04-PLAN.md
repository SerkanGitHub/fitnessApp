---
estimated_steps: 4
estimated_files: 5
---

# T04: Build OTP verification screen with phone input and 6-digit code entry

**Slice:** S02 — Customer Identity, OTP & Preferences
**Milestone:** M002

## Description

Build the user-facing OTP verification flow as a 2-step entry gate in the mobile app. Step 1: phone number input with E.164 format hint. Step 2: 6-digit OTP input using the existing `input-otp` shadcn component. Handles loading, error, and rate limit states. On success, stores device token and transitions to chat. Uses shadcn components for premium aesthetic (R021).

## Steps

1. Create `apps/mobile/src/lib/components/auth/PhoneInput.svelte`: Card-based layout with title, phone text input (type="tel", placeholder "+49 151 ..."), submit Button. Props: `onSubmit: (phone: string) => void`, `loading: boolean`, `error: string | null`. Show error below input when present. Disable button during loading. Validate non-empty input before submit.
2. Create `apps/mobile/src/lib/components/auth/OtpVerify.svelte`: Card-based layout showing the phone number being verified, 6-slot InputOTP component from `@repo/ui`, auto-submit when all 6 digits entered. Props: `phone: string`, `onVerify: (code: string) => void`, `onResend: () => void`, `onBack: () => void`, `loading: boolean`, `error: string | null`, `resendCooldown: number`. Show "resend" button with countdown timer when rate-limited. Show error below OTP input. "Back" link to return to phone input.
3. Create `apps/mobile/src/lib/components/auth/AuthGate.svelte`: Orchestrates the 2-step flow. State machine: `'phone' | 'otp'`. On phone submit: call `/api/auth/request-otp` via mobileFetch → if success, transition to OTP step. On OTP verify: call `/api/auth/verify-otp` → if success, save device token via auth module, update customer context, emit `onAuthenticated` callback. Handle API errors: show in respective component. Handle rate limit (429): parse retryAfter, show in PhoneInput. Use tenant context for API calls.
4. Wire AuthGate into `apps/mobile/src/routes/+layout.svelte`: Replace the auth gate placeholder from T03 with the real AuthGate component. Pass `onAuthenticated` callback that updates layout state to show chat. Center the auth gate vertically with the CUTTIME branding/logo above.

## Must-Haves

- [ ] Phone input accepts international format, submits to request-otp
- [ ] 6-digit OTP input auto-submits, uses shadcn input-otp component
- [ ] Loading states on both steps (button disabled + spinner or loading text)
- [ ] Error messages display below inputs (API errors, rate limit, invalid code)
- [ ] Rate limit state shows countdown ("Erneut senden in X Sekunden")
- [ ] Back button on OTP step returns to phone input
- [ ] Successful verification saves token + updates context + shows chat
- [ ] Premium aesthetic using Card, Button, Input, InputOTP from shadcn

## Verification

- `pnpm --filter mobile build` — no TypeScript errors
- Visual: auth gate renders phone input → enter number → transitions to OTP → enter 000000 → chat appears

## Observability Impact

- Signals added/changed: None (UI component, no server-side signals)
- How a future agent inspects this: Browser devtools network tab shows request-otp and verify-otp calls; component state visible in Svelte devtools
- Failure state exposed: Error messages rendered in UI; rate limit countdown visible to user

## Inputs

- `apps/mobile/src/lib/auth.ts` — T03's device token persistence (saveDeviceToken)
- `apps/mobile/src/lib/customer-context.ts` — T03's customer context (setCustomer)
- `apps/mobile/src/lib/api.ts` — T03's mobileFetch with auth support
- `apps/mobile/src/routes/+layout.svelte` — T03's auth gate conditional
- `packages/ui/src/components/ui/input-otp/` — existing shadcn input-otp component
- T02's auth endpoints — consumed via API calls from AuthGate

## Expected Output

- `apps/mobile/src/lib/components/auth/PhoneInput.svelte` — phone number input component
- `apps/mobile/src/lib/components/auth/OtpVerify.svelte` — OTP code entry component
- `apps/mobile/src/lib/components/auth/AuthGate.svelte` — orchestrating auth flow component
- `apps/mobile/src/routes/+layout.svelte` — updated with real AuthGate wiring
