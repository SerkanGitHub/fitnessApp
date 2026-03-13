---
estimated_steps: 4
estimated_files: 4
---

# T05: Enrich AI context with customer preferences and auto-populate customerId on bookings

**Slice:** S02 — Customer Identity, OTP & Preferences
**Milestone:** M002

## Description

Wire the customer identity into the AI chat pipeline. When a customer is authenticated (device token present), the AI system prompt includes their name, preferred stylist, preferred service, and booking count. New appointments created via AI automatically get the `customerId` populated. Chat sessions are retroactively linked to the customer. This is the user-visible payoff: "Wie beim letzten Mal bei Anna?"

## Steps

1. Extend `buildSystemPrompt` in `apps/web/src/lib/server/ai/system-prompt.ts`: Add optional 4th parameter `customerContext?: { name: string, phone: string, preferredStaffName?: string, preferredServiceName?: string, bookingCount: number }`. When provided, add a `## Returning Customer` section to the prompt: greet by name, mention preferred staff/service if available ("This customer usually books {service} with {staff}"), suggest "the usual" for returning customers with preferences. When `bookingCount === 0`, just greet by name and mention it's their first booking. Skip asking for customer name if already known.
2. Update `/api/chat` endpoint in `apps/web/src/routes/api/chat/+server.ts`: After tenant extraction, check for `x-device-token` header. If present, call `getByDeviceToken(db, tenantId, token)` from the customer service layer. If customer found, call `getCustomerPreferences(db, tenantId, customerId)` to get preference data. Pass customer context to `buildSystemPrompt`. Pass customer info to `handleChatTurn` (via a new `customerContext` parameter) so the tool executor can access it. Link chat session to customer via `linkSessionToCustomer` if not already linked.
3. Update `apps/web/src/lib/server/ai/session.ts`: Add `linkSessionToCustomer(db, sessionId, customerId)` function that updates the chat session's `customerId` column. Called from the chat endpoint when an authenticated customer's session doesn't yet have a customerId (retroactive linking for S01 anonymous sessions).
4. Update `apps/web/src/lib/server/ai/tools.ts`: Modify the tool executor context to accept optional `customerContext`. In `handleCreateAppointment`: if customerContext is present, auto-populate `customerName` from `customerContext.name`, `customerPhone` from `customerContext.phone`, and add `customerId` to the appointment creation call. The AI no longer needs to ask for the customer's name when they're authenticated. Update `createAppointment` service call to include `customerId`.

## Must-Haves

- [ ] System prompt includes customer name and preferences when authenticated
- [ ] System prompt handles zero-appointment customer gracefully (just name, no preferences)
- [ ] Authenticated bookings auto-populate customerId, customerName, customerPhone from customer record
- [ ] AI doesn't ask for customer name when customer is authenticated
- [ ] Chat sessions linked to customer (retroactive for pre-existing anonymous sessions)
- [ ] Anonymous chat (no device token) still works unchanged — backward compatible

## Verification

- `pnpm --filter web build` — no TypeScript errors
- curl POST `/api/chat` with `x-device-token` header for a known customer → system prompt in AI call includes customer context (verify via console.log or response behavior)
- Create appointment via authenticated chat → check `SELECT customer_id FROM appointments WHERE ...` is populated
- Check `SELECT customer_id FROM chat_sessions WHERE id = '...'` is populated after authenticated chat

## Observability Impact

- Signals added/changed: `console.log('[chat] Authenticated customer: <name> (***XXXX)')` on successful customer resolution in chat endpoint; customer context presence/absence visible in system prompt (add comment marker for debugging)
- How a future agent inspects this: Query `chat_sessions` for `customer_id` linkage; query `appointments` for `customer_id` population; system prompt logged at debug level
- Failure state exposed: Customer resolution failure (invalid token in chat) logged but doesn't block chat (falls back to anonymous); missing preferences logged as info

## Inputs

- `apps/web/src/lib/server/ai/system-prompt.ts` — existing buildSystemPrompt to extend
- `apps/web/src/lib/server/ai/tools.ts` — existing tool executor to modify
- `apps/web/src/lib/server/ai/session.ts` — existing session module to extend
- `apps/web/src/routes/api/chat/+server.ts` — existing chat endpoint to add auth extraction
- `apps/web/src/lib/server/customers/index.ts` — T01's customer service layer (getByDeviceToken, getCustomerPreferences)
- `apps/web/src/lib/server/customers/phone.ts` — T01's phone normalization

## Expected Output

- `apps/web/src/lib/server/ai/system-prompt.ts` — extended with customerContext parameter
- `apps/web/src/lib/server/ai/tools.ts` — auto-populates customerId for authenticated customers
- `apps/web/src/lib/server/ai/session.ts` — adds linkSessionToCustomer function
- `apps/web/src/routes/api/chat/+server.ts` — extracts device token, loads customer, enriches AI context
