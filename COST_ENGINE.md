# PennyPerToken — Deterministic Cost Engine Architecture

## 1. Architecture Overview

The Phase 3 / 3.1 cost engine lives in `src/lib/cost-engine/` and is 100% deterministic, pure TypeScript, and independent of external LLM APIs, databases, or deployment infrastructure:

- `constants.ts` — Unit constants (`TOKENS_PER_MILLION`, `MONTHS_PER_YEAR`, `HYPOTHETICAL_COMMITMENT_DISCOUNT_PERCENT`) and valid enum sets.
- `arithmetic.ts` — Precision-preserving token/storage/savings arithmetic (`roundForDisplay` is used only for presentation).
- `validation.ts` — Runtime validation of `CostEngineWorkloadInput` (booleans, providers, percentages, TTL, capacity, combined input+output shared context, non-finite overflow checks, duplicate IDs).
- `cache-assumptions.ts` — Unified cache-assumption resolver (`resolveCacheAssumptions`, `resolveCachedPrefixTokens`) enforcing `ordinaryInputTokens + cacheReadTokens + cacheWriteTokens = totalInputTokens` and rejecting missing or conflicting hit/write assumptions.
- `baseline.ts` — Mutually exclusive traffic-segment and token-category baseline calculator with provider block alignment (`128`-token OpenAI, `64`-token Mistral) and shared vs. separate cache storage accounting.
- `caching.ts` — Provider-specific prompt caching evaluator.
- `batch.ts` — Asynchronous batch processing evaluator.
- `off-peak.ts` — Time-window off-peak scheduling evaluator.
- `model-switch.ts` — Candidate model filtering with explicit exclusion reasons and substitution cost evaluation.
- `routing.ts` — Request-level model routing (`easyRequestPercent` routed to a smaller model while complex requests remain on the current model).
- `scenarios.ts` — Independent evaluation of single and combined scenarios with step-by-step `contributionBreakdown`.
- `recommendations.ts` — Deterministic ranking (`monthlySavingsUsd` desc → `qualityTier` desc → `scenarioId` asc).
- `aggregation.ts` — Multi-workload aggregation, consistent `reportPricingDate` enforcement, partial/incomplete report handling, and isolated hypothetical 20% Meterline commitment simulation.

---

## 2. Accounting Formulas & Invariants

- **Monthly Input / Output Tokens:** `monthlyRequests * avgInputTokens` / `monthlyRequests * avgOutputTokens`
- **Token Cost (USD):** `(tokenCount / 1_000_000) * applicableRatePerMillion`
- **Storage Cost (USD):** `(alignedPrefixTokens * cacheStorageHoursPerMonth / 1_000_000) * storageRatePerMillionPerHour`
- **Strict Cache-Token Invariant:**
  `ordinaryInputTokens + cacheReadTokens + cacheWriteTokens = totalInputTokens` (with `hitFraction + writeFraction <= 1.0`, never masked by `Math.max`).
- **Cache Storage Sharing (`cacheInstanceMode`):**
  - `"shared"` (default): Storage is billed **once** per workload across all cached traffic segments.
  - `"separate"`: Storage is billed independently per cached traffic segment.
- **Contribution Reconciliation:**
  For every eligible scenario, `sum(contributionBreakdown.map(s => s.incrementalSavingsUsd)) === monthlySavingsUsd`.

---

## 3. Verified Model Capacities

- **OpenAI GPT-6 (`gpt-6.3-astra`, `gpt-6.2-sol`, `gpt-6.1-terra`, `gpt-6-luna`):** `1,050,000` context window, `128,000` max output tokens.
- **Anthropic Claude 5.2 / 5.5 (`claude-fable-5-2`, `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`):** `1,000,000` shared context window, `128,000` max output tokens (`https://platform.claude.com/docs/en/models/overview`).
- **DeepSeek (`deepseek-v4-pro`, `deepseek-flash`):** `1,000,000` shared context window, `393,216` (`384K`) max output tokens (`https://api-docs.deepseek.com/quick_start/pricing/`).
- **Google Gemini:** `1,000,000` context window (`64,000` max output on `gemini-3.5-flash-lite`; `null` unverified on Gemini 4).
- **Mistral & Together AI:** Shared context windows (`1,000,000` / `256,000` / `131,072`); `maxOutputTokens` remains `null` (unverified).

---

## 4. Worked Numerical Examples

1. **Standard Baseline (`gpt-6.2-sol`):** `1,000,000` reqs × `1,000` in (`$2.00/M`) + `500` out (`$10.00/M`) = `$7,000.00/mo`.
2. **Replacement Cache-Write (`gpt-6.2-sol`):** `100,000` reqs × `2,000` in (`1,408` aligned from `1,500` using `128`-token blocks, or `1,408` vs `1,536` — exact `1,408` aligned tokens at `80%` hit / `20%` `30m` write): trailing unaligned tokens remain ordinary input.
3. **Request-Level Routing (`gpt-6.3-astra` → `70%` easy to `gpt-6-luna`):**
   - `100,000` reqs (`1,000` in, `500` out): Astra baseline = `$2,800.00/mo`.
   - `30%` complex on Astra (`30,000` reqs) = `$840.00/mo`.
   - `70%` easy on Luna (`70,000` reqs) = `$24.50/mo`.
   - Total routed cost = `$864.50/mo`; savings = `$1,935.50/mo` (`69.125%`).
