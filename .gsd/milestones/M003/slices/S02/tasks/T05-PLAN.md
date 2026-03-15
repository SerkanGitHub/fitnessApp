---
estimated_steps: 5
estimated_files: 6
---

# T05: Mobile Stripe payment form and chat integration

**Slice:** S02 — Stripe Deposits & Cancellation Policy
**Milestone:** M003

## Description

Build the customer-facing Stripe payment flow in the mobile app. When the AI creates a booking that requires a deposit, the tool result includes a `depositRequired` flag with payment details. The mobile chat UI detects this and renders a Stripe Payment Element inline. The customer completes payment, and the result is reflected in the chat. Includes dev-mode bypass that auto-completes without real Stripe.

## Steps

1. Install `@stripe/stripe-js` in mobile app: `pnpm --filter mobile add @stripe/stripe-js`.
2. Create `apps/mobile/src/lib/components/chat/PaymentForm.svelte` — accepts `clientSecret`, `amount`, `currency` props. Uses `loadStripe(publishableKey)` to initialize Stripe.js, creates Elements with `clientSecret`, mounts Payment Element in a container div via `$effect()` (ensures DOM exists). Handles `stripe.confirmPayment()` on submit. Shows loading spinner during processing, success checkmark on completion, error message on failure. Dev-mode bypass: when `PUBLIC_STRIPE_PUBLISHABLE_KEY` is not set or starts with `pk_test_`, show a "Dev Payment" button that immediately resolves as success without mounting real Stripe Elements. Dispatches `paymentComplete` or `paymentError` events.
3. Extend `apps/mobile/src/lib/components/chat/types.ts` — add `deposit_required` to `StreamEvent` union: `{ type: 'tool_result'; name: 'create_appointment'; result: { ..., depositRequired?: boolean, clientSecret?: string, amount?: number, currency?: string, depositId?: string } }`. Add `PaymentState` type for tracking payment form state.
4. Modify `apps/mobile/src/routes/chat/+page.svelte` — when a `tool_result` for `create_appointment` includes `depositRequired: true`, append a payment form entry to the chat. Render `PaymentForm` component inline after the booking confirmation message. On `paymentComplete`, add a success message to chat. On `paymentError`, show error and allow retry.
5. Extend the server-side `handleCreateAppointment` in `apps/web/src/lib/server/ai/tools.ts` — after creating the appointment, if tenant has `depositRequired: true`, call `createDepositIntent()` to create a PaymentIntent. Include `depositRequired: true`, `clientSecret`, `amount`, `currency`, `depositId` in the tool result returned to the client. This triggers the mobile payment UI.

## Must-Haves

- [ ] `@stripe/stripe-js` installed in mobile app
- [ ] PaymentForm component mounts Stripe Elements and handles payment confirmation
- [ ] Dev-mode bypass auto-completes payment without real Stripe
- [ ] Chat page detects deposit-required tool result and renders PaymentForm
- [ ] Server-side tool handler creates PaymentIntent when tenant requires deposit
- [ ] Payment success/error reflected in chat UI

## Verification

- In dev mode: create a booking for a tenant with deposit enabled → tool result includes `depositRequired: true` → PaymentForm renders in chat → dev bypass completes → success message shown
- Server-side: after handleCreateAppointment with depositRequired tenant, tool result includes clientSecret and amount
- Mobile: PaymentForm component renders without JS errors (dev bypass path)

## Inputs

- T02 output: `createDepositIntent()` function, tenant deposit settings columns
- T03 output: `/api/payments/create-intent` endpoint (used by webhook flow, not directly by mobile — mobile gets clientSecret from tool result)
- Existing patterns: `ChatMessage.svelte`, `StreamEvent` types, `handleCreateAppointment` in tools.ts
- D083: dev-mode bypass pattern

## Observability Impact

- **New signal:** `[payments] Deposit intent for appointment: apptId=<id> depositId=<id> amount=<cents>` — logged in `handleCreateAppointment` when a deposit PaymentIntent is created as part of the tool result. Traces deposit creation triggered by the AI tool flow (distinct from the direct API endpoint path).
- **Client-side:** PaymentForm logs `[payment-form] Dev bypass: payment auto-completed` in the browser console when dev mode is active. Logs `[payment-form] Payment confirmed: depositId=<id>` on success and `[payment-form] Payment failed: <error>` on failure.
- **Chat UI:** Payment state (pending/success/error) is visible inline in the chat message list. Success adds a system message; error shows inline retry.
- **Inspection:** To verify deposit creation from AI flow, grep server logs for `[payments] Deposit intent for appointment`. To verify client payment flow, check browser console for `[payment-form]` prefixed logs.
- **Failure visibility:** If `createDepositIntent` fails, the tool result still returns `success: true` for the appointment but omits deposit fields — the AI will not prompt for payment. The `[payments]` error log surfaces the failure.

## Expected Output

- `apps/mobile/package.json` — `@stripe/stripe-js` dependency added
- `apps/mobile/src/lib/components/chat/PaymentForm.svelte` — Stripe payment form component
- `apps/mobile/src/lib/components/chat/types.ts` — extended with deposit types
- `apps/mobile/src/routes/chat/+page.svelte` — payment flow integrated into chat
- `apps/web/src/lib/server/ai/tools.ts` — handleCreateAppointment extended with deposit intent creation
