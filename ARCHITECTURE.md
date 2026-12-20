# PennyPerToken — System Architecture

PennyPerToken is a single Next.js 16 (App Router, Turbopack) full-stack TypeScript application deployed on Render.

```text
Browser UI (/ , /calculator , /results , /reports/[id] , /methodology)
  ├── Deterministic Cost Engine (src/lib/cost-engine/) — local instant calculation + authoritative server recalculation
  ├── Model Catalogue (src/lib/models/) — 19 immutable versioned models across 6 providers
  ├── Report Presentation & Exports (src/lib/reports/) — waterfall, scenarios, traces, JSON/CSV, 1200×630 SVG/PNG card
  └── API Route Handlers (src/app/api/)
        ├── POST /api/intake   ──► Rate Limit + Atomic $5/day Budget (PostgreSQL) ──► Groq API (openai/gpt-oss-20b)
        ├── POST /api/reports  ──► Rate Limit + Server Recalculation + Sanitizer ──► PostgreSQL (reports)
        └── POST /api/leads    ──► Rate Limit + Lead Save + Delivery Claim       ──► Mailjet Send API v3.1 (HTTPS)
```

## Key Architectural Decisions

1. **No ORM / No Separate Backend:** Uses `pg` directly with explicit parameterized SQL and numbered migrations (`supabase/migrations/001_initial_schema.sql`) for minimal footprint and predictable queries on Supabase Free plan.
2. **Dual-speed Results Flow:** `/results` renders instantaneously from `sessionStorage`, then persists asynchronously via `POST /api/reports` with idempotency keys. Database outages never erase user inputs or block JSON/CSV/PNG exports.
3. **Immutable Historical Snapshots:** `/reports/[id]` renders strictly from the stored `report_snapshot` JSONB column without recalculating against newer catalogue prices.
4. **Dynamic Open Graph:** `/reports/[id]/opengraph-image.tsx` generates 1200×630 PNG previews via Next.js `ImageResponse` on Node.js (Render compatible).
5. **Product Funnel Events:** Lightweight `product_events` table tracks `report_generated`, `public_report_opened`, `email_requested`, `consultation_requested`, and `price_alert_registered` with no PII and no paid analytics SDK.
