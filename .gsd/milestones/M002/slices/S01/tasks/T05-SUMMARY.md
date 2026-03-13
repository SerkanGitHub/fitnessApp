---
id: T05
parent: S01
milestone: M002
provides:
  - Chat UI with streaming display, message bubbles, typing indicator, and auto-scroll
  - ChatMessage, ChatToolStatus, ChatInput reusable components
  - /chat route as the mobile app default landing page
key_files:
  - apps/mobile/src/lib/components/chat/ChatMessage.svelte
  - apps/mobile/src/lib/components/chat/ChatToolStatus.svelte
  - apps/mobile/src/lib/components/chat/ChatInput.svelte
  - apps/mobile/src/lib/components/chat/types.ts
  - apps/mobile/src/routes/chat/+page.svelte
  - apps/mobile/src/routes/+page.svelte
  - apps/mobile/src/routes/+layout.svelte
key_decisions:
  - "Chat messages use $state array with mutable in-place updates for streaming — avoids re-creating the array on every text chunk, keeping reactivity efficient via Svelte 5 fine-grained signals"
  - "ScrollArea viewportRef used for auto-scroll — tracks derived string of message content lengths to trigger scroll on any change"
  - "Simple HTML escaping + regex-based bold/italic/br formatting instead of a full markdown library — keeps bundle small for mobile"
  - "h-dvh used for full-height layout instead of h-screen — correct for mobile browsers that account for address bar height"
patterns_established:
  - "Chat component architecture: types.ts for shared interfaces, individual component files for ChatMessage/ChatToolStatus/ChatInput, composed in chat/+page.svelte"
  - "Streaming event consumption pattern: mobileFetchStream async generator iterated with for-await, switch on event.type to update $state in-place"
  - "Tool status tracking: array of {name, status} on each assistant message, updated from running->complete as tool_result events arrive"
observability_surfaces:
  - "console.error('[chat] Stream error:', message, code) on error events from the API"
  - "console.error('[chat] Stream failed:', err) on network/fetch failures"
  - "Error messages appear in the chat UI itself — visible to both users and browser devtools"
duration: 15 minutes
verification_result: passed
completed_at: 2026-03-12T19:14:00+01:00
blocker_discovered: false
---

# T05: Build chat UI with streaming display, message bubbles, and typing indicator

**Built the complete chat UI with streaming message display, user/assistant bubbles, tool call indicators, auto-resizing input, and auto-scroll — all composing shadcn-svelte primitives.**

## What Happened

Created 4 new chat component files and a types module, plus updated the root page and layout for a chat-first mobile experience:

1. **ChatMessage.svelte** — Renders user messages as right-aligned primary-colored bubbles and assistant messages as left-aligned muted bubbles with a scissors icon avatar (salon branding). Shows animated skeleton dots as a typing indicator when streaming starts. Supports tool status display inline before the message content. Includes simple text formatting (bold, italic, line breaks) via regex with proper HTML escaping.

2. **ChatToolStatus.svelte** — Compact inline indicator showing tool execution progress. Displays a Spinner while running and a check icon when complete. Maps tool names (list_services, check_availability, etc.) to user-friendly German descriptions. Hardcoded strings for now — T06 will replace with i18n keys.

3. **ChatInput.svelte** — Textarea with send button. Auto-resizes up to 4 lines. Sends on Enter (Shift+Enter for newline) or button click. Disabled state while AI is responding. Emits `onsend` event and clears after send.

4. **chat/+page.svelte** — Main chat page composing all components. Manages conversation state with Svelte 5 runes ($state for messages array, sessionId, isLoading). Consumes mobileFetchStream async generator, dispatching events to update the streaming assistant message in-place. Shows a welcome message on first load. Auto-scrolls via ScrollArea viewportRef binding.

5. **+page.svelte** — Root page now redirects to `/chat` using `goto('/chat', { replaceState: true })`.

6. **+layout.svelte** — Updated for chat-first layout: uses `h-dvh` for proper mobile viewport height, removes unnecessary wrapping elements, adds `overflow-hidden` to prevent body scroll.

## Verification

- `pnpm --filter mobile build` — **PASSED** (built in 4.64s, no errors)
- `pnpm --filter mobile check` — **PASSED** (0 errors, 1 pre-existing warning about setContext)
- `pnpm --filter web build` — **PASSED** (no errors)
- `pnpm --filter @repo/db test` — **PASSED** (147 tests pass)
- i18n key count check — **PASSED** (all 5 locale files: 2 keys each, in sync)
- Visual verification requires running dev server (deferred — AGENTS.md says not to start dev server)

## Diagnostics

- **Chat state inspection**: Svelte devtools can inspect `messages`, `sessionId`, `isLoading` state in the chat page component
- **Stream errors**: Logged to `console.error` with `[chat]` prefix — grep browser console for `[chat] Stream error` or `[chat] Stream failed`
- **Network monitoring**: Browser devtools Network tab shows `/api/chat` streaming response with line-delimited JSON events
- **Error UX**: On stream error, the assistant bubble shows a German error message. On network failure, a connection error message appears.

## Deviations

- Used `h-dvh` instead of `h-screen` or `min-h-screen` in layout — `dvh` is the correct unit for mobile viewports that account for browser chrome (address bar)
- Used scissors icon (ScissorsIcon) for assistant avatar instead of a logo image — simpler, no asset dependency, fits the salon/CUTTIME branding
- Added a `types.ts` module for shared chat types (ChatMessageData, ToolStatus, StreamEvent) — not explicitly in plan but necessary for clean component interfaces

## Known Issues

- Visual verification not performed (dev server not started per AGENTS.md guidelines) — manual testing needed when dev server is running
- Tool descriptions in ChatToolStatus are hardcoded in German — will be replaced with i18n keys in T06
- Welcome message is hardcoded in German — will be i18n'd in T06

## Files Created/Modified

- `apps/mobile/src/lib/components/chat/types.ts` — Shared types for chat components (ChatMessageData, ToolStatus, StreamEvent)
- `apps/mobile/src/lib/components/chat/ChatMessage.svelte` — Message bubble component with streaming support and typing indicator
- `apps/mobile/src/lib/components/chat/ChatToolStatus.svelte` — Tool call progress indicator (spinner/checkmark + description)
- `apps/mobile/src/lib/components/chat/ChatInput.svelte` — Auto-resizing textarea with send button
- `apps/mobile/src/routes/chat/+page.svelte` — Main chat page with streaming event consumption and auto-scroll
- `apps/mobile/src/routes/+page.svelte` — Redirect to /chat
- `apps/mobile/src/routes/+layout.svelte` — Updated for full-height, chat-first mobile layout
