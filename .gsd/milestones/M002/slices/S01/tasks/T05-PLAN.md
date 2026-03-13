---
estimated_steps: 5
estimated_files: 7
---

# T05: Build chat UI with streaming display, message bubbles, and typing indicator

**Slice:** S01 — AI Chat Booking — End-to-End
**Milestone:** M002

## Description

The user-facing chat interface composed from shadcn-svelte primitives (D060). Must feel premium (R021) and handle streaming responses smoothly — text appears character-by-character as it arrives, tool calls show progress indicators ("Prüfe Verfügbarkeit..."), and the conversation scrolls naturally. This is where the user experiences the AI booking conversation.

## Steps

1. Create `apps/mobile/src/lib/components/chat/ChatMessage.svelte`:
   - Accepts props: `role` ('user' | 'assistant'), `content` (string), `isStreaming` (boolean), `toolStatus?` (array of tool call events).
   - User messages: right-aligned bubble with primary background, white text.
   - Assistant messages: left-aligned bubble with muted background, Avatar with CUTTIME logo/icon.
   - Use `Card` for bubble container, `Avatar` for assistant icon.
   - When `isStreaming` is true and content is empty, show `Skeleton` as typing indicator.
   - Render markdown-like content (bold, line breaks) — simple text processing, no full markdown library needed.
2. Create `apps/mobile/src/lib/components/chat/ChatToolStatus.svelte`:
   - Accepts props: `toolName` (string), `status` ('running' | 'complete').
   - Shows a compact inline status: spinner + tool description text (e.g., "Prüfe Verfügbarkeit..." for `check_availability`, "Erstelle Termin..." for `create_appointment`).
   - Maps tool names to user-friendly descriptions. These will be replaced with i18n keys in T06.
   - Uses `Spinner` component for running state, checkmark icon for complete.
3. Create `apps/mobile/src/lib/components/chat/ChatInput.svelte`:
   - Textarea + send button. Auto-resize textarea up to 4 lines.
   - Send on button click or Enter (Shift+Enter for newline).
   - Disable input while AI is responding (accepts `disabled` prop).
   - Use shadcn `Button` (with send icon from lucide) and native `<textarea>`.
   - Emit `onsend` event with message text. Clear input after send.
4. Create `apps/mobile/src/routes/chat/+page.svelte`:
   - Main chat page composing the above components.
   - State management with Svelte 5 runes: `$state` for messages array, current streaming message, isLoading flag, sessionId.
   - On send: add user message to array, call `mobileFetchStream('/api/chat', tenantId, { method: 'POST', body })`, iterate over events: accumulate `text` events into streaming assistant message, show `tool_call` events as `ChatToolStatus`, handle `done` event (finalize message, store sessionId), handle `error` event (show error in chat).
   - Auto-scroll: use `ScrollArea` from shadcn, scroll to bottom on new messages and during streaming. Use `$effect` to trigger scroll.
   - Welcome message: show a static assistant message on first load ("Hallo! Wie kann ich Ihnen helfen?" — hardcoded for now, i18n in T06).
   - Get `tenantId` and `tenantName` from page context (set in T04 layout).
5. Update `apps/mobile/src/routes/+page.svelte` to redirect to `/chat` (or make `/chat` the default route). Update `apps/mobile/src/routes/+layout.svelte` to support the chat-first mobile layout — full height, no unnecessary padding, optimized for mobile keyboard.

## Must-Haves

- [ ] User messages display as right-aligned bubbles
- [ ] Assistant messages display as left-aligned bubbles with avatar
- [ ] Streaming text appears incrementally as events arrive
- [ ] Tool call indicators show during AI tool execution
- [ ] Typing/loading indicator while waiting for first response
- [ ] Auto-scroll to bottom on new messages
- [ ] Send via button or Enter key
- [ ] Input disabled during AI response
- [ ] Conversation history maintained in component state
- [ ] Session ID persisted across messages in a conversation

## Verification

- `pnpm --filter mobile build` — builds without errors
- `pnpm --filter mobile check` — TypeScript compiles
- Visual: run mobile dev server, navigate to `/chat`, type a message, see user bubble appear, see assistant response stream in, see tool status indicators during tool calls, see auto-scroll behavior

## Observability Impact

- Signals added/changed: None at runtime — UI is a pure consumer of the `/api/chat` streaming events. Streaming parse errors are logged to `console.error` for browser devtools debugging.
- How a future agent inspects this: Browser devtools Network tab shows the streaming response. Console shows any parse errors. Component state is inspectable via Svelte devtools.
- Failure state exposed: If the stream fails mid-conversation, an error message appears in the chat UI. If the API is unreachable, the user sees a connection error message.

## Inputs

- `apps/mobile/src/lib/api.ts` — `mobileFetchStream()` from T04
- `apps/mobile/src/routes/+layout.svelte` — tenant context from T04
- `packages/ui/` — Card, Avatar, ScrollArea, Skeleton, Button, Spinner components
- S01 Research — streaming protocol spec, UI composition approach

## Expected Output

- `apps/mobile/src/lib/components/chat/ChatMessage.svelte` — message bubble component
- `apps/mobile/src/lib/components/chat/ChatToolStatus.svelte` — tool call indicator
- `apps/mobile/src/lib/components/chat/ChatInput.svelte` — message input with send
- `apps/mobile/src/routes/chat/+page.svelte` — main chat page
- `apps/mobile/src/routes/+page.svelte` — redirect to /chat
- `apps/mobile/src/routes/+layout.svelte` — updated for chat layout
