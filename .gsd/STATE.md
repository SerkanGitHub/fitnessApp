# GSD State

**Active Milestone:** M002 — Conversational AI & Customer App
**Active Slice:** None
**Phase:** planned
**Requirements Status:** 31 active · 0 validated · 5 deferred · 0 out of scope

## Milestone Registry
- ✅ **M001:** Core Booking Engine
- 🔄 **M002:** Conversational AI & Customer App (4 slices planned, 0 complete)
- ⬜ **M003:** Notifications, Payments & Launch

## Recent Decisions
- D051: AI tool execution calls service layer directly, not HTTP
- D052: Chat endpoint streams via ReadableStream/SSE
- D053: 20-message sliding context window for OpenAI
- D054: Customer phone/OTP auth separate from admin auth
- D055: Dev-mode OTP bypass (code 000000)
- D056: Phone numbers stored in E.164 format
- D057: Mobile API base URL configurable via PUBLIC_API_BASE_URL
- D058: Single-tenant mobile app for launch (salon-bella slug)
- D059: AI must never hallucinate booking data
- D060: Chat UI composed from shadcn primitives, no external library

## Blockers
- None

## Next Action
Begin S01: AI Chat Booking — End-to-End (highest risk slice).
