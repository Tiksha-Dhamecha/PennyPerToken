# PennyPerToken — Security & Cost Protection (Phase 5)

## Data Privacy & Public vs. Private Boundary

- **Public snapshots (`/reports/[id]`):** Built using explicit field allowlisting (`src/lib/reports/public-snapshot.ts`). User-entered workload names are replaced with neutral labels (`Workload 1`, `Workload 2`, ...). Emails, company names, roles, raw natural-language prompts, IP addresses, and API keys are never persisted in public snapshots or returned in public JSON, HTML, metadata, or OG images.
- **Private records (`leads`, `email_deliveries`):** Stored strictly server-side with RLS enabled and zero access for `anon` or `authenticated` roles.
- **Server-side recalculation:** `POST /api/reports` ignores client-supplied totals and re-runs `generateMultiWorkloadReport` deterministically from validated, sanitized workload inputs.
- **Canonical URLs:** Public report URLs are built strictly from `APP_BASE_URL` (never untrusted `Host` or `X-Forwarded-Host` headers).

## Persistent Global $5/UTC-Day AI Spending Cap

Implemented in `src/lib/ai/budget.ts`, `src/lib/db/repositories/ai-usage.ts`, and `src/app/api/intake/route.ts`:

1. **Hard cap:** `$5.00 USD` (`5,000,000` micro-USD) per UTC day. `AI_DAILY_BUDGET_USD` may lower the cap, never raise it above `$5.00`. Setting `0`, negative, or non-numeric values fails closed to `$0` (blocking AI calls).
2. **Conservative upper-bound reservation:** Before calling Groq, we compute worst-case cost using UTF-8 byte length (1 byte ≈ 1 token ceiling, never optimistic `chars/4`), JSON schema byte length, safety framing margin, and `max_tokens * 1.25` (for potential reasoning tokens) using independently versioned internal rates in `INTERNAL_AI_MODEL_PRICING`.
3. **Atomic reservation:** `reserveDailyAiBudget` runs inside a PostgreSQL transaction using `SELECT ... FOR UPDATE` on `daily_ai_usage(budget_day_utc)`. Concurrent requests cannot race past the cap.
4. **Conservative reconciliation:** If Groq returns verified `usage`, the reservation reconciles to actual cost. If usage is missing or the request times out ambiguously, `retainAiBudgetReservation` keeps the conservative charge committed.
5. **Fail-closed behavior:** If `DATABASE_URL` is missing (in production), the DB is unreachable, or the configured `GROQ_MODEL` lacks verified billing rates, AI extraction fails closed (`BUDGET_UNAVAILABLE`). Manual calculation remains fully operational.
6. **Honest limitation:** Absolute provider-side spending caps should also be configured directly in your Groq console on a dedicated application API key.

## Persistent Rate Limiting

- Client IPs are extracted from the rightmost hop of `x-forwarded-for` (appended by Render's trusted edge proxy) and digested with **HMAC-SHA256** (`RATE_LIMIT_SECRET`). Raw IP addresses are never stored.
- Enforced on `POST /api/intake`, `POST /api/reports`, and `POST /api/leads` with HTTP `429` and `Retry-After`.
- Opportunistic bounded cleanup deletes expired rows (50 per call) from `public.rate_limits`.

## Transactional Email Safety (Mailjet)

- Uses Mailjet Send API v3.1 over **HTTPS** (not SMTP).
- All user-derived strings are HTML-escaped in templates.
- `claimEmailDelivery` atomically prevents duplicate/concurrent sends for `(lead_id, purpose)` and never blindly retries `pending`, `provider_accepted`, or `unknown` (timeout) attempts.
- Provider acceptance (`provider_accepted`) is reported honestly and never mislabeled as confirmed inbox delivery.
