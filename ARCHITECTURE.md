# PennyPerToken — System Architecture

PennyPerToken is a full-stack **Next.js 16 (App Router, Turbopack)** application written in strict **TypeScript** and deployed on **Render** (Node.js `24.x`).

## High-Level Architecture

```mermaid
flowchart LR
  User["Browser Client"] --> UI["Next.js App Router UI (/ , /calculator , /results , /reports/[id] , /methodology)"]
  UI --> EngineLocal["Deterministic Cost Engine (Client Instant Preview)"]
  UI -->|"POST /api/intake"| Intake["Intake API"]
  UI -->|"POST /api/reports"| ReportsAPI["Reports API"]
  UI -->|"POST /api/leads"| LeadsAPI["Leads API"]

  Intake --> RateLimit["HMAC-SHA256 Rate Limiter"]
  Intake --> Budget["Atomic $5/UTC-Day AI Budget"]
  Intake --> Groq["Groq API (openai/gpt-oss-20b)"]

  ReportsAPI --> RateLimit
  ReportsAPI --> EngineServer["Deterministic Cost Engine (Authoritative)"]
  ReportsAPI --> Sanitizer["Allowlist Public Sanitizer"]

  LeadsAPI --> RateLimit
  LeadsAPI --> Mailjet["Mailjet Send API v3.1 (HTTPS)"]

  RateLimit --> PG[("Supabase PostgreSQL (TLS + RLS)")]
  Budget --> PG
  Sanitizer --> PG
  LeadsAPI --> PG
```

## Separation of AI Extraction from Financial Arithmetic

- **AI (`src/lib/ai/`):** Exclusively extracts structured workload parameters from plain English into a strict JSON schema with field provenance (`explicit`, `derived`, `inferred`, `suggested`, `missing`). The extraction prompt contains **no pricing data** and never computes dollar costs, savings, or rankings.
- **Deterministic Engine (`src/lib/cost-engine/`):** Pure TypeScript arithmetic using the immutable, versioned 19-model catalogue (`src/lib/models/`). Runs locally for instant feedback on `/results` and re-runs authoritatively on `POST /api/reports` before persisting.

## End-to-End Data Flow

1. The user describes one or more LLM workloads in plain English
   or enters the parameters manually.

2. For natural-language input, the server validates the request,
   enforces rate limits, and reserves an AI spending allowance
   before calling Groq.

3. Groq extracts structured workload parameters. The server validates
   the output against the schema and resolves supported model names.

4. The user reviews extracted parameters, missing fields, and
   assumptions before confirming the workload.

5. The deterministic TypeScript engine calculates baseline costs,
   evaluates eligible optimization strategies, and ranks alternatives
   according to cost and quality constraints.

6. The results dashboard displays monthly and annual savings,
   per-workload recommendations, and the savings contribution waterfall.

7. The server independently recalculates the report, sanitizes private
   information, and stores an immutable snapshot in PostgreSQL.

8. A unique public report URL is returned. Users can share the report,
   export its data, or submit the savings-dependent lead capture form.

## Folder Structure

```text
src/
  app/
    api/
      intake/route.ts         # AI extraction with persistent budget & rate limit
      reports/route.ts        # Authoritative recalculation, sanitization & persistence
      leads/route.ts          # Lead validation, dedupe & Mailjet delivery
    calculator/page.tsx       # Interactive multi-workload calculator
    methodology/page.tsx      # Live catalogue pricing & methodology reference
    reports/[id]/
      page.tsx                # Public immutable SSR report + OG/Twitter metadata
      opengraph-image.tsx     # Dynamic 1200×630 PNG preview image
    results/page.tsx          # Instant session-backed dashboard + async save
  components/
    brand/                    # Original PennyPerToken SVG brand mark
    features/calculator/      # IntakePanel, WorkloadCard, ModelSelector, sliders, summary
    features/landing/         # Hero, live ExampleReportPreview, FAQ
    features/reports/         # CostSummary, SavingsWaterfall, ScenarioComparison, LeadCaptureCard, ShareCard
    layout/                   # SiteHeader, SiteFooter
  lib/
    ai/                       # Config, prompts, schema, Groq client, normalization, $5/day budget
    calculator/               # Presets, localStorage draft, sessionStorage report & fresh reset signal
    cost-engine/              # Baseline, caching, batch, off-peak, routing, model-switch, aggregation
    db/                       # Lazy bounded pg.Pool, TLS error handling, parameterized repositories
    email/                    # EmailProvider interface, Mailjet HTTPS client, escaped templates
    leads/                    # Shared savings-tier classification & server validation
    models/                   # 6 providers, 19 immutable versioned models, pricing resolver, quality tiers
    reports/                  # Calculation identity, public sanitizer, selectors, JSON/CSV/SVG exports
    security/                 # Canonical APP_BASE_URL, HMAC rate limiting
  types/                      # Shared domain, pricing, workload, AI-intake, and report contracts
supabase/
  migrations/001_initial_schema.sql
tests/
  unit/                       # 12 Vitest unit test files
  components/                 # 6 Vitest component test files
  e2e/                        # 4 Playwright production-build E2E specs
```

## PostgreSQL Schema & Relationships

```mermaid
erDiagram
  reports ||--o{ leads : "has"
  leads ||--o{ email_deliveries : "tracks"
  daily_ai_usage ||--o{ ai_usage_reservations : "reserves"
  reports ||--o{ product_events : "records"

  reports {
    uuid id PK
    timestamptz created_at
    date pricing_snapshot_date
    text idempotency_key UK
    jsonb workloads_snapshot
    jsonb report_snapshot
    numeric monthly_savings_usd
    text completeness_status
    boolean is_public
  }
  leads {
    uuid id PK
    uuid report_id FK
    text email
    text lead_type
    boolean price_alert_opt_in
  }
  email_deliveries {
    uuid id PK
    uuid lead_id FK
    text purpose
    text provider_message_id
    text status
    integer attempt_count
  }
  daily_ai_usage {
    date budget_day_utc PK
    bigint committed_cost_micro_usd
    bigint reserved_cost_micro_usd
  }
  ai_usage_reservations {
    uuid id PK
    date budget_day_utc FK
    bigint reserved_cost_micro_usd
    text status
  }
  rate_limits {
    text bucket_key PK
    text endpoint PK
    bigint window_start_ms PK
    integer request_count
  }
  product_events {
    uuid id PK
    text event_type
    uuid report_id FK
  }
```

## Key Flows

1. **Natural-Language Extraction:** User text → `POST /api/intake` → body check → persistent HMAC rate limit → atomic `$5/UTC-day` budget reservation → Groq Chat Completions (`strict: true` JSON Schema) → runtime schema validation → catalogue alias/mismatch resolution → deterministic cadence normalization → usage reconciliation → provenance review & user assumption confirmation.
2. **Public Report Persistence & Isolation:** `/results` renders immediately from `sessionStorage` and derives a canonical `calculationIdentity` over normalized financial inputs + `reportPricingDate`. `ResultsShell` posts `POST /api/reports` with `idempotencyKey: calculationIdentity`, guards completion with `isMountedRef + activeIdentityRef + activeRequestSeqRef` (safe under React Strict Mode and rapid calculation switches), and keys `<LeadCaptureCard />` by `${identity}:${reportId}` so state never leaks across calculations.
3. **New Calculation Reset:** Clicking **New calculation** clears `localStorage` draft and active `sessionStorage` report, sets a fresh-session signal (`markFreshCalculatorRequested()`), and dispatches `FRESH_CALCULATOR_EVENT` so even a retained Next.js 16 `<CalculatorShell />` resets cleanly to factory defaults.
4. **Lead Capture & Mailjet:** `POST /api/leads` validates `reportId`, normalized email, explicit `priceAlertOptIn` (for `price_alert`), and `leadType` against the persisted report's `monthlySavingsUsd`; deduplicates `(report_id, email, lead_type)`; atomically claims `email_deliveries` slot; sends escaped HTML + plain-text via Mailjet Send API v3.1 (HTTPS); and distinguishes `provider_accepted` from confirmed inbox receipt.

## LLM Cost & Latency Protection

### Cost Protection

- A hard application-level spending ceiling of $5 per UTC day.
- Atomic PostgreSQL budget reservations before external AI calls.
- Conservative cost estimation using input size and maximum output tokens.
- Maximum natural-language input length of 8,000 characters.
- Maximum of 10 workloads per extraction.
- Persistent per-IP rate limiting of 5 intake requests per minute.
- Failed or uncertain usage reconciliation retains conservative charges.
- Missing database connectivity or invalid budget configuration
  blocks AI extraction rather than allowing uncontrolled spending.

When the daily budget is exhausted, AI-assisted extraction becomes
unavailable. Users can continue using the manual calculator without
incurring additional LLM API costs.

### Latency Protection

- AI intake requests have a configured 30-second timeout.
- Financial calculations run locally using deterministic TypeScript.
- Report persistence occurs asynchronously after displaying results.
- Client-side report persistence has a 15-second timeout and retry option.
- Mailjet requests have a configured 10-second timeout.
- Database connections and SQL statements have bounded timeouts.

The application does not require an LLM call for cost calculations,
recommendation ranking, report rendering, or manual workload analysis.

The spending and timeout mechanisms have automated regression coverage.
Live production budget exhaustion and high-concurrency load testing
have not yet been performed.

## Scaling to 10,000 Reports / Day

At **10,000 reports/day** (~`0.12` avg req/s, bursting to ~`5–10` req/s during a Hacker News spike(assumptions)):

- **Compute (Render):** Horizontal scaling to 2–3 always-on Node.js instances removes cold starts. Because state lives in PostgreSQL (not local disk or in-memory rate limits), instances are stateless.
- **Database (PostgreSQL):** Upgrade from Supabase Free Session pooler to a **Transaction pooler (PgBouncer)** with higher connection limits. At ~`25–50 KB` per JSONB report, `10,000` reports/day ≈ `250–500 MB/day` (~`7.5–15 GB/month`), requiring paid storage, partitioning/archival of old `rate_limits` and `product_events` rows, and CDN/HTTP caching (`Cache-Control: public, max-age=3600, s-maxage=86400`) on immutable `/reports/[id]` pages and `/opengraph-image` PNGs.
- **Async side effects:** Move `email_deliveries` and `product_events` writes to a lightweight background queue so user requests never wait on external email latency.
- **AI Extraction Cap:** Maintain the mandatory $5/UTC-day ceilingby encouraging manual workload entry, reducing prompt overhead, and evaluating privacy-safe extraction caching. Any increase in the daily budget would require a separately authorized future production configuration outside the assignment constraints.

## Technology Stack Rationale

| Technology | Reason for Selection |
|---|---|
| Next.js 16 | Combines frontend rendering, server-side API routes, dynamic report pages, and social metadata in one application. |
| TypeScript | Provides strict contracts for financial calculations, workload parameters, pricing records, and API responses. |
| Tailwind CSS & shadcn/ui | Enables a consistent, responsive interface without adopting a prebuilt dashboard template. |
| Supabase PostgreSQL | Provides persistent relational storage, transactions, uniqueness constraints, and JSONB report snapshots. |
| Groq | Supports structured natural-language extraction with bounded model usage and request timeouts. |
| Mailjet | Provides transactional email through an HTTPS API without requiring a separate SMTP infrastructure. |
| Render | Supports deployment of the complete Next.js application as a Node.js web service. |
| Vitest & Playwright | Support deterministic calculation tests, component regression tests, and end-to-end browser verification. |

## Key Technology Decisions & Trade-Offs

- **Direct `pg` instead of Prisma/ORM:** Smaller runtime footprint, exact control over `SELECT ... FOR UPDATE`, `pricing_snapshot_date::text`, and Supabase Free-plan pool size (`max: 5`).
- **Dual-speed results flow:** Instant local calculation with background persistence ensures database outages never block analysis or JSON/CSV/PNG exports.
- **Immutable JSONB snapshots:** Historical `/reports/[id]` pages never drift when catalogue prices update.
- **HTTPS email API (Mailjet) instead of SMTP:** Required for Render Free-plan outbound compatibility.
- **Standard Next.js `ImageResponse`:** Generates dynamic `1200×630` OG images on Render Node.js without Vercel-specific packages.
