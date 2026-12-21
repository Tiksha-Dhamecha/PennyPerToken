# PennyPerToken — Pricing Sources & Methodology

> **Verification Date:** December 15, 2026  
> **Unit:** All monetary rates are in **USD per 1,000,000 tokens** (`per_1m_tokens`) unless explicitly noted otherwise (e.g., hourly cache storage).  
> **Policy:** Unknown or unverified prices are represented as `null` in code and marked **Unverified** below—never silently coerced to `0`.
> Published provider documentation may change independently of the application's versioned pricing catalogue. Newly identified prices or billing rules require a separate catalogue update, validation, and regression testing before being applied.
---

## 1. OpenAI

- **Official Sources:**
  - Pricing: https://developers.openai.com/api/docs/pricing
  - Models: https://developers.openai.com/api/docs/models
  - Prompt Caching: https://developers.openai.com/api/docs/guides/prompt-caching
- **Effective Dates:** `2026-12-15` to open-ended (`null`)
- **Service Tier Scope:** Standard and Batch service tiers are modeled separately. Flex, fast, and promotional tiers are excluded from standard baseline calculations.

| Model | API Model ID | Commercial Tier | Standard Input | Standard Output | Cache Read | 30m Cache Write | 12h Cache Write | Storage Fee |
|---|---|---|---:|---:|---:|---:|---:|---:|
| GPT-6.3 Astra (≤272k input) | `gpt-6.3-astra` | Flagship | $8.00 | $40.00 | $0.40 | $10.00 | $20.00 | $0.00 |
| GPT-6.3 Astra (>272k input) | `gpt-6.3-astra` | Flagship | $16.00 | $60.00 | $0.80 | $20.00 | $40.00 | $0.00 |
| GPT-6.2 Sol | `gpt-6.2-sol` | Balanced | $2.00 | $10.00 | $0.10 | $2.50 | $5.00 | $0.00 |
| GPT-6.1 Terra | `gpt-6.1-terra` | Efficient | $1.00 | $5.00 | $0.05 | $1.25 | $2.50 | $0.00 |
| GPT-6 Luna | `gpt-6-luna` | Economy | $0.10 | $0.50 | $0.01 | $0.125 | $0.25 | $0.00 |

### OpenAI Batch Pricing (24h Completion Window)

| Model | Batch Input | Batch Output | Batch Cache Read | Batch 30m Write | Batch 12h Write |
|---|---:|---:|---:|---:|---:|
| GPT-6.3 Astra (≤272k input) | $4.00 | $20.00 | $0.20 | $5.00 | $10.00 |
| GPT-6.3 Astra (>272k input) | $8.00 | $30.00 | $0.40 | $10.00 | $20.00 |
| GPT-6.2 Sol | $1.00 | $5.00 | $0.05 | $1.25 | $2.50 |
| GPT-6.1 Terra | $0.50 | $2.50 | $0.025 | $0.625 | $1.25 |
| GPT-6 Luna | $0.05 | $0.25 | $0.005 | $0.0625 | $0.125 |

- **Long-Context Threshold (GPT-6 Family):** Crossing `272,000` input tokens (`272,001–1,050,000`, `inclusive_upper_bound`) scales the entire request across OpenAI GPT-6 models (`2x` input/cache-read/cache-write, `1.5x` output). For `gpt-6.3-astra`: `$16.00` input / `$60.00` output / `$0.80` cache read / `$20.00` 30m write / `$40.00` 12h write (batch `$8.00` input / `$30.00` output / `$0.40` cache read). For `gpt-6.2-sol`: `$4.00/$15.00`; `gpt-6.1-terra`: `$2.00/$7.50`; `gpt-6-luna`: `$0.20/$0.75`. `>272k` batch cache-write rates remain unverified (`null`).
- **Caching Rules:** Automatic prefix caching; minimum 1,024 tokens (excluding hidden OpenAI system tokens), aligned in 128-token blocks. Cache-write rates are **replacement rates**, not surcharges on top of standard input.
- **Off-Peak Pricing:** Unsupported.
**December 21, 2026 review note:** The official pricing page currently publishes long-context batch cache-write rates.The application's December 15 pricing snapshot retains its conservative null values for these rates. Incorporating the published values requires a separately versioned catalogue update and regression testing.
---

## 2. Anthropic

- **Official Sources:**
  - Pricing: https://platform.claude.com/docs/en/about-claude/pricing
  - Prompt Caching: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
- **Effective Dates:** `2026-12-15` to open-ended (`null`)

| Model | API Model ID | Commercial Tier | Standard Input | Standard Output | Cache Read | 5m Cache Write | 1h Cache Write | Storage Fee |
|---|---|---|---:|---:|---:|---:|---:|---:|
| Claude Fable 5.2 | `claude-fable-5-2` | Flagship | $8.00 | $40.00 | $0.20 | $10.00 | $16.00 | $0.00 |
| Claude Opus 5.5 | `claude-opus-5-5` | Advanced | $4.00 | $20.00 | $0.20 | $5.00 | $8.00 | $0.00 |
| Claude Sonnet 5.5 | `claude-sonnet-5-5` | Balanced | $2.00 | $10.00 | $0.10 | $2.50 | $4.00 | $0.00 |
| Claude Haiku 5.5 (≤100k input) | `claude-haiku-5-5` | Economy | $0.10 | $0.50 | $0.01 | $0.125 | $0.20 | $0.00 |
| Claude Haiku 5.5 (>100k input) | `claude-haiku-5-5` | Economy | $0.50 | $2.50 | $0.05 | $0.625 | $1.00 | $0.00 |

### Anthropic Batch Pricing (Message Batches API — 50% Discount)

| Model | Batch Input | Batch Output | Batch Cache Read (Derived 50%) | Batch 5m Write (Derived 50%) | Batch 1h Write (Derived 50%) |
|---|---:|---:|---:|---:|---:|
| Claude Fable 5.2 | $4.00 | $20.00 | $0.10 | $5.00 | $8.00 |
| Claude Opus 5.5 | $2.00 | $10.00 | $0.10 | $2.50 | $4.00 |
| Claude Sonnet 5.5 | $1.00 | $5.00 | $0.05 | $1.25 | $2.00 |
| Claude Haiku 5.5 (≤100k) | $0.05 | $0.25 | $0.005 | $0.0625 | $0.10 |
| Claude Haiku 5.5 (>100k) | $0.25 | $1.25 | $0.025 | $0.3125 | $0.50 |

- **Long-Context Threshold (Haiku 5.5):** Exactly `100,000` total input tokens (including cached, cache-written, and ordinary input tokens) remain in the lower tier (`inclusive_upper_bound`). `100,001–1,000,000` total input tokens move to the higher tier.
- **Caching Minimum:** Current-generation Claude 5.2/5.5 models require a **512-token** minimum cacheable prefix (tool definitions, system prompt, and preceding messages up to `cache_control`).
- **Batch + Cache Rule:** Anthropic documents that Message Batches (50% off standard prices) combine with Prompt Caching. Combined cache read/write batch rates above are arithmetically derived using this documented 50% rule.
- **Off-Peak Pricing:** Unsupported.
- **Caching Rules:** The minimum eligible prefix is 1,024 tokens, excluding hidden system tokens. PennyPerToken uses conservative 128-token alignment as an estimation assumption. Actual cache boundaries depend on the model and request configuration.Cache-write rates are replacement rates, not additional  charges on top of ordinary input pricing.
---

## 3. Google Gemini (Developer API)

- **Official Sources:**
  - Pricing: https://ai.google.dev/gemini-api/docs/pricing
  - Caching: https://aistudio.google.com/docs/caching
- **Scope Note:** Uses **Gemini Developer API** pricing exclusively; Vertex AI pricing is not mixed.

### Version A: Pre-January 12, 2027 (`2026-12-15` to `2027-01-12T00:00:00Z` exclusive)

| Model | API Model ID | Commercial Tier | Standard Input | Standard Output | Cache Read | Cache Write | Storage Fee | Batch Input | Batch Output | Batch Cache Read |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Gemini 4 Carbon | `gemini-4-carbon` | Flagship | $4.00 | $20.00 | $0.20 | $0.00 extra | $0.00 | $2.00 | $10.00 | $0.10 |
| Gemini 4 Neon | `gemini-4-neon` | Advanced | $3.00 | $15.00 | $0.15 | $0.00 extra | $0.00 | $1.50 | $7.50 | $0.075 |

### Version B: On or After January 12, 2027 (`2027-01-12T00:00:00Z` to open-ended)

| Model | Standard Input | Standard Output | Cache Read (95% off) | 5m Cache Write (1.25x) | Storage Fee | Batch Input | Batch Output | Batch Cache Read | Batch Write Fee |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Gemini 4 Carbon | $4.00 | $20.00 | $0.20 | $5.00 | $0.00 | $2.00 | $10.00 | $0.10 | Exempt initially |
| Gemini 4 Neon | $3.00 | $15.00 | $0.15 | $3.75 | $0.00 | $1.50 | $7.50 | $0.075 | Exempt initially |

### Gemini 3.5 Flash-Lite (`2026-12-15` to open-ended)

| Model | API Model ID | Commercial Tier | Standard Input | Standard Output | Cache Read | Explicit Storage | Batch Input | Batch Output | Batch Cache Read |
|---|---|---|---|---|---|---|---|---|---|
| Gemini 3.5 Flash-Lite | `gemini-3.5-flash-lite` | Economy | $0.30 | $2.50 | $0.03 | $1.00 / 1M tokens / hr | $0.15 | $1.25 | $0.015 |

- **Minimum Cacheable Prefix:** Both Gemini 4 and Gemini 3.5 Flash-Lite require a **4,096-token** minimum prefix for caching.
- **Important Distinction:** Gemini 4's January 12, 2027 1.25x cache-write rule does **not** apply to Gemini 3.5 Flash-Lite. Gemini 3.5 Flash-Lite uses explicit cache storage billed separately at `$1.00` per million cached tokens per hour.
- **Off-Peak Pricing:** Unsupported.

---

## 4. Mistral AI

- **Official Sources:**
  - Pricing: https://docs.mistral.ai/inference/pricing
  - Batch Processing: https://docs.mistral.ai/inference/batch-processing
  - Prompt Caching: https://docs.mistral.ai/inference/conversations/advanced/prompt-caching
  - Model Cards: `mistral-large-4-0`, `mistral-small-4-0-26-03`, `ministral-3-3b-25-12`
- **Effective Dates:** `2026-12-15` to open-ended (`null`)

| Model | API Model ID | Commercial Tier | Standard Input | Standard Output | Cache Read | Batch Input (50% off) | Batch Output (50% off) |
|---|---|---|---:|---:|---:|---:|---:|
| Mistral Large 4 | `mistral-large-4-0` | Flagship | $0.70 | $2.10 | $0.07 | $0.35 | $1.05 |
| Mistral Small 4 | `mistral-small-4-0-26-03` | Balanced | $0.15 | $0.60 | Unverified (`null`) | $0.075 | $0.30 |
| Ministral 3 (3B) | `ministral-3-3b-25-12` | Economy | $0.10 | $0.10 | Unverified (`null`) | $0.05 | $0.05 |

- **Caching Rules:** Shared-prefix caching via `prompt_cache_key` in 64-token cache blocks (`minimumCacheableTokens: 64`). Cache hits are best-effort and not guaranteed. No separate cache-write surcharge.
- **Unsupported / Unverified:** Cache-read rates for Mistral Small 4 and Ministral 3 (3B) are not published on the public pricing grid and remain `null`. Combined batch + cache discounting is unverified; traffic segments are optimized separately.
- **Off-Peak Pricing:** Unsupported.

---

## 5. DeepSeek

- **Official Sources:**
  - Pricing: https://api-docs.deepseek.com/quick_start/pricing/
  - KV Cache: https://api-docs.deepseek.com/guides/kv_cache/
- **Effective Dates:** `2026-12-15` to open-ended (`null`)

| Model | API Model ID | Commercial Tier | Peak Input | Peak Output | Peak Cache Read | Off-Peak Input | Off-Peak Output | Off-Peak Cache Read |
|---|---|---|---:|---:|---:|---:|---:|---:|
| DeepSeek V4 Pro | `deepseek-v4-pro` | Flagship | $1.32 | $3.96 | $0.044 | $0.66 | $1.98 | $0.022 |
| DeepSeek V4.1 Flash | `deepseek-flash` | Efficient | $0.30 | $1.20 | $0.006 | $0.15 | $0.60 | $0.003 |

- **Conservative Default:** Peak pricing is used as the default baseline when traffic timing is unknown.
- **Off-Peak Schedule (UTC):** Peak hours are Monday–Friday `01:00–04:00 UTC` and `06:00–10:00 UTC` (excluding Chinese public holidays). All other weekday hours, full weekends, and Chinese public holidays are billed at off-peak rates (50% of peak).
- **Caching Rules:** Automatic disk-based KV cache; cache-miss billed at standard input rate, cache-hit at the cache-read rate above. No separate cache-write surcharge or hourly storage fee.
- **Batch Pricing:** Unsupported on the direct DeepSeek API. Off-peak pricing is **not** batch pricing.
- **Model-Count Exception:** The direct DeepSeek API lists two active distinct models (`deepseek-v4-pro` and `deepseek-flash`). Older models (`DeepSeek-R1`, `DeepSeek-V3.1`) are undergoing deprecation or belong to previous generations on third-party hosts, so PennyPerToken includes the 2 verified direct models rather than duplicating aliases or inference modes.

---

## 6. Together AI

- **Official Sources:**
  - Serverless Models: https://docs.together.ai/docs/serverless/models
  - Recommended Models: https://docs.together.ai/docs/inference/recommended-models
  - Batch Overview: https://docs.together.ai/docs/inference/batch/overview
  - Pricing: https://www.together.ai/pricing
- **Effective Dates:** `2026-12-15` to open-ended (`null`)

| Model | Developer | API Model ID | Commercial Tier | Standard Input | Standard Output | Cache Read | Cache Write / Storage | Batch Execution (No Discount) |
|---|---|---|---|---:|---:|---:|---|---|
| GLM-5.3 | Z.ai | `zai-org/GLM-5.3` | Flagship | $1.26 | $3.96 | $0.234 | Unverified (`null`) | $1.26 in / $3.96 out (`discountAvailable: false`) |
| Muse Glimmer 30B | Meta | `meta-models/Muse-Glimmer-30B` | Balanced | $0.35 | $1.50 | $0.04 | Unverified (`null`) | $0.35 in / $1.50 out (`discountAvailable: false`) |
| Qwen3.5 9B | Alibaba / Qwen | `Qwen/Qwen3.5-9B` | Economy | $0.17 | $0.25 | Unverified (`null`) | Unverified (`null`) | $0.17 in / $0.25 out (`discountAvailable: false`) |

- **Batch Availability vs. Batch Discount:** Together AI provides a Batch API, and models not on the published batch-discount list execute at **standard serverless rates** (`discountAvailable: false`). A universal 50% batch discount is **not** applied.
- **Off-Peak Pricing:** Unsupported.

---

## 7. Pricing Methodology & Limitations

1. **Versioned Resolution:** Every pricing lookup requires an explicit `reportDate` and resolves against `[effectiveFrom, effectiveUntil)` intervals. Future or expired versions are never silently activated.
2. **Error Handling:** Missing, invalid, or overlapping pricing versions return a typed `PricingResolutionError` (`UNKNOWN_MODEL`, `NO_APPLICABLE_PRICING`, `OVERLAPPING_PRICING_VERSIONS`, `INVALID_REPORT_DATE`, `INVALID_TOKEN_COUNT`).
3. **Unknown vs. Zero:** Only verified zero-cost items (e.g., OpenAI/Anthropic/Gemini 4/DeepSeek cache storage) are stored as `0`. Unverified rates remain `null`.
4. **Future Accounting Rules:** All 15 FinOps accounting rules for Phase 3 (mutually exclusive token partitioning, replacement cache-write pricing, separate Meterline 20% committed-use discount, etc.) are documented in `src/lib/cost-engine/index.ts`.

5. **Estimated vs. Actual Billing:** Calculations are estimates based on user-provided workload volumes, average token counts, documented pricing, and modeled optimization assumptions.Actual invoices may differ because of tokenization, reasoning tokens, cache availability, model-specific cache boundaries,regional prices, tool usage, retries, and contractual discounts.

6. **Pricing Updates:** The catalogue is maintained manually. Provider pricing changes require verification and a new catalogue version before being used in calculations.