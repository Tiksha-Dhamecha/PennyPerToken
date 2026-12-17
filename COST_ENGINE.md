# PennyPerToken — Deterministic Cost Engine Architecture

## 1. Architecture Overview

The Phase 3 cost engine lives in `src/lib/cost-engine/` and is 100% deterministic, pure TypeScript, and independent of external LLM APIs, databases, or deployment infrastructure:

- `constants.ts` — Unit constants (`TOKENS_PER_MILLION`, `MONTHS_PER_YEAR`, `HYPOTHETICAL_COMMITMENT_DISCOUNT_PERCENT`) and valid enum sets.
- `arithmetic.ts` — Precision-preserving token/storage/savings arithmetic (`roundForDisplay` is used only for presentation).
- `validation.ts` — Runtime validation of `CostEngineWorkloadInput`, duplicate ID detection, capacity checks, fractional token `Math.ceil` rounding, and TTL validation.
- `baseline.ts` — Mutually exclusive traffic-segment and token-category baseline calculator (distinguishing `currentMonthlyCostUsd` from `unoptimizedStandardMonthlyCostUsd`).
- `caching.ts` — Provider-specific prompt caching evaluator (minimum prefix, replacement vs. surcharge write pricing, explicit storage cost, conditional hit-rate handling).
- `batch.ts` — Asynchronous batch processing evaluator (latency sensitivity, `discountAvailable` vs. standard-rate batch execution, no double-counting).
- `off-peak.ts` — Time-window off-peak scheduling evaluator (e.g., DeepSeek UTC windows).
- `model-switch.ts` — Candidate model filtering with explicit exclusion reasons and substitution cost evaluation.
- `scenarios.ts` — Independent evaluation of single and combined scenarios (enforcing provider `batchCompatibility`).
- `recommendations.ts` — Deterministic ranking (`monthlySavingsUsd` desc → `qualityTier` desc → `scenarioId` asc).
- `aggregation.ts` — Multi-workload aggregation (`overallSavingsPercent` from aggregate monetary totals, partial/incomplete report handling, isolated hypothetical 20% Meterline commitment simulation).

---

## 2. Accounting Formulas

- **Monthly Input Tokens:** `monthlyRequests * avgInputTokens`
- **Monthly Output Tokens:** `monthlyRequests * avgOutputTokens`
- **Token Cost (USD):** `(tokenCount / 1_000_000) * applicableRatePerMillion`
- **Storage Cost (USD):** `(cachedPrefixTokens * cacheStorageHoursPerMonth / 1_000_000) * storageRatePerMillionPerHour`
- **Mutually Exclusive Input Partitioning:**
  `ordinaryInputTokens = max(0, totalInputTokens - cacheReadTokens - cacheWriteTokens)`
- **Savings Percentage:**
  `baselineCost > 0 ? ((baselineCost - optimizedCost) / baselineCost) * 100 : 0`
- **Fractional Tokens:** `perRequestContextTokens = Math.ceil(avgInputTokens)` for conservative context-tier and capacity checks.

---

## 3. Provider-Specific Behavior & Compatibility

- **OpenAI:** 272k long-context tier across GPT-6 models; replacement cache-write pricing (`30m`/`12h`); 50% batch discount combinable with caching (`≤272k` verified).
- **Anthropic:** 512-token cache minimum; Haiku 5.5 100k context cliff; 50% Message Batches discount combinable with caching.
- **Google Gemini:** 4,096-token cache minimum; Gemini 4 pre/post Jan 12, 2027 cache-write transition (Batch exempt initially); Gemini 3.5 Flash-Lite `$1.00/M/hr` explicit storage.
- **Mistral AI:** 64-token cache blocks (`prompt_cache_key`); Large 4 caching supported (`separate_only` from batch); Small 4 & Ministral 3 (3B) cache rates `null` (unverified).
- **DeepSeek:** Automatic disk KV cache (no write surcharge); peak default vs. 50% off-peak UTC schedule; direct batch unsupported.
- **Together AI:** Batch API executes at standard serverless rates (`discountAvailable: false`); unverified cache-write/storage rates exclude models from reliable cache-savings recommendations.

---

## 4. Worked Numerical Examples

1. **Standard Baseline (`gpt-6.2-sol`):** `1,000,000` requests × `1,000` in (`$2.00/M`) + `500` out (`$10.00/M`) = `$2,000 + $5,000 = $7,000.00/mo`.
2. **Replacement Cache-Write (`gpt-6.2-sol`):** `100,000` requests × `2,000` in (`1,500` repeated prefix, `80%` hit, `20%` `30m` write at `$2.50/M`), `0` out:
   - Ordinary: `50M * $2.00/M = $100.00`
   - Cache Read: `120M * $0.10/M = $12.00`
   - Cache Write: `30M * $2.50/M = $75.00` (replacement, not `$2.00 + $2.50`)
   - Total: `$187.00/mo` (vs `$400.00` uncached).
3. **Combined Caching + Batch (`claude-sonnet-5-5`):** `100,000` requests, `2,000` in (`1,000` prefix, `100%` hit), `500` out, `100%` batch (`50%` off):
   - Ordinary: `100M * $1.00/M = $100.00`
   - Batch Cache Read: `100M * $0.05/M = $5.00`
   - Batch Output: `50M * $5.00/M = $250.00`
   - Total: `$355.00/mo` (vs `$900.00` standard baseline).
