# PennyPerToken — Task-Specific Model Quality Tiers

> **Verification Date:** December 15, 2026  
> **Disclaimer:** Quality tiers and suitability classifications are estimates based on official model cards, provider documentation, and conservative engineering judgment. They are **not** guarantees of equal output quality and must be validated against the customer's actual workload and evaluation suite.

---

## 1. Classification Methodology

PennyPerToken separates **commercial tier** (how a provider markets and prices a model) from **task-specific quality tier** (how well a model performs on a specific workload type):

- **Commercial Tiers:** `flagship`, `advanced`, `balanced`, `efficient`, `economy`.
- **Internal Task Quality Tiers:**
  - **Tier 3 — Frontier:** Highest reasoning, coding, and synthesis ceiling; required when `qualityRequirement = "must_stay_frontier"`.
  - **Tier 2 — Balanced:** Strong production quality for well-scoped tasks; eligible for `good_enough` and `cheapest_that_works`.
  - **Tier 1 — Economy:** High-throughput, low-cost tier for simple or bounded tasks; eligible for `cheapest_that_works` only when `suitable = true` and evidence is verified.

### Evidence Categories
1. `verified_benchmark` — Published quantitative benchmark score from an official model card or recognized leaderboard.
2. `provider_stated` — Explicitly documented capability and recommended use case in official provider model cards.
3. `conservative_judgment` — Engineering assessment where a model is excluded or capped conservatively to protect output quality.
4. `unverified` — Insufficient evidence for automatic recommendation; strictly **excluded** from `getEligibleModels()`.

---

## 2. Recommendation Eligibility Rules

A model is eligible for automatic recommendation on `(taskType, qualityRequirement)` if and only if:
1. `availabilityStatus !== "deprecated"`
2. `taskQualityProfiles[taskType].suitable === true`
3. `taskQualityProfiles[taskType].evidenceStatus !== "unverified"`
4. `taskQualityProfiles[taskType].qualityTier >= minimumTier(qualityRequirement)`:
   - `must_stay_frontier` → `qualityTier >= 3`
   - `good_enough` → `qualityTier >= 2`
   - `cheapest_that_works` → `qualityTier >= 1`
5. When full `EligibilityCriteria` is evaluated (`evaluateEligibility()` / `getEligibleModelsForCriteria()`):
   - `requiredInputTokens <= model.contextWindow`
   - `requiredOutputTokens <= model.maxOutputTokens` (models with `null` / unverified `maxOutputTokens` are excluded when a specific `requiredOutputTokens` limit is requested)
   - `requireToolCalling` / `requireStructuredOutputs` capabilities are `"supported"`
   - Applicable pricing resolves cleanly for the requested `reportDate` and `serviceTier`
   - When `requireReliableCacheSavings` is enabled, `isReliableForCacheSavings()` requires `supportStatus === "supported"`, non-null `cacheReadPerMillion`, known `writePricingMode`, and known `mechanism` (distinguishing basic caching support from reliable savings estimation).

---

## 3. Complete Model-by-Task Quality Matrix

Legend: `T3` = Tier 3 (Frontier), `T2` = Tier 2 (Balanced), `T1` = Tier 1 (Economy), `✗` = Unsuitable / Excluded, `?` = Unverified / Excluded.

| Model | Provider | Commercial Tier | Chat | Classification & Extraction | Summarization | Code Generation | RAG QA | Agentic Multi-Step |
|---|---|---|---|---|---|---|---|---|
| GPT-6.3 Astra | OpenAI | Flagship | T3 | T3 | T3 | T3 | T3 | T3 |
| GPT-6.2 Sol | OpenAI | Balanced | T2 | T2 | T2 | T2 | T2 | T2 |
| GPT-6.1 Terra | OpenAI | Efficient | T2 | T2 | T2 | T1 | T2 | T2 |
| GPT-6 Luna | OpenAI | Economy | T1 | T2 | T1 | ✗ | T1 | ✗ |
| Claude Fable 5.2 | Anthropic | Flagship | T3 | T3 | T3 | T3 | T3 | T3 |
| Claude Opus 5.5 | Anthropic | Advanced | T3 | T3 | T3 | T3 | T3 | T3 |
| Claude Sonnet 5.5 | Anthropic | Balanced | T2 | T2 | T2 | T2 | T2 | T2 |
| Claude Haiku 5.5 | Anthropic | Economy | T1 | T2 | T1 | ✗ | T1 | ✗ |
| Gemini 4 Carbon | Google | Flagship | T3 | T3 | T3 | T3 | T3 | T3 |
| Gemini 4 Neon | Google | Advanced | T3 | T3 | T3 | T3 | T3 | T3 |
| Gemini 3.5 Flash-Lite | Google | Economy | T1 | T2 | T1 | ✗ | T1 | ✗ |
| Mistral Large 4 | Mistral | Flagship | T3 | T3 | T3 | T3 | T3 | T3 |
| Mistral Small 4 | Mistral | Balanced | T2 | T2 | T2 | T2 | T2 | T2 |
| Ministral 3 (3B) | Mistral | Economy | T1 | T1 | T1 | ✗ | ? | ✗ |
| DeepSeek V4 Pro | DeepSeek | Flagship | T3 | T3 | T3 | T3 | T3 | T3 |
| DeepSeek V4.1 Flash | DeepSeek | Efficient | T2 | T2 | T2 | T2 | T2 | T2 |
| GLM-5.3 | Together (Z.ai) | Flagship | T3 | T3 | T3 | T3 | T3 | T3 |
| Muse Glimmer 30B | Together (Meta) | Balanced | T2 | T2 | T2 | T2 | T2 | T2 |
| Qwen3.5 9B | Together (Qwen) | Economy | T1 | T1 | T1 | ✗ | ? | ✗ |

---

## 4. Notable Conservative Judgments & Trade-offs

- **Commercial Tier Independence:** Economy models such as `gpt-6-luna`, `claude-haiku-5-5`, and `gemini-3.5-flash-lite` are promoted to **Tier 2** for `classification_extraction` because providers explicitly optimize and recommend them for high-throughput structured extraction and routing, while being marked **unsuitable (`✗`)** for `code_generation` and `agentic_multi_step` to prevent quality regressions.
- **Unverified Placements:** `ministral-3-3b` and `qwen3.5-9b` are marked `unverified` (`?`) for `rag_qa` and excluded from automatic RAG recommendations due to limited evidence of multi-document faithfulness at 3B/9B scale.
- **Haiku 5.5 Long-Context Trade-off:** Above 100,000 total input tokens, Haiku 5.5's 5x price increase narrows its cost advantage on long-document summarization and RAG.
- **DeepSeek Model-Count Exception:** Direct DeepSeek API documentation lists two active distinct models (`deepseek-v4-pro` and `deepseek-flash`). PennyPerToken documents this 2-model count honestly rather than duplicating retired aliases or inference modes.
