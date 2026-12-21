# PennyPerToken

**Every token counts.**

PennyPerToken is a deterministic LLM API cost optimizer and lead-generation platform. It helps engineering teams, AI product builders, and FinOps practitioners audit monthly token spend across six providers, model prompt caching, batching, off-peak scheduling, request-level routing, and quality-aware model substitutions, and share immutable optimization snapshots.

**Live Deployment:** [https://pennypertoken.onrender.com](https://pennypertoken.onrender.com)

---

## Problem Statement & Target Users

Teams running LLM-powered products often overpay by defaulting all traffic to flagship models without modeling prompt caching, asynchronous batch APIs, off-peak schedules, or request-level routing. Spreadsheets quickly become stale as providers ship new models and long-context pricing cliffs.

**Target users:**
- **Software & AI engineers** sizing or refactoring LLM workloads.
- **Engineering leads / CTOs** evaluating cost-reduction levers before changing production models.
- **FinOps / product teams** comparing provider pricing snapshots with transparent assumptions.

---

## Key Features & Optimization Strategies

- **Versioned Model Catalogue (`19` models across `6` providers):** OpenAI, Anthropic, Google Gemini (Developer API), Mistral AI, DeepSeek, and Together AI — with official source URLs, effective dates, context/output capacities, and task-specific quality tiers.
- **Deterministic Cost Engine (`src/lib/cost-engine/`):** Zero LLM calls for math. Supports mutually exclusive input partitioning (`ordinaryInput + cacheRead + cacheWrite = totalInput`), prompt caching (block alignment, TTLs, replacement writes vs. surcharges, explicit storage), partial asynchronous batching, UTC off-peak scheduling, request-level routing (`easyRequestPercent`), quality-aware model substitution, and step-by-step `contributionBreakdown` reconciliation.
- **AI-Assisted Workload Intake (`POST /api/intake`):** Uses Groq (`openai/gpt-oss-20b`, strict `json_schema`) to extract structured workloads from plain English with field provenance (`explicit`, `derived`, `inferred`, `suggested`, `missing`), `allowedProviders` preservation, and explicit assumption confirmation.
- **Advanced Reporting & Share Cards (`/results`, `/reports/[id]`):** Four-card overview, sequential savings waterfall, scenario comparison matrix (filter & sort), deduplicated top 3 alternative models, *How we calculated this* traces, official pricing sources, isolated hypothetical 20% Meterline commitment simulation, JSON/CSV exports (formula-injection safe), downloadable `1200×630` PNG share cards, and dynamic server-generated Open Graph images.
- **Lead Capture & Transactional Email (`POST /api/leads`):** Savings-dependent conversion paths (`>$1,000/mo` Meterline consultation request, `$50–$1,000/mo` save/email report, `<$50/mo` price-alert interest with explicit opt-in) backed by Supabase PostgreSQL and Mailjet Send API v3.1 (HTTPS).
- **Security & Cost Protection:** Persistent global `$5.00/UTC-day` AI spending cap (`SELECT ... FOR UPDATE`), HMAC-SHA256 persistent rate limiting, strict UUID validation, allowlist public-snapshot sanitization, and TLS certificate verification (`rejectUnauthorized: true`).

---

## Technology Stack

- **Framework:** Next.js 16 (App Router, Turbopack)
- **Language:** TypeScript (strict mode)
- **UI & Styling:** React 19, Tailwind CSS v4, shadcn/ui, Lucide React
- **Database:** Supabase PostgreSQL (Free plan) via `node-postgres` (`pg`), parameterized SQL migrations
- **AI Intake:** Groq API (`openai/gpt-oss-20b`, strict structured outputs)
- **Transactional Email:** Mailjet Send API v3.1 (HTTPS)
- **Testing:** Vitest, Testing Library, jsdom, Playwright (production-build E2E)
- **CI & Hosting:** GitHub Actions (`.github/workflows/ci.yml`), Render (Node.js `24.x`)

---

## Local Installation

- **Prerequisite:** Node.js `24.x` (see `.nvmrc`)

```bash
git clone https://github.com/Tiksha-Dhamecha/PennyPerToken.git
cd PennyPerToken
npm ci
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The app builds and runs deterministic manual calculations even without live DB, Groq, or Mailjet credentials.

---

## Environment Variables

Configure these in `.env.local` locally and in **Render Dashboard → Environment** (never commit secrets or prefix secrets with `NEXT_PUBLIC_`):

```env
APP_BASE_URL=http://localhost:3000
NEXT_PUBLIC_APP_URL=http://localhost:3000

DATABASE_URL=
DATABASE_CA_CERT=
DATABASE_POOL_MAX=5
DATABASE_CONNECT_TIMEOUT_MS=8000
DATABASE_STATEMENT_TIMEOUT_MS=10000

RATE_LIMIT_SECRET=

AI_INTAKE_ENABLED=true
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-20b
AI_DAILY_BUDGET_USD=5.00
AI_INTAKE_TIMEOUT_MS=30000
AI_INTAKE_MAX_INPUT_CHARS=8000
AI_INTAKE_MAX_WORKLOADS=10
AI_INTAKE_RATE_LIMIT_MAX=5
AI_INTAKE_RATE_LIMIT_WINDOW_MS=60000

EMAIL_PROVIDER=mailjet
MAILJET_API_KEY=
MAILJET_API_SECRET=
EMAIL_FROM_ADDRESS=
EMAIL_FROM_NAME=PennyPerToken
EMAIL_TIMEOUT_MS=10000
```

See [DEPLOYMENT.md](DEPLOYMENT.md) for Mailjet sender verification and Render details.

---

## Supabase Database Setup & Migration

1. Create a Supabase PostgreSQL project (Free plan).
2. Open **Supabase Dashboard → SQL Editor → New query**.
3. Paste the contents of [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) and click **Run**.
4. Confirm all 7 tables appear with Row Level Security enabled: `reports`, `leads`, `email_deliveries`, `daily_ai_usage`, `ai_usage_reservations`, `rate_limits`, `product_events`.
5. Copy the **Session pooler** URI into `DATABASE_URL`.
6. Download Supabase's root CA certificate (`prod-ca-2021.crt`) from **Project Settings → Database → SSL Configuration**, convert it to a single-line `\n`-escaped string, and set `DATABASE_CA_CERT`.

---

## Verification & Testing Commands

```bash
npm run typecheck   # TypeScript check (tsc --noEmit)
npm run lint        # ESLint check
npm test            # Vitest unit & component suite (18 files, 157 tests)
npm run build       # Production Next.js build (12 routes)
npm run test:e2e    # Playwright production-build E2E suite (4 tests on port 3100)
npm start           # Start production server
```

---

## Deployment (Render)

- **Build Command:** `npm ci && npm run build`
- **Start Command:** `npm start`
- **Node.js Version:** `24.x`
- Set all required environment variables listed above (including `APP_BASE_URL=https://pennypertoken.onrender.com`).

---

## Decisions (Engineering Trade-Offs)

1. **Deterministic TypeScript engine over LLM-computed math:** LLMs hallucinate pricing cliffs and rounding. Running all arithmetic in pure TypeScript (`src/lib/cost-engine/`) guarantees reproducible, auditable savings while restricting Groq strictly to structured text extraction.
2. **Direct `node-postgres` (`pg`) over Prisma/ORM:** Eliminates ORM abstraction overhead and cold-start weight while giving explicit control over `SELECT ... FOR UPDATE` atomic budget locks, `pricing_snapshot_date::text` timezone safety, and a small connection pool (`max: 5`) suited to Supabase's Free plan.
3. **Immutable JSONB report snapshots over dynamic recalculation:** Public `/reports/[id]` pages render the exact snapshot stored at creation time so shared links and board-deck references never silently change when provider prices update.
4. **HTTPS transactional email (Mailjet v3.1) over SMTP:** Render Free web services restrict outbound SMTP reliability; Mailjet's HTTPS Send API works over port `443` with bounded timeouts and no extra SDK dependency.
5. **Identity-scoped dual-speed results over blocking DB saves:** `/results` renders immediately from `sessionStorage` and persists asynchronously via `POST /api/reports` with a canonical `calculationIdentity`. Database outages never erase user inputs or block local JSON/CSV/PNG exports, and React Strict Mode / rapid switches cannot contaminate state across calculations.

---

## Known Limitations

- **Pricing verification date:** Provider rates were verified on December 15, 2026; unverified values remain `null` and are never coerced to `$0.00`.
- **DeepSeek model count:** Official direct DeepSeek API currently lists 2 distinct models (exception documented in [PRICING_SOURCES.md](PRICING_SOURCES.md)).
- **Meterline is fictional:** Consultation requests are stored as database records — there is no live calendar booking or sales representative.
- **Price alerts:** Interest registration is stored with explicit opt-in consent, but automated background price-monitoring emails are not currently running.
- **Free-plan hosting:** Render Free web services sleep after inactivity (~30–60s cold start), Supabase Free databases pause when idle, and Mailjet personal sender addresses may have lower inbox placement than custom-domain SPF/DKIM/DMARC setups.
- **Lighthouse opportunities:** See [TESTS.md](TESTS.md) for the recorded 21 December 2026 mobile audit findings (99 Performance, 98 Accessibility, 100 Best Practices, 100 SEO).

---

## Screenshots & Demo Video

### Landing Page — Desktop

![Desktop Landing Page](docs/screenshots/landing.png)

### Landing Page — Mobile

<img src="docs/screenshots/landing-mobile.png" width="320" alt="Mobile Responsive Landing Page">

### Interactive Calculator & AI Intake

![AI-Assisted Calculator](docs/screenshots/calculator.png)

### Cost Optimization Dashboard

![Cost Optimization Results](docs/screenshots/results.png)

### Model Recommendations

![Model Recommendations and Optimization Strategies](docs/screenshots/recommendations.png)

### Shareable Public Report

![Public Report Snapshot](docs/screenshots/public-report.png)

### Lighthouse Mobile Audit

| Category | Score |
|---|---:|
| Performance | 99/100 |
| Accessibility | 98/100 |
| Best Practices | 100/100 |
| SEO | 100/100 |
| Agentic Browsing | 2/2 |

![Lighthouse Audit](docs/screenshots/lighthouse.png)
### Demo Video

[Watch the PennyPerToken Demo](https://drive.google.com/file/d/1QED-JDw7h9nGQdB_V8cTwKh53Ve4Sie3/view?usp=sharing)
---

## Documentation Index

- [ARCHITECTURE.md](ARCHITECTURE.md) — System design, Mermaid diagrams, data flows, and trade-offs.
- [DATABASE.md](DATABASE.md) — PostgreSQL schema, migration steps, and RLS security.
- [SECURITY.md](SECURITY.md) — Trust boundaries, `$5/UTC-day` AI budget, rate limiting, and privacy controls.
- [PRICING_SOURCES.md](PRICING_SOURCES.md) — Verified provider pricing tables and official source URLs.
- [MODEL_TIERS.md](MODEL_TIERS.md) — Task-specific quality classifications and eligibility rules.
- [COST_ENGINE.md](COST_ENGINE.md) — Deterministic financial formulas, invariants, and worked examples.
- [AI_INTAKE.md](AI_INTAKE.md) — Groq integration, normalization, and provenance rules.
- [PROMPTS.md](PROMPTS.md) — System prompt, extraction schema, and prompt-injection defenses.
- [REPORTING.md](REPORTING.md) — Phase 4C dashboard, exports, and share-card design.
- [DEPLOYMENT.md](DEPLOYMENT.md) — Render deployment and Mailjet sender verification.
- [TESTS.md](TESTS.md) — Automated suites, live verification evidence, and Lighthouse audit.
- [BUILD_LOG.md](BUILD_LOG.md) — Chronological engineering log aligned with Git history.
- [GTM.md](GTM.md) — Go-to-market strategy.
- [UNIT_ECONOMICS.md](UNIT_ECONOMICS.md) — Revenue assumptions, operating costs, CAC and LTV.
- [LANDING_COPY.md](LANDING_COPY.md) — Landing page messaging and positioning.
- [METRICS.md](METRICS.md) — Product metrics and conversion tracking.
- [RETRO.md](RETRO.md) — Project retrospective and personal reflections.
