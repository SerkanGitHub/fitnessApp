# Decisions Register

<!-- Append-only. Never edit or remove existing rows.
     To reverse a decision, add a new row that supersedes it.
     Read this file at the start of any planning or research phase. -->

| # | When | Scope | Decision | Choice | Rationale | Revisable? |
|---|------|-------|----------|--------|-----------|------------|
| D001 | M001 | arch | Backend approach | SvelteKit server routes (apps/web) | Monorepo already has web app with node adapter; keeps everything in one deployment | Yes — if API grows beyond SvelteKit's comfort zone |
| D002 | M001 | arch | Database | PostgreSQL | Complex scheduling queries, concurrent booking safety (row locking), multi-tenant data isolation | No |
| D003 | M001 | arch | Multi-tenancy strategy | Tenant ID column in every table, query middleware enforcement | Cheapest correct approach; avoids schema-per-tenant complexity while ensuring isolation | Yes — if tenant count exceeds ~1000 |
| D004 | M001 | arch | Customer identity | Phone number only, no accounts | Zero-friction identity matches the "completed in seconds" promise | No |
| D005 | M001 | arch | AI provider | OpenAI with function calling | Structured output via function calling is more reliable than free-form parsing; best-in-class language understanding | Yes — if cost or quality changes |
| D006 | M001 | arch | Payment processor | Stripe (for deposits in M003) | Industry standard, handles PCI compliance, good webhook support | No |
| D007 | M001 | scope | Multi-tenant data foundation | Build now, onboarding UI later | Data model is tenant-scoped from day one; adding studios later is UI work, not migration | No |
| D008 | M001 | convention | No-show policy | 3-strike escalation (reminders → required deposit → temporary block) | Fair to customers while protecting studio revenue | Yes — thresholds are configurable |
| D009 | M001 | convention | Cancellation policy | Free before configurable cutoff (e.g., 24h); deposit forfeited after | Balances customer flexibility with studio protection | Yes — cutoff is configurable per tenant |
| D010 | M001 | convention | Admin auth for M001 | No auth (seed data, dev-mode access) | Keeps M001 focused on the booking engine; auth is a separate concern | Yes — must add before production |
