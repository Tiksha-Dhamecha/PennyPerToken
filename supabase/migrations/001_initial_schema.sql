-- PennyPerToken — Phase 5 Initial Schema Migration
-- Compatible with Supabase PostgreSQL (Free plan, SQL Editor).
-- Non-destructive: uses CREATE TABLE IF NOT EXISTS and safe grants.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Immutable public-shareable optimization reports (no PII, no raw prompts)
CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  schema_version TEXT NOT NULL DEFAULT '1.0',
  pricing_snapshot_date DATE NOT NULL,
  idempotency_key TEXT UNIQUE,
  workloads_snapshot JSONB NOT NULL,
  report_snapshot JSONB NOT NULL,
  current_monthly_spend_usd NUMERIC(14, 4),
  optimized_monthly_spend_usd NUMERIC(14, 4),
  monthly_savings_usd NUMERIC(14, 4),
  annual_savings_usd NUMERIC(14, 4),
  savings_percent NUMERIC(8, 4),
  completeness_status TEXT NOT NULL CHECK (completeness_status IN ('complete', 'partial', 'unavailable')),
  is_public BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE INDEX IF NOT EXISTS idx_reports_created_at
  ON public.reports (created_at DESC);

-- 2. Private leads (email never exposed on public report routes)
CREATE TABLE IF NOT EXISTS public.leads (
  id UUID PRIMARY KEY,
  report_id UUID NOT NULL REFERENCES public.reports(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  company_name TEXT,
  role TEXT,
  spend_band TEXT,
  lead_type TEXT NOT NULL CHECK (lead_type IN ('save_report', 'consultation_request', 'price_alert')),
  price_alert_opt_in BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_leads_report_email_type UNIQUE (report_id, email, lead_type)
);

CREATE INDEX IF NOT EXISTS idx_leads_report_id
  ON public.leads (report_id);

CREATE INDEX IF NOT EXISTS idx_leads_email
  ON public.leads (email);

-- 3. Transactional email delivery tracking (prevents duplicate sends)
CREATE TABLE IF NOT EXISTS public.email_deliveries (
  id UUID PRIMARY KEY,
  lead_id UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL,
  provider TEXT NOT NULL,
  provider_message_id TEXT,
  status TEXT NOT NULL CHECK (status IN ('pending', 'provider_accepted', 'failed', 'unknown')),
  attempt_count INTEGER NOT NULL DEFAULT 1 CHECK (attempt_count >= 1),
  error_category TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_email_deliveries_lead_purpose UNIQUE (lead_id, purpose)
);

CREATE INDEX IF NOT EXISTS idx_email_deliveries_lead_id
  ON public.email_deliveries (lead_id);

-- 4. Persistent global daily AI spending ledger (micro-USD integers: $1.00 = 1,000,000)
CREATE TABLE IF NOT EXISTS public.daily_ai_usage (
  budget_day_utc DATE PRIMARY KEY,
  request_count INTEGER NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  input_tokens BIGINT NOT NULL DEFAULT 0 CHECK (input_tokens >= 0),
  output_tokens BIGINT NOT NULL DEFAULT 0 CHECK (output_tokens >= 0),
  committed_cost_micro_usd BIGINT NOT NULL DEFAULT 0 CHECK (committed_cost_micro_usd >= 0),
  reserved_cost_micro_usd BIGINT NOT NULL DEFAULT 0 CHECK (reserved_cost_micro_usd >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Individual AI budget reservations for atomic reconciliation
CREATE TABLE IF NOT EXISTS public.ai_usage_reservations (
  id UUID PRIMARY KEY,
  budget_day_utc DATE NOT NULL REFERENCES public.daily_ai_usage(budget_day_utc) ON DELETE CASCADE,
  model_id TEXT NOT NULL,
  reserved_cost_micro_usd BIGINT NOT NULL CHECK (reserved_cost_micro_usd >= 0),
  actual_cost_micro_usd BIGINT CHECK (actual_cost_micro_usd IS NULL OR actual_cost_micro_usd >= 0),
  input_tokens BIGINT CHECK (input_tokens IS NULL OR input_tokens >= 0),
  output_tokens BIGINT CHECK (output_tokens IS NULL OR output_tokens >= 0),
  status TEXT NOT NULL CHECK (status IN ('reserved', 'reconciled', 'retained_unknown')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_usage_reservations_day
  ON public.ai_usage_reservations (budget_day_utc, status);

-- 6. Persistent privacy-preserving rate-limit buckets (HMAC-hashed IP keys only)
CREATE TABLE IF NOT EXISTS public.rate_limits (
  bucket_key TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  window_start_ms BIGINT NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 1 CHECK (request_count >= 1),
  expires_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (bucket_key, endpoint, window_start_ms)
);

CREATE INDEX IF NOT EXISTS idx_rate_limits_expires_at
  ON public.rate_limits (expires_at);

-- 7. Lightweight non-sensitive product funnel events
CREATE TABLE IF NOT EXISTS public.product_events (
  id UUID PRIMARY KEY,
  event_type TEXT NOT NULL CHECK (
    event_type IN (
      'report_generated',
      'public_report_opened',
      'email_requested',
      'consultation_requested',
      'price_alert_registered'
    )
  ),
  report_id UUID REFERENCES public.reports(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_product_events_type_created
  ON public.product_events (event_type, created_at DESC);

-- Security: Enable Row Level Security and revoke public/client-facing role access.
-- All database access happens strictly from the server-side Next.js API/RSC layer.
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_ai_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_usage_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_events ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  REVOKE ALL ON TABLE
    public.reports,
    public.leads,
    public.email_deliveries,
    public.daily_ai_usage,
    public.ai_usage_reservations,
    public.rate_limits,
    public.product_events
  FROM PUBLIC;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON TABLE
      public.reports,
      public.leads,
      public.email_deliveries,
      public.daily_ai_usage,
      public.ai_usage_reservations,
      public.rate_limits,
      public.product_events
    FROM anon;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON TABLE
      public.reports,
      public.leads,
      public.email_deliveries,
      public.daily_ai_usage,
      public.ai_usage_reservations,
      public.rate_limits,
      public.product_events
    FROM authenticated;
  END IF;
END $$;

-- Optional least-privilege runtime role setup (run separately if desired):
-- CREATE ROLE pennypertoken_app LOGIN PASSWORD 'REPLACE_WITH_STRONG_SECRET';
-- GRANT USAGE ON SCHEMA public TO pennypertoken_app;
-- GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
--   public.reports, public.leads, public.email_deliveries,
--   public.daily_ai_usage, public.ai_usage_reservations,
--   public.rate_limits, public.product_events
-- TO pennypertoken_app;
