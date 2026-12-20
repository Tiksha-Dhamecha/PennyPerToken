# PennyPerToken — Database Architecture (Phase 5)

PennyPerToken uses **Supabase PostgreSQL** (Free plan) via `node-postgres` (`pg`) with explicit parameterized SQL queries and numbered SQL migrations.

## Connection Architecture

- **Driver:** `pg` (`Pool`) wrapped in `src/lib/db/client.ts`.
- **Lazy initialization:** Pool is created only on first runtime query — never during `next build`.
- **Hot-reload safety:** Pool instance is cached on `globalThis.__pennyPerTokenPgPool`.
- **Pool sizing:** Defaults to `DATABASE_POOL_MAX=5` (capped at `10`) for the Supabase Free plan Session pooler.
- **TLS:** Production connections enforce `ssl: { rejectUnauthorized: true }` with optional trusted CA via `DATABASE_CA_CERT`.
- **Timeouts:** `connectionTimeoutMillis` (default 8s) and `statement_timeout` (default 10s).

## Schema (`supabase/migrations/001_initial_schema.sql`)

| Table | Purpose | Public? |
|---|---|---|
| `reports` | Immutable sanitized workload + report JSONB snapshots pinned to `pricing_snapshot_date`. | Yes (neutral labels only, no PII) |
| `leads` | Email, optional company/role/spend band, `lead_type`, `price_alert_opt_in`. | **Private** (server-only) |
| `email_deliveries` | Delivery slot claims, Mailjet MessageID, status (`pending`, `provider_accepted`, `failed`, `unknown`). | **Private** (server-only) |
| `daily_ai_usage` | Global UTC-day spending ledger in integer micro-USD (`$1.00 = 1,000,000`). | **Private** (server-only) |
| `ai_usage_reservations` | Individual atomic cost reservations (`reserved`, `reconciled`, `retained_unknown`). | **Private** (server-only) |
| `rate_limits` | Persistent HMAC-hashed client IP rate-limit buckets with bounded cleanup. | **Private** (server-only) |
| `product_events` | Lightweight non-sensitive funnel events (`report_generated`, `public_report_opened`, etc.). | **Private** (server-only) |

## Applying Migrations via Supabase SQL Editor

1. Open your Supabase project dashboard → **SQL Editor**.
2. Click **New query**.
3. Copy the entire contents of `supabase/migrations/001_initial_schema.sql`.
4. Click **Run** and verify all 7 tables appear under **Table Editor** with RLS enabled.
5. Copy the **Session pooler** connection string from **Project Settings → Database → Connection string** into `DATABASE_URL` in `.env.local` (and Render Environment settings).

## Security & Free Plan Limitations

- Row Level Security (`ENABLE ROW LEVEL SECURITY`) is enabled on all 7 tables, and `ALL` privileges are revoked from `PUBLIC`, `anon`, and `authenticated`.
- Never assume RLS alone protects privileged roles — all queries execute exclusively server-side through allowlisted repository functions.
- An optional commented `pennypertoken_app` least-privilege runtime role template is included at the end of `001_initial_schema.sql`.
- Supabase Free plan projects pause after inactivity and have limited concurrent connections; keep `DATABASE_POOL_MAX <= 5`.
