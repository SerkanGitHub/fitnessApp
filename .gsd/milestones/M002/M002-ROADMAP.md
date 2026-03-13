# M002: Conversational AI & Customer App

**Vision:** A customer opens the mobile app, chats naturally to book a hair appointment, and it just works — identified by phone number, personalized by history, with a visual calendar when conversation isn't enough.

## Success Criteria

- A new customer can open the mobile app, verify their phone number via OTP, and book an appointment by chatting naturally (e.g. "I need a haircut Thursday afternoon")
- The AI resolves natural language to structured booking actions via OpenAI function calling — never hallucinating times, staff, or services
- A returning customer is recognized by device token, gets their preferred stylist suggested, and can book with minimal input
- A customer can reschedule or cancel an existing appointment conversationally ("move my Thursday cut to Friday")
- When conversational flow can't resolve a request, a visual calendar with available slots appears as fallback
- The AI responds correctly in both German and English, detecting language from input
- The full flow works on a real device/simulator via Capacitor, not just in a browser

## Key Risks / Unknowns

- **OpenAI function calling reliability** — The entire value proposition depends on the LLM correctly translating natural language (especially German) into structured tool calls against the booking API. If this doesn't work reliably, nothing else matters.
- **Zod v4 ↔ OpenAI SDK compatibility** — The project uses zod4 but OpenAI's `zodFunction()` helper imports from `zod/v3`. May need manual JSON schema authoring or a compatibility shim.
- **Conversation latency** — Multi-tool conversations (check availability → confirm → book) require sequential OpenAI API calls. Total latency 3-8 seconds could hurt the "instant" feel. Streaming mitigates for text but tool execution is blocking.
- **OTP delivery via external SMS provider** — Twilio integration introduces external cost, rate-limiting concerns, and a new failure mode. Must not block AI chat development.

## Proof Strategy

- **OpenAI function calling reliability** → retire in S01 by shipping a working chat UI where a user can type "Haarschnitt Donnerstag Nachmittag" and get a real booking confirmed via the existing scheduling engine
- **Zod v4 ↔ OpenAI SDK compatibility** → retire in S01 during tool definition implementation; if `zodFunction()` fails with zod4, fall back to manual JSON schema definitions
- **Conversation latency** → retire in S01 by implementing streaming responses; measure real latency and decide if further optimization is needed
- **OTP delivery** → retire in S02 by integrating Twilio Verify with dev-mode bypass; the AI chat in S01 works without OTP using a temporary guest mode

## Verification Classes

- Contract verification: Vitest tests for customer schema, AI tool definitions, chat session persistence, OTP rate limiting, preference queries
- Integration verification: Full chat → OpenAI → booking API → database flow exercised end-to-end; OTP → Twilio → verification flow; mobile app → web API communication via Capacitor
- Operational verification: none (production deployment is M003)
- UAT / human verification: Chat conversation quality in German and English; calendar fallback UX on mobile; overall premium feel of the chat interface

## Milestone Definition of Done

This milestone is complete only when all are true:

- All 4 slices are complete with their individual acceptance criteria met
- A new customer can open the Capacitor app, verify phone via OTP, and book through conversation end-to-end
- A returning customer is recognized, gets personalized suggestions, and can book/reschedule/cancel conversationally
- The visual calendar fallback is reachable when AI can't resolve, and produces a valid booking
- The AI handles German and English correctly in real conversation
- The full flow is exercised on iOS or Android simulator, not just desktop browser
- 147 existing M001 tests still pass (no regression)

## Requirement Coverage

- Covers: R001 (AI booking), R002 (phone identity), R008 (conversational reschedule/cancel), R009 (visual calendar fallback), R010 (preference memory), R011 (stylist suggestion), R019 (multilingual AI), R023 (OpenAI function calling), R024 (OTP verification)
- Partially covers: R021 (premium UI — chat interface adds to admin dashboard's coverage from M001)
- Leaves for later: R012, R013, R014, R015, R016, R020, R025, R026 (all M003)
- Orphan risks: none — all Active requirements relevant to M002 are mapped

## Slices

- [x] **S01: AI Chat Booking — End-to-End** `risk:high` `depends:[]`
  > After this: A user can open the mobile app, type "I need a haircut Thursday afternoon" in the chat, see the AI check availability and suggest slots via streaming response, confirm a choice, and have a real appointment created in the database — proven on mobile via Capacitor with the web API running locally.
- [ ] **S02: Customer Identity, OTP & Preferences** `risk:medium` `depends:[S01]`
  > After this: A new user verifies their phone number via OTP (Twilio in prod, bypass code in dev), gets a device token for future sessions, and their booking history informs personalized suggestions — "Wie beim letzten Mal bei Anna?" — when they return.
- [ ] **S03: Conversational Reschedule & Cancel** `risk:medium` `depends:[S01,S02]`
  > After this: A returning customer can say "move my Thursday appointment to Friday" or "cancel my appointment" and the AI finds their bookings, confirms the action, and executes it — with proper error handling for edge cases like no upcoming appointments or no availability.
- [ ] **S04: Visual Calendar Fallback** `risk:low` `depends:[S01,S02]`
  > After this: When the AI can't resolve a booking conversationally (complex constraints, user says "show me the calendar"), an interactive calendar with available time slots appears inline in the chat, and selecting a slot creates a real booking — completing the full M002 acceptance scenario on a real device/simulator.

## Boundary Map

### S01 (foundation for all)

Produces:
- `/api/chat` POST endpoint accepting `{ message, sessionId?, locale? }` and returning a streaming response with AI text + structured tool call results
- `apps/web/src/lib/server/ai/` module: OpenAI client wrapper, system prompt, tool definitions (`check_availability`, `list_services`, `list_staff`, `create_appointment`), tool executor that calls existing service layer functions directly
- `chat_sessions` + `chat_messages` DB tables in `@repo/db` for conversation persistence
- Chat UI in `apps/mobile/` with message bubbles, streaming text display, typing indicator, and scroll behavior
- `mobileFetch()` wrapper in `apps/mobile/src/lib/api.ts` that injects tenant ID and (later) auth token, with configurable API base URL
- Capacitor config updated with real app ID/name; iOS/Android projects scaffolded
- i18n keys for chat UI in all locales (de, en, es, fr, it)

Consumes:
- M001 service layer: `getAvailableSlots()`, `createAppointment()`, `getServices()`, `getStaff()`, `getStaffForService()`
- M001 API patterns: response envelope `{ data, error }`, tenant extraction via header
- `@repo/db` schema, client, tenant helpers
- `packages/ui/` components: ScrollArea, Avatar, Skeleton, Card

### S01 → S02

Produces (S01 surfaces consumed by S02):
- Chat session ID and message persistence (S02 links sessions to customer identity)
- `mobileFetch()` wrapper (S02 adds auth token injection)
- Chat UI (S02 adds OTP verification screen as entry gate)

### S02

Produces:
- `customers` table with phone (E.164), name, deviceToken, preferredStaffId, preferredServiceId, locale
- `otp_codes` table for verification flow
- `/api/auth/request-otp` and `/api/auth/verify-otp` endpoints
- `/api/auth/me` endpoint returning customer profile + preferences
- Phone normalization utility (E.164 format)
- OTP rate limiting (max 3 per 10 minutes per phone)
- Device token storage via `@capacitor/preferences`
- Customer preference extraction from booking history (last 3 appointments → preferred staff/service)
- AI system prompt enrichment with customer preferences ("this customer usually books X with Y")
- `appointments.customerId` FK column (nullable, backward-compatible)
- OTP verification screen in mobile app with `input-otp` component
- i18n keys for auth/identity UI in all locales

Consumes:
- S01 chat infrastructure, mobileFetch, chat session persistence
- `@repo/db` schema extension patterns from M001
- `packages/ui/` input-otp component

### S02 → S03

Produces (S02 surfaces consumed by S03):
- Customer identity (authenticated customer ID in chat sessions)
- `appointments.customerId` column (S03 queries "my appointments" by customer)

### S03

Produces:
- AI tools: `list_my_appointments`, `reschedule_appointment`, `cancel_appointment`
- `/api/appointments/by-customer/[customerId]` endpoint (or service layer function)
- Confirmation flow in chat: AI presents appointment details before executing destructive actions
- Error handling for: no upcoming appointments, no availability for reschedule target, appointment in the past
- i18n keys for reschedule/cancel conversation strings in all locales

Consumes:
- S01 AI tool infrastructure, chat UI, streaming
- S02 customer identity, customerId on appointments
- M001 `rescheduleAppointment()`, `cancelAppointment()` service layer functions

### S03 → S04

Produces (S03 surfaces consumed by S04):
- Complete conversational booking modification flow (S04 provides visual alternative)

### S04

Produces:
- Interactive calendar slot picker component using shadcn Calendar + custom slot grid
- AI tool: `show_calendar` that triggers calendar fallback inline in chat
- Calendar displays available slots from `getAvailableSlots()` grouped by date, filterable by service/staff
- Slot selection → booking confirmation → appointment creation (reuses S01's `create_appointment` flow)
- Drawer/bottom-sheet presentation on mobile for the calendar view
- Final integrated acceptance: full M002 flow exercised on iOS/Android simulator
- i18n keys for calendar fallback UI in all locales

Consumes:
- S01 chat UI, AI infrastructure, mobileFetch
- S02 customer identity
- M001 `getAvailableSlots()` scheduling engine
- `packages/ui/` Calendar, Drawer components
