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
| D011 | M001/S01 | arch | ORM choice | Drizzle ORM with postgres.js driver | SQL-like API suits complex scheduling queries; zero binary deps; type-safe schema-as-code; lightweight vs Prisma | No |
| D012 | M001/S01 | arch | DB package location | `packages/db` shared workspace package | Data layer shared across apps/web and potentially apps/mobile or future services; testable independently of SvelteKit | No |
| D013 | M001/S01 | arch | Tenant scoping implementation | Explicit `tenantDb(db, tenantId)` wrapper — no Proxy, no RLS | Boring but correct; every query explicitly includes tenant_id; testable in TypeScript; no PG RLS complexity | Yes — if tenant isolation needs stronger DB-level guarantees |
| D014 | M001/S01 | convention | Tenant extraction in dev | `x-tenant-id` request header | Simple for dev/testing without auth; middleware in hooks.server.ts via sequence() | Yes — must replace with auth-based extraction before production |
| D015 | M001/S01 | convention | Price storage | Integer (cents), EUR default | Avoids floating-point issues; standard for financial data; currency stored per service for future flexibility | No |
| D016 | M001/S01 | convention | DB connection singleton | `globalThis.__db` guard pattern | Prevents connection pool leaks during Vite HMR in dev; standard pattern for long-lived Node servers | No |
| D017 | M001/S01 | convention | Drizzle relations file structure | Centralized `relations.ts` for all relation definitions; table files contain only table + index definitions | Avoids circular imports between table files (tenants↔services↔staff↔appointments); drizzle-kit resolves all from barrel | No |
| D018 | M001/S01 | convention | Schema import paths | Bare specifiers (no .js extension) in packages/db schema files | drizzle-kit uses CJS require internally and cannot resolve .js→.ts; bare specifiers work with both drizzle-kit and tsx | No |
