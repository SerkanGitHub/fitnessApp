---
estimated_steps: 4
estimated_files: 7
---

# T03: Wire deviceToken in chat page, update ChatToolStatus, and add i18n keys for all locales

**Slice:** S03 — Conversational Reschedule & Cancel
**Milestone:** M002

## Description

The last mile: connect the mobile client to the new backend tools. The chat page currently doesn't pass `deviceToken` to `mobileFetchStream`, so the server can't resolve the customer — making `list_my_appointments` fail. Fix this, add the 3 new tool names to `ChatToolStatus.svelte`, and add i18n keys in all 5 locales. After this task, the full reschedule/cancel conversation flow is wired end-to-end.

## Steps

1. **Wire deviceToken in chat page** — In `apps/mobile/src/routes/chat/+page.svelte`: import `getCustomerContext` from `$lib/customer-context`, call it during component initialization to get `customerCtx`, then pass `customerCtx.deviceToken` as the 4th argument to `mobileFetchStream('/api/chat', tenant.id, {...}, customerCtx.deviceToken)` in the `sendMessage` function. The `mobileFetchStream` signature already accepts this parameter — it's just not being passed.

2. **Update ChatToolStatus.svelte** — Add 3 new entries to the `toolDescriptions` map:
   - `list_my_appointments: () => m.chat_tool_list_my_appointments()`
   - `reschedule_appointment: () => m.chat_tool_reschedule_appointment()`
   - `cancel_appointment: () => m.chat_tool_cancel_appointment()`

3. **Add i18n keys to all 5 locale files** — Add `chat_tool_list_my_appointments`, `chat_tool_reschedule_appointment`, `chat_tool_cancel_appointment` to each locale:
   - `de.json`: "Lade Termine...", "Verschiebe Termin...", "Storniere Termin..."
   - `en.json`: "Loading appointments...", "Rescheduling appointment...", "Cancelling appointment..."
   - `es.json`: "Cargando citas...", "Reprogramando cita...", "Cancelando cita..."
   - `fr.json`: "Chargement des rendez-vous...", "Reprogrammation du rendez-vous...", "Annulation du rendez-vous..."
   - `it.json`: "Caricamento appuntamenti...", "Riprogrammazione appuntamento...", "Annullamento appuntamento..."

4. **Verify locale synchronization** — Run the key count check across all 5 locale files to confirm they have identical key counts. Run `pnpm --filter mobile build` to verify the build still succeeds.

## Must-Haves

- [ ] Chat page passes `deviceToken` to `mobileFetchStream`
- [ ] `ChatToolStatus.svelte` maps all 3 new tool names to i18n descriptions
- [ ] All 5 locale files have the 3 new keys with proper translations
- [ ] All locale files have identical key counts
- [ ] Mobile app builds successfully
- [ ] Existing tests still pass

## Verification

- `pnpm --filter mobile build` — builds without errors
- Key count check: `for f in apps/mobile/messages/*.json; do echo -n "$f: "; jq 'keys | length' "$f"; done` — all 5 files show the same count
- Grep for new keys: `grep "chat_tool_list_my_appointments" apps/mobile/messages/de.json` returns a result
- `pnpm --filter db test` — existing tests still pass (no side effect from mobile changes)

## Observability Impact

- Signals added/changed: None — client-side wiring only. The deviceToken injection enables the server's existing customer resolution path (already implemented in S02's chat endpoint).
- How a future agent inspects this: Check `+page.svelte` for `getCustomerContext()` import and `deviceToken` usage. Check `ChatToolStatus.svelte` for the 7-entry `toolDescriptions` map. Check any locale JSON for the 3 new `chat_tool_*` keys.
- Failure state exposed: If deviceToken is missing, the server's customer resolution returns `null`, and `list_my_appointments` returns `NOT_AUTHENTICATED` error — visible in the chat as a "please verify your phone" message.

## Inputs

- `apps/mobile/src/routes/chat/+page.svelte` — existing chat page without deviceToken injection
- `apps/mobile/src/lib/components/chat/ChatToolStatus.svelte` — existing 4-tool status map
- `apps/mobile/src/lib/customer-context.ts` — `getCustomerContext()` providing `{ deviceToken, isAuthenticated, ... }`
- `apps/mobile/src/lib/api.ts` — `mobileFetchStream()` already accepts optional `deviceToken` as 4th param
- `apps/mobile/messages/*.json` — existing locale files with 4 `chat_tool_*` keys each
- T02 output: 3 new tools defined and wired on the server side

## Expected Output

- `apps/mobile/src/routes/chat/+page.svelte` — modified: imports `getCustomerContext`, passes `deviceToken` to `mobileFetchStream`
- `apps/mobile/src/lib/components/chat/ChatToolStatus.svelte` — modified: 3 new entries in `toolDescriptions`
- `apps/mobile/messages/de.json` — modified: 3 new i18n keys
- `apps/mobile/messages/en.json` — modified: 3 new i18n keys
- `apps/mobile/messages/es.json` — modified: 3 new i18n keys
- `apps/mobile/messages/fr.json` — modified: 3 new i18n keys
- `apps/mobile/messages/it.json` — modified: 3 new i18n keys
