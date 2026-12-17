# PennyPerToken — Build & Engineering Log

This log records only actual completed development activity, architectural changes, and verification runs.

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

## Phase 1 — Foundation Architecture (Pre-existing)

- Next.js 16.5.1 (App Router, Turbopack), TypeScript strict mode, Tailwind CSS v4, shadcn/ui, Lucide icons.
- Shared layout (`SiteHeader`, `SiteFooter`, `PageContainer`) and route shells (`/`, `/calculator`, `/reports/[id]`).
- Initial domain contracts in `src/types/index.ts`, formatting utilities in `src/lib/utils/format.ts`, and Vitest setup (`tests/unit/format.test.ts`, `tests/components/navigation.test.tsx`).

---

## Phase 2 — Versioned Model Catalogue & Quality Classification

- Added strongly typed domain contracts in `src/types/models.ts`, `src/types/pricing.ts`, and `src/types/workload.ts`.
- Implemented 19 models across 6 providers (`openai`, `anthropic`, `google`, `mistral`, `deepseek`, `together`) in `src/lib/models/providers/`.
- Added versioned pricing resolution (`getActivePricingVersion`, `getApplicablePricing`, `getContextPricingTier`), alias resolution, and task-specific quality profiles.
- Updated branding tagline to **"Every token counts."** and authored `PRICING_SOURCES.md` and `MODEL_TIERS.md`.

---

## Phase 2.1 — Pricing Correctness, Catalogue Reliability & Testing Hardening

- **Provider Pricing Corrections:**
  - Added OpenAI `gpt-6.3-astra` long-context pricing tier (`> 272,000` input tokens: `$16.00` input / `$60.00` output / `$0.80` cache read / `$20.00` 30m write / `$40.00` 12h write; batch `$8.00` input / `$30.00` output / `$0.40` cache read; >272k batch cache-write kept `null`).
  - Corrected Anthropic Claude 5.2/5.5 minimum cacheable prefix threshold from `1,024` to `512` tokens and bounded Haiku long-context tier to `1,000,000` max context.
  - Updated Google Gemini 4 and Gemini 3.5 Flash-Lite minimum cacheable prefix threshold to `4,096` tokens.
  - Updated Together AI batch pricing for non-discounted models (`glm-5.3`, `muse-glimmer-30b`, `qwen3.5-9b`) to execute at standard serverless rates with `discountAvailable: false`.
- **Pricing Resolution & Immutability Hardening:**
  - Unified `standard`, `batch`, and `off_peak` resolution in `resolveActivePricingVersion()` and `resolveApplicablePricing()` with `effectivePricing`, `effectiveCacheReadPerMillion`, and `effectiveCacheWritePerMillionByTtl`.
  - Added strict calendar date validation (`parseIsoTimestampMs`), context-window upper bound validation, overlapping context-tier detection, and `UNSUPPORTED_SERVICE_TIER` error codes.
  - Deep-froze `PROVIDERS` and `MODEL_CATALOGUE` and returned `structuredClone` copies from public getters; added `validateCatalogueIntegrity()` to detect duplicate IDs and alias collisions.
- **Eligibility, Workload & Formatting Hardening:**
  - Added `evaluateModelEligibility()` and `isReliableForCacheSavings()` in `src/lib/models/quality-tiers.ts`.
  - Fixed `rag_qa` legacy mapping to `"rag-qa"` instead of `"classification"`.
  - Updated `formatCurrency()` in `src/lib/utils/format.ts` to return `"N/A"` for non-finite values (`NaN`, `Infinity`) instead of `"$0.00"`.
- **CI Workflow:** Added `.github/workflows/ci.yml` running `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` on Node.js 24.

---

## Phase 3 — Deterministic Cost Engine & Optimization Intelligence

- **Catalogue Verification:** Added OpenAI `>272,000`-token long-context pricing tiers to `gpt-6.2-sol`, `gpt-6.1-terra`, and `gpt-6-luna` (matching `gpt-6.3-astra`'s 2x input/cache and 1.5x output scaling).
- **Contracts & Architecture:** Added `src/types/cost-engine.ts` and modular engine services (`constants.ts`, `arithmetic.ts`, `validation.ts`, `baseline.ts`, `caching.ts`, `batch.ts`, `off-peak.ts`, `model-switch.ts`, `scenarios.ts`, `recommendations.ts`, `aggregation.ts`) in `src/lib/cost-engine/`.
- **Testing & Documentation:** Added `tests/unit/cost-engine.test.ts`, `COST_ENGINE.md`, and `TESTS.md`.
