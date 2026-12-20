# PennyPerToken — Build & Engineering Log

This log records only actual completed development activity and verification runs.

## Environment & Clean Installation

- **Required Node.js Version:** `24.x` (verified with `v24.13.0` and `npm 11.6.2`; see `.nvmrc`).
- **Clean Install & Verification:**
  ```bash
  npm ci
  npm run typecheck
  npm run lint
  npm test
  npm run build
  ```
  

---

## Daily Entries

### 2026-12-16 — Phase 2, Phase 2.1, and Phase 3 Implementation
- **Phase 2:** Implemented 19-model versioned catalogue across 6 providers (`openai`, `anthropic`, `google`, `mistral`, `deepseek`, `together`), quality profiles, `PRICING_SOURCES.md`, `MODEL_TIERS.md`, and updated tagline to `"Every token counts."`.
- **Phase 2.1:** Added OpenAI `>272k` tier for `gpt-6.3-astra`, corrected Anthropic `512`-token and Gemini `4,096`-token cache minimums, unified `standard`/`batch`/`off_peak` pricing resolution, deep-froze catalogue records, added `evaluateModelEligibility()`, updated `formatCurrency()` for non-finite values, and added `.github/workflows/ci.yml`.
- **Phase 3:** Added OpenAI `>272k` tiers to `gpt-6.2-sol`, `gpt-6.1-terra`, and `gpt-6-luna`; implemented `src/types/cost-engine.ts` and modular engine services in `src/lib/cost-engine/`; added `COST_ENGINE.md`, `TESTS.md`, and `tests/unit/cost-engine.test.ts` (92 passing tests).

### 2026-12-17 — Phase 3.1 Financial Correctness, Request Routing & Engine Hardening
- Verified and populated `128,000` max output tokens for all 4 Anthropic Claude 5.2/5.5 models and `393,216` (`384K`) max output tokens for both DeepSeek models (`sharedContextWindow: true`).
- Implemented unified cache-assumption resolver (`src/lib/cost-engine/cache-assumptions.ts`) enforcing `ordinaryInputTokens + cacheReadTokens + cacheWriteTokens = totalInputTokens`, rejecting missing/conflicting hit and write assumptions, and implementing OpenAI `128`-token / Mistral `64`-token prefix block alignment.
- Fixed multi-segment cache storage accounting (`cacheInstanceMode: "shared" | "separate"`).
- Implemented request-level routing (`src/lib/cost-engine/routing.ts`) and step-by-step `contributionBreakdown` reconciliation across single and combined scenarios.
- Strengthened runtime validation for booleans, provider lists, overflow, combined context capacity, `maxInputTokens`, and consistent report pricing dates.
- Expanded regression tests in `tests/unit/cost-engine.test.ts` and verified with `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build`.

### 2026-12-17 — Phase 4A Premium Frontend, Interactive Calculator & Engine Integration
- Implemented the midnight-violet-gold visual design system (`#080A13`, `#101426`, `#A78BFA`, `#DFC38A`, `#F1EEF9`) in `src/app/globals.css`, original `BrandMark` in `src/components/brand/brand-mark.tsx`, custom `src/app/icon.svg`, and `src/app/not-found.tsx`.
- Updated `SiteHeader`, `SiteFooter`, and `RootLayout` with Phase 4A navigation (`How it works`, `Model prices`, `Calculate savings`).
- Redesigned `/` (`HeroSection`, `ExampleReportPreview` powered by live `generateMultiWorkloadReport(EXAMPLE_WORKLOADS)`, `ProviderStrip`, `HowItWorks`, `OptimizationFeatures`, `FaqSection`).
- Built `/calculator` (`CalculatorShell`, `IntakePanel`, `WorkloadCard`, `ModelSelector`, `QualitySelector`, `PercentageControl`, `AdvancedSettings`, `WorkloadSummary`) with versioned `localStorage` draft persistence (`src/lib/calculator/storage.ts`) and Phase 3.1 validation/engine execution.
- Built `/results` (`ResultsShell`, `CostSummary`, `CostComparison`, `WorkloadResultCard`) backed by `sessionStorage` and `/methodology` displaying live catalogue pricing and official sources.
- Added frontend integration tests (`tests/components/calculator.test.tsx`, `tests/components/results.test.tsx`, updated `tests/components/navigation.test.tsx`) and verified `typecheck`, `lint`, `test`, `build`, and local desktop/mobile browser rendering.

### 2026-12-18 — Calculator Submission Lifecycle Fix & Phase 4B AI Workload Intake
- Refactored `handleAnalyze` in `src/components/features/calculator/calculator-shell.tsx` to use `try / catch / finally { setIsSubmitting(false); }` and `useTransition` so retained Next.js route state never leaves `Analyze costs` stuck in `"Analyzing..."`; added Playwright production-browser E2E test (`tests/e2e/calculator-lifecycle.spec.ts`).
- Implemented Phase 4B server-side AI workload extraction (`POST /api/intake`) using Groq (`openai/gpt-oss-20b`, strict `json_schema`), runtime schema validation, catalogue-backed model resolution, deterministic daily/weekly-to-monthly cadence normalization, field provenance tracking, and bounded in-memory rate limiting (`src/lib/ai/`, `src/lib/security/rate-limit.ts`).
- Integrated AI intake into `HeroIntake`, `IntakePanel`, `WorkloadCard`, and `CalculatorShell` with independent loading state (`isExtracting`), replace/append prompt, assumption confirmation gate, and Phase 4A UI polish; documented in `AI_INTAKE.md` and `.env.example`.

### 2026-12-19 — Phase 4C Advanced Financial Reporting & Share Card
- Built pure report presentation, selector, export, and share-card modules in `src/lib/reports/` (`presentation.ts`, `selectors.ts`, `export-json.ts`, `export-csv.ts`, `share-card.ts`) with formula-injection-safe CSV export and privacy-preserving 1200×630 SVG/PNG share cards.
- Upgraded `/results` with `ReportHeader`, `ReportExportActions`, 4-card `CostSummary` (distinguishing existing-discount spend from undiscounted baseline), accessible `SavingsWaterfall`, `ScenarioComparison` (filtering & sorting), `AlternativeModels` (deduplicated top 3 with task-specific quality tiers), `CalculationDetails` (*How we calculated this* traces), `PricingSources`, `RecommendationRisks`, isolated `CommitmentSimulation`, `ShareCardPreview`, and corrupted `sessionStorage` recovery.
- Added `REPORTING.md`, updated `TESTS.md` and `README.md`, and added unit, component, and Playwright E2E tests (`report-selectors.test.ts`, `report-export.test.ts`, `reports.test.tsx`, `report-dashboard.spec.ts`).

### 2026-12-19 — Phase 5 Database Persistence, Lead Capture, Mailjet & Security
- Installed `pg` and `@types/pg`; added `supabase/migrations/001_initial_schema.sql` (7 RLS-protected tables: `reports`, `leads`, `email_deliveries`, `daily_ai_usage`, `ai_usage_reservations`, `rate_limits`, `product_events`).
- Implemented lazy, bounded, TLS-verified `node-postgres` pool and parameterized repositories in `src/lib/db/`.
- Implemented `POST /api/reports` (authoritative server-side recalculation, strict allowlist sanitization, neutral labels, idempotency), public `/reports/[id]` SSR page with real 404 handling, and 1200×630 dynamic Open Graph image (`src/app/reports/[id]/opengraph-image.tsx`).
- Implemented `POST /api/leads`, savings-dependent `LeadCaptureCard` (`>$1,000` Meterline consultation request, `$50–$1,000` save report, `<$50` price-alert interest with explicit consent), and Mailjet Send API v3.1 HTTPS client (`src/lib/email/`).
- Implemented persistent global $5/UTC-day AI budget enforcement (`src/lib/ai/budget.ts`) using atomic PostgreSQL row-level locking (`SELECT ... FOR UPDATE`), conservative upper-bound micro-USD reservations, fail-closed checks on `POST /api/intake`, and HMAC-SHA256 persistent rate limiting.
- Created `DATABASE.md`, `SECURITY.md`, `DEPLOYMENT.md`, and `ARCHITECTURE.md`; updated `.env.example`, `README.md`, and `TESTS.md`; added `phase5-security.test.ts` and `phase5-email-leads.test.ts`.

### 2026-12-20 — Production OG Metadata & Privacy FAQ Corrections
- Diagnosed and fixed `og:image` / `twitter:image` falling back to `http://localhost:10000` on Render by adding runtime `metadataBase` in `src/app/layout.tsx`, `buildPublicReportOgImageUrl()` in `src/lib/security/app-url.ts`, and explicit absolute `openGraph.images` / `twitter.images` in `src/app/reports/[id]/page.tsx`.
- Removed duplicate `| PennyPerToken` suffix from `reports/[id]` page titles (handled by root layout's `title.template`).
- Updated the landing page Privacy FAQ (`src/components/features/landing/faq-section.tsx`) and `src/components/features/reports/report-header.tsx` to accurately reflect Phase 5 PostgreSQL persistence, Groq extraction, Mailjet transactional email, private lead storage, and explicit price-alert consent.
- Added `tests/unit/report-metadata.test.tsx`.

### 2026-12-20 — Final Security & Abuse-Protection Audit
- Audited daily AI budget enforcement, persistent HMAC rate limiting, public snapshot sanitization, lead/email safety, parameterized SQL queries, TLS verification (`rejectUnauthorized: true`), `NEXT_PUBLIC_*` exposure, and Git secret tracking (`git ls-files` confirmed only `.env.example` is tracked).
- **Fixed defect:** `getEffectiveDailyBudgetMicroUsd()` in `src/lib/ai/budget.ts` previously returned `$5.00` when `AI_DAILY_BUDGET_USD` was `0`, negative, or non-numeric; updated to fail closed to `0` micro-USD.
- Added fail-closed regression assertions to `tests/unit/phase5-security.test.ts` and updated `SECURITY.md` and `TESTS.md`.
