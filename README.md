# PennyPerToken

**Every token counts.**

PennyPerToken is a deterministic LLM FinOps calculator and cost-optimization engine. It helps engineering teams analyze monthly token spend, evaluate prompt caching, asynchronous batching, off-peak scheduling, request-level routing, and quality-aware model substitutions across six AI providers.

**Production URL:** [https://pennypertoken.onrender.com](https://pennypertoken.onrender.com)

---

## Key Capabilities

- **Verified Versioned Model Catalogue (`19` models across `6` providers):**
  - **OpenAI:** GPT-6.3 Astra, GPT-6.2 Sol, GPT-6.1 Terra, GPT-6 Luna (including `>272,000`-token long-context tiers, `128`-token cache blocks, and `30m`/`12h` replacement cache writes).
  - **Anthropic:** Claude Fable 5.2, Claude Opus 5.5, Claude Sonnet 5.5, Claude Haiku 5.5 (`512`-token cache minimum, `5m`/`1h` TTLs, Haiku `100,000`-token long-context cliff, combinable batch + cache).
  - **Google Gemini (Developer API):** Gemini 4 Carbon, Gemini 4 Neon, Gemini 3.5 Flash-Lite (`4,096`-token minimum, pre/post January 12, 2027 Gemini 4 cache-write versioning, `$1.00/M/hr` explicit cache storage on Flash-Lite).
  - **Mistral AI:** Mistral Large 4, Mistral Small 4, Ministral 3 (3B) (`64`-token cache blocks via `prompt_cache_key`, 50% batch discount).
  - **DeepSeek:** DeepSeek V4 Pro, DeepSeek V4.1 Flash (automatic disk KV caching, UTC peak/off-peak scheduling).
  - **Together AI:** GLM-5.3, Muse Glimmer 30B, Qwen3.5 9B (serverless rates, standard-rate batch execution without unsupported batch discounts).
- **Deterministic FinOps Cost Engine:**
  - Mutually exclusive input partitioning (`ordinaryInputTokens + cacheReadTokens + cacheWriteTokens = totalInputTokens`).
  - Current actual baseline vs. hypothetical unoptimized standard baseline (prevents double-counting existing cache, batch, or off-peak usage).
  - Request-level model routing (`easyRequestPercent` routed to a smaller eligible model while complex requests stay on the primary model).
  - Step-by-step `contributionBreakdown` reconciling incremental lever savings to total monthly savings.
  - Multi-workload aggregation with explicit `complete`, `partial`, and `unavailable` reporting states.
- **Interactive Frontend & Local Persistence:**
  - Multi-workload calculator (`/calculator`) with catalogue-driven selectors, quality gates, synchronized percentage sliders, and versioned `localStorage` draft persistence (`pennypertoken:calculator-draft:v1`).
  - Session-backed financial dashboard (`/results` via `pennypertoken:latest-report:v1`) with savings waterfall, scenario comparison, deduplicated top 3 alternative models, *How we calculated this* calculation traces, official pricing sources, isolated 20% commitment simulation, JSON/CSV exports, and 1200×630 shareable PNG savings card.
  - Groq-powered natural-language workload intake (`POST /api/intake`) with strict JSON Schema validation, catalogue-backed model resolution, field provenance tracking, and confirmation dialogs.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack)
- **Language:** TypeScript (strict mode)
- **UI & Styling:** React 19, Tailwind CSS v4, shadcn/ui, Lucide React
- **Database:** Supabase PostgreSQL via `node-postgres` (`pg`), SQL migrations (`supabase/migrations/`)
- **Email & AI:** Mailjet Send API v3.1 (HTTPS), Groq API (`openai/gpt-oss-20b`, strict JSON Schema)
- **Testing:** Vitest, Testing Library (`@testing-library/react`, `@testing-library/jest-dom`), jsdom, Playwright (production-build browser E2E)
- **CI & Hosting:** GitHub Actions (`.github/workflows/ci.yml`), Render (standard Node.js runtime)

---

## Requirements & Local Setup

- **Node.js:** `24.x` (see `.nvmrc`)
- **Environment variables:** Copy `.env.example` to `.env.local` and configure `APP_BASE_URL`, `DATABASE_URL` (+ `DATABASE_CA_CERT` for Supabase TLS verification), `RATE_LIMIT_SECRET`, `GROQ_API_KEY`, and Mailjet credentials as needed. The app builds and runs calculations in manual mode without live DB, AI, or email credentials.

```bash
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Verification Commands

```bash
npm run typecheck   # TypeScript compiler check (tsc --noEmit)
npm run lint        # ESLint check
npm test            # Vitest unit & component suite (17 files, 154 tests)
npm run test:e2e    # Playwright production-build browser E2E suite (4 tests on port 3100)
npm run build       # Production Next.js build
npm start           # Start production server (binds to PORT or 3000)
```

---

## Routes

| Route | Description |
|---|---|
| `/` | Landing page with plain-English workload intake transfer and live deterministic example preview. |
| `/calculator` | Interactive multi-workload calculator with provider/model selectors, quality gates, percentage sliders, advanced settings, and `localStorage` draft persistence. |
| `/results` | Phase 4C financial dashboard backed by `sessionStorage` with waterfall breakdown, scenario comparison, top 3 alternative models, calculation traces, official pricing sources, JSON/CSV exports, and shareable 1200×630 PNG card. |
| `/methodology` | Authoritative pricing table across all 19 verified models and 6 providers, task-quality methodology, engine rules, and official source links. |
| `/reports/[id]` | Public, immutable SSR report snapshot loaded from PostgreSQL with real `404` handling and zero PII exposure. |
| `/reports/[id]/opengraph-image` | Server-generated `1200×630` dynamic Open Graph preview image (Node.js / Render compatible). |
| `POST /api/reports` | Server-side recalculation, allowlist sanitization (neutral workload labels), idempotency, and PostgreSQL persistence. |
| `POST /api/leads` | Validated lead capture (`consultation_request`, `save_report`, `price_alert`), duplicate protection, and Mailjet transactional email delivery. |
| `POST /api/intake` | Server-side Groq AI extraction endpoint with persistent `$5.00/UTC-day` budget enforcement, strict JSON Schema validation, and `allowedProviders` preservation. |

---

## Project Structure

```text
src/
  app/                    # Next.js App Router pages, layout, global styles, icon, /api/intake route
  components/
    brand/                # Original PennyPerToken SVG brand mark
    features/
      calculator/         # Interactive workload editor, AI intake panel, selectors, sliders, summary
      landing/            # Hero, live engine preview, provider strip, FAQ
      reports/            # Header, summary, waterfall, before/after comparison, scenario matrix, traces, share card
    layout/               # SiteHeader, SiteFooter
    ui/                   # Reusable UI primitives
  lib/
    ai/                   # Groq provider, strict JSON schema, $5/UTC-day budget, normalization & provenance
    calculator/           # Presets, localStorage draft, sessionStorage report & fresh-reset signals
    cost-engine/          # Deterministic FinOps engine (baseline, caching, batch, off-peak, routing, aggregation)
    db/                   # Lazy bounded pg pool, TLS error handling, parameterized repositories
    email/                # Provider-independent email interface, Mailjet Send API v3.1 client & templates
    leads/                # Shared savings-tier classification & server-side lead intent validation
    models/               # Versioned 6-provider catalogue, pricing resolver, quality tiers
    reports/              # Calculation identity, public sanitizer, selectors, exports, 1200×630 share card
    security/             # Canonical APP_BASE_URL, HMAC-SHA256 persistent & fallback rate limiting
    utils/                # Formatting and className utilities
  types/                  # Strongly typed domain, pricing, workload, AI-intake, and report contracts
supabase/
  migrations/             # Numbered SQL schema migrations (RLS enabled)
tests/
  components/             # Header/footer, calculator, AI intake flow, and results dashboard tests
  e2e/                    # Playwright production-build browser E2E tests
  unit/                   # Catalogue, pricing, quality-tier, cost-engine, AI intake, selector, and export tests
```

---

## Documentation Index

- [DATABASE.md](DATABASE.md) — Supabase PostgreSQL schema, migrations, and RLS security.
- [SECURITY.md](SECURITY.md) — Public/private data boundary, persistent $5/day AI budget, and HMAC rate limiting.
- [DEPLOYMENT.md](DEPLOYMENT.md) — Render deployment, environment variables, and Mailjet sender setup.
- [ARCHITECTURE.md](ARCHITECTURE.md) — End-to-end system architecture and key design decisions.
- [PRICING_SOURCES.md](PRICING_SOURCES.md) — Official provider pricing tables, verification dates, effective versions, and unverified fields.
- [MODEL_TIERS.md](MODEL_TIERS.md) — Task-specific quality classification matrix, eligibility rules, and trade-offs.
- [COST_ENGINE.md](COST_ENGINE.md) — Accounting formulas, invariants, verified capacities, and worked numerical examples.
- [AI_INTAKE.md](AI_INTAKE.md) — Groq extraction architecture, prompt security, provenance, and environment configuration.
- [REPORTING.md](REPORTING.md) — Phase 4C financial dashboard, selectors, exports, and share-card design.
- [TESTS.md](TESTS.md) — Overview of unit, component, and Playwright E2E test suites.
- [BUILD_LOG.md](BUILD_LOG.md) — Chronological record of completed development activity.

---


