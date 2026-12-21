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

Provider descriptions and model cards establish documented capabilities and intended use cases. The numerical task-quality tiers are PennyPerToken's internal engineering assessments, not standardized provider ratings or independently measured cross-provider equivalence scores.

No claim is made that two models in the same tier will produce identical results. Production model migration should be preceded by workload-specific evaluation.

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

### Supplementary Model Capability References

The following model documentation supplements the pricing and
capability references recorded in the catalogue:

- OpenAI: https://developers.openai.com/api/docs/models
- Anthropic: https://platform.claude.com/docs/en/models/overview
- Google Gemini: https://aistudio.google.com/docs/models
- DeepSeek: https://api-docs.deepseek.com/quick_start/pricing/
- Together AI: https://docs.together.ai/docs/inference/recommended-models

These references describe model capabilities, specifications,and intended use cases. They do not independently validate PennyPerToken's numerical quality tiers.

Where task-specific quantitative evidence is unavailable,the assigned tier remains an engineering judgment requiring validation against representative customer workloads.

## 4. Model Quality Evidence & Rationale

This inventory documents all **19 models × 6 task types = 114 task-specific profiles** directly from the six provider modules under `src/lib/models/providers/`.

**Summary by evidence status (114 profiles total):**
- `verified_benchmark`: **0** (no quantitative benchmark scores are stored in source)
- `provider_stated`: **86** (based on official provider documentation describing model positioning/capabilities — **not** independent cross-provider evaluations)
- `conservative_judgment`: **26** (PennyPerToken engineering judgment capping or excluding models conservatively)
- `unverified`: **2** (`ministral-3-3b` and `qwen3.5-9b` on `rag_qa`; excluded from automatic recommendations)

**Important distinction:** Provider documentation describes what a vendor intends a model for. Assigning two models the same internal tier (`T1`/`T2`/`T3`) is PennyPerToken's **coarse eligibility judgment**, never proof that one provider's model matches another provider's output quality. Note also that several Anthropic, Google, and DeepSeek entries link `evidenceUrls` to the provider's pricing/overview page rather than a dedicated model-card or benchmark report.

### 4.1 OpenAI (`src/lib/models/providers/openai.ts` — 4 models, 24 profiles)

Source URL: `https://developers.openai.com/api/docs/models`

| Model | Task Type | Tier & Suitable | Evidence Status | Confidence | Evidence URL(s) | Source Rationale | Trade-offs |
|---|---|---|---|---|---|---|---|
| GPT-6.3 Astra | `chat` | T3 · Yes | `provider_stated` | `high` | https://developers.openai.com/api/docs/models | Flagship general intelligence; highest quality but expensive for routine chat. | Highest per-token cost in OpenAI lineup |
| GPT-6.3 Astra | `classification_extraction` | T3 · Yes | `provider_stated` | `high` | https://developers.openai.com/api/docs/models | Maximum schema adherence on complex/ambiguous extraction. *(Qualify: provider-stated positioning, not measured score.)* | Overkill for high-volume simple classification |
| GPT-6.3 Astra | `summarization` | T3 · Yes | `provider_stated` | `high` | https://developers.openai.com/api/docs/models | Strong long-context synthesis across 1.05M tokens. | High cost for long-document input volumes |
| GPT-6.3 Astra | `code_generation` | T3 · Yes | `provider_stated` | `high` | https://developers.openai.com/api/docs/models | Flagship model for complex software engineering and architecture. | Higher latency and cost than GPT-6.2 Sol |
| GPT-6.3 Astra | `rag_qa` | T3 · Yes | `provider_stated` | `high` | https://developers.openai.com/api/docs/models | High precision in multi-document grounded synthesis. | Expensive without prompt caching |
| GPT-6.3 Astra | `agentic_multi_step` | T3 · Yes | `provider_stated` | `high` | https://developers.openai.com/api/docs/models | Designed for demanding multi-step planning, tool use, and computer use. | Token consumption scales rapidly in multi-turn loops |
| GPT-6.2 Sol | `chat` | T2 · Yes | `provider_stated` | `high` | https://developers.openai.com/api/docs/models | Strong conversational quality at 25% of Astra cost. | Less nuance on extreme edge cases than Astra |
| GPT-6.2 Sol | `classification_extraction` | T2 · Yes | `provider_stated` | `high` | https://developers.openai.com/api/docs/models | Reliable structured output generation for medium-complexity schemas. | More expensive than Luna for simple tagging |
| GPT-6.2 Sol | `summarization` | T2 · Yes | `provider_stated` | `high` | https://developers.openai.com/api/docs/models | Good balance of coherence and cost for multi-page summaries. | None recorded |
| GPT-6.2 Sol | `code_generation` | T2 · Yes | `provider_stated` | `high` | https://developers.openai.com/api/docs/models | Tailored for everyday coding and refactoring workflows. | May require more iterations on novel systems architecture |
| GPT-6.2 Sol | `rag_qa` | T2 · Yes | `provider_stated` | `high` | https://developers.openai.com/api/docs/models | Strong retrieval synthesis with 1.05M context window. | None recorded |
| GPT-6.2 Sol | `agentic_multi_step` | T2 · Yes | `provider_stated` | `medium` | https://developers.openai.com/api/docs/models | Capable of standard multi-step tool orchestration. | Lower ceiling than Astra on long-horizon planning |
| GPT-6.1 Terra | `chat` | T2 · Yes | `conservative_judgment` | `medium` | https://developers.openai.com/api/docs/models | Capable conversational assistant at efficient pricing. | Optimized primarily for visual/computer-use rather than open-ended prose |
| GPT-6.1 Terra | `classification_extraction` | T2 · Yes | `provider_stated` | `high` | https://developers.openai.com/api/docs/models | Strong visual and text extraction including diagrams and technical drawings. | None recorded |
| GPT-6.1 Terra | `summarization` | T2 · Yes | `conservative_judgment` | `medium` | https://developers.openai.com/api/docs/models | Solid summarization quality for structured and visual documents. | None recorded |
| GPT-6.1 Terra | `code_generation` | T1 · Yes | `conservative_judgment` | `medium` | https://developers.openai.com/api/docs/models | Suitable for targeted scripts and UI code fixes. | Not intended as primary complex code generator |
| GPT-6.1 Terra | `rag_qa` | T2 · Yes | `conservative_judgment` | `medium` | https://developers.openai.com/api/docs/models | Effective for multimodal RAG involving PDFs and diagrams. | None recorded |
| GPT-6.1 Terra | `agentic_multi_step` | T2 · Yes | `provider_stated` | `high` | https://developers.openai.com/api/docs/models | Specifically tuned for computer-use and UI automation workflows. | Narrower general reasoning depth than Sol or Astra |
| GPT-6 Luna | `chat` | T1 · Yes | `provider_stated` | `high` | https://developers.openai.com/api/docs/models | Fast, economical chat for simple support and routing. | Shallower reasoning on complex queries |
| GPT-6 Luna | `classification_extraction` | T2 · Yes | `provider_stated` | `high` | https://developers.openai.com/api/docs/models | High-throughput structured extraction and classification at economy cost. | May need few-shot examples for nuanced schemas |
| GPT-6 Luna | `summarization` | T1 · Yes | `provider_stated` | `high` | https://developers.openai.com/api/docs/models | Effective for short-to-medium routine summaries. | Less synthesis depth on dense technical reports |
| GPT-6 Luna | `code_generation` | T1 · No | `conservative_judgment` | `high` | https://developers.openai.com/api/docs/models | Not recommended for autonomous production code generation. | Higher error rate on multi-file coding tasks |
| GPT-6 Luna | `rag_qa` | T1 · Yes | `conservative_judgment` | `medium` | https://developers.openai.com/api/docs/models | Suitable for straightforward fact lookup over clean retrieved chunks. | Higher hallucination risk on conflicting sources |
| GPT-6 Luna | `agentic_multi_step` | T1 · No | `conservative_judgment` | `high` | https://developers.openai.com/api/docs/models | Excluded from complex multi-step agentic orchestration. | Higher risk of tool-call loops and planning drift |

### 4.2 Anthropic (`src/lib/models/providers/anthropic.ts` — 4 models, 24 profiles)

*Note on evidence URL:* All 24 profiles reference Anthropic's pricing/overview page (`https://platform.claude.com/docs/en/about-claude/pricing`) rather than dedicated model-card benchmark pages.

| Model | Task Type | Tier & Suitable | Evidence Status | Confidence | Evidence URL(s) | Source Rationale | Trade-offs |
|---|---|---|---|---|---|---|---|
| Claude Fable 5.2 | `chat` | T3 · Yes | `provider_stated` | `high` | https://platform.claude.com/docs/en/about-claude/pricing | Maximum depth and nuance for complex conversational advisory. | Highest Anthropic per-token cost |
| Claude Fable 5.2 | `classification_extraction` | T3 · Yes | `provider_stated` | `high` | https://platform.claude.com/docs/en/about-claude/pricing | Exceptional accuracy on complex legal/financial extraction. *(Qualify: no benchmark score stored.)* | Cost-prohibitive for simple classification |
| Claude Fable 5.2 | `summarization` | T3 · Yes | `provider_stated` | `high` | https://platform.claude.com/docs/en/about-claude/pricing | Deep synthesis over 1M-token technical or research corpora. | High cost without prompt caching |
| Claude Fable 5.2 | `code_generation` | T3 · Yes | `provider_stated` | `high` | https://platform.claude.com/docs/en/about-claude/pricing | Frontier software architecture and complex debugging. | Slower and costlier than Opus 5.5 for routine coding |
| Claude Fable 5.2 | `rag_qa` | T3 · Yes | `provider_stated` | `high` | https://platform.claude.com/docs/en/about-claude/pricing | Top-tier citation accuracy and reasoning across conflicting sources. *(Qualify: no benchmark score stored.)* | None recorded |
| Claude Fable 5.2 | `agentic_multi_step` | T3 · Yes | `provider_stated` | `high` | https://platform.claude.com/docs/en/about-claude/pricing | Purpose-built for long-horizon agentic workflows. | High cumulative token spend in multi-step loops |
| Claude Opus 5.5 | `chat` | T3 · Yes | `provider_stated` | `high` | https://platform.claude.com/docs/en/about-claude/pricing | Frontier conversational quality at half the cost of Fable 5.2. | None recorded |
| Claude Opus 5.5 | `classification_extraction` | T3 · Yes | `provider_stated` | `high` | https://platform.claude.com/docs/en/about-claude/pricing | High precision on nuanced multi-label extraction. | Higher cost than Sonnet/Haiku for simple schemas |
| Claude Opus 5.5 | `summarization` | T3 · Yes | `provider_stated` | `high` | https://platform.claude.com/docs/en/about-claude/pricing | Strong long-document synthesis up to 1M tokens. | None recorded |
| Claude Opus 5.5 | `code_generation` | T3 · Yes | `provider_stated` | `high` | https://platform.claude.com/docs/en/about-claude/pricing | Recommended primary model for long-running agentic coding. | None recorded |
| Claude Opus 5.5 | `rag_qa` | T3 · Yes | `provider_stated` | `high` | https://platform.claude.com/docs/en/about-claude/pricing | High faithfulness on multi-document enterprise RAG. | None recorded |
| Claude Opus 5.5 | `agentic_multi_step` | T3 · Yes | `provider_stated` | `high` | https://platform.claude.com/docs/en/about-claude/pricing | Built for multi-step coding and tool orchestration. | None recorded |
| Claude Sonnet 5.5 | `chat` | T2 · Yes | `provider_stated` | `high` | https://platform.claude.com/docs/en/about-claude/pricing | Fast, articulate conversational quality at balanced pricing. | None recorded |
| Claude Sonnet 5.5 | `classification_extraction` | T2 · Yes | `provider_stated` | `high` | https://platform.claude.com/docs/en/about-claude/pricing | Strong structured extraction for production data pipelines. | None recorded |
| Claude Sonnet 5.5 | `summarization` | T2 · Yes | `provider_stated` | `high` | https://platform.claude.com/docs/en/about-claude/pricing | Consistent long-context summarization across 1M tokens. | None recorded |
| Claude Sonnet 5.5 | `code_generation` | T2 · Yes | `provider_stated` | `high` | https://platform.claude.com/docs/en/about-claude/pricing | High-value model for well-scoped coding and PR generation. | Less autonomous than Opus 5.5 on ambiguous repo-wide refactors |
| Claude Sonnet 5.5 | `rag_qa` | T2 · Yes | `provider_stated` | `high` | https://platform.claude.com/docs/en/about-claude/pricing | Strong grounded QA performance with low latency. | None recorded |
| Claude Sonnet 5.5 | `agentic_multi_step` | T2 · Yes | `provider_stated` | `medium` | https://platform.claude.com/docs/en/about-claude/pricing | Effective for targeted, well-scoped agent workflows. | Lower ceiling than Opus 5.5 on open-ended planning |
| Claude Haiku 5.5 | `chat` | T1 · Yes | `provider_stated` | `high` | https://platform.claude.com/docs/en/about-claude/pricing | Ultra-fast, economical chat for high-volume support. | Less nuanced on complex open-ended reasoning |
| Claude Haiku 5.5 | `classification_extraction` | T2 · Yes | `provider_stated` | `high` | https://platform.claude.com/docs/en/about-claude/pricing | Built specifically for high-volume classification, routing, and quick extractions. | None recorded |
| Claude Haiku 5.5 | `summarization` | T1 · Yes | `provider_stated` | `high` | https://platform.claude.com/docs/en/about-claude/pricing | Fast summarization for short-to-medium documents. | Costs 5x more per token if total input exceeds 100k tokens |
| Claude Haiku 5.5 | `code_generation` | T1 · No | `conservative_judgment` | `high` | https://platform.claude.com/docs/en/about-claude/pricing | Not recommended for complex code generation; use Sonnet 5.5 or Opus 5.5. | Higher bug rate on multi-file edits |
| Claude Haiku 5.5 | `rag_qa` | T1 · Yes | `conservative_judgment` | `medium` | https://platform.claude.com/docs/en/about-claude/pricing | Suitable for simple grounded QA with concise context. | Long-context tier (>100k input) narrows cost advantage |
| Claude Haiku 5.5 | `agentic_multi_step` | T1 · No | `conservative_judgment` | `high` | https://platform.claude.com/docs/en/about-claude/pricing | Best used as a fast subagent rather than primary multi-step orchestrator. | Lower planning reliability on long horizons |

### 4.3 Google Gemini (`src/lib/models/providers/google.ts` — 3 models, 18 profiles)

*Note on evidence URL:* All 18 profiles reference the Gemini Developer API pricing page (`https://ai.google.dev/gemini-api/docs/pricing`) rather than dedicated model-card benchmark pages.

| Model | Task Type | Tier & Suitable | Evidence Status | Confidence | Evidence URL(s) | Source Rationale | Trade-offs |
|---|---|---|---|---|---|---|---|
| Gemini 4 Carbon | `chat` | T3 · Yes | `provider_stated` | `high` | https://ai.google.dev/gemini-api/docs/pricing | Flagship reasoning depth across multimodal inputs. | Deliberate speed profile increases latency for simple chat |
| Gemini 4 Carbon | `classification_extraction` | T3 · Yes | `provider_stated` | `high` | https://ai.google.dev/gemini-api/docs/pricing | High precision across text, PDF, audio, and video extraction. | Higher latency and cost than Flash-Lite |
| Gemini 4 Carbon | `summarization` | T3 · Yes | `provider_stated` | `high` | https://ai.google.dev/gemini-api/docs/pricing | Strong 1M unified context synthesis across multimodal sources. | None recorded |
| Gemini 4 Carbon | `code_generation` | T3 · Yes | `provider_stated` | `high` | https://ai.google.dev/gemini-api/docs/pricing | Optimized for heavy agentic coding and security/scientific reasoning. | Deliberate latency profile |
| Gemini 4 Carbon | `rag_qa` | T3 · Yes | `provider_stated` | `high` | https://ai.google.dev/gemini-api/docs/pricing | High accuracy on large multimodal document collections. | None recorded |
| Gemini 4 Carbon | `agentic_multi_step` | T3 · Yes | `provider_stated` | `high` | https://ai.google.dev/gemini-api/docs/pricing | Built for deep multi-step tool use and scientific/coding agents. | None recorded |
| Gemini 4 Neon | `chat` | T3 · Yes | `provider_stated` | `high` | https://ai.google.dev/gemini-api/docs/pricing | Frontier quality with faster response times than Carbon. *(Qualify: no comparative latency/quality score stored.)* | None recorded |
| Gemini 4 Neon | `classification_extraction` | T3 · Yes | `provider_stated` | `high` | https://ai.google.dev/gemini-api/docs/pricing | High-accuracy multimodal structured extraction. | None recorded |
| Gemini 4 Neon | `summarization` | T3 · Yes | `provider_stated` | `high` | https://ai.google.dev/gemini-api/docs/pricing | Fast, thorough synthesis over 1M-token contexts. | None recorded |
| Gemini 4 Neon | `code_generation` | T3 · Yes | `provider_stated` | `high` | https://ai.google.dev/gemini-api/docs/pricing | Designed for fast, end-to-end software engineering workflows. | None recorded |
| Gemini 4 Neon | `rag_qa` | T3 · Yes | `provider_stated` | `high` | https://ai.google.dev/gemini-api/docs/pricing | Strong retrieval-augmented generation across long documents. | None recorded |
| Gemini 4 Neon | `agentic_multi_step` | T3 · Yes | `provider_stated` | `high` | https://ai.google.dev/gemini-api/docs/pricing | Supports end-to-end agentic engineering and knowledge workflows. | None recorded |
| Gemini 3.5 Flash-Lite | `chat` | T1 · Yes | `provider_stated` | `high` | https://ai.google.dev/gemini-api/docs/pricing | Fastest Gemini tier for high-volume routine chat and routing. | Lower reasoning depth than Gemini 4 models |
| Gemini 3.5 Flash-Lite | `classification_extraction` | T2 · Yes | `provider_stated` | `high` | https://ai.google.dev/gemini-api/docs/pricing | Optimized for high-throughput extraction, classification, and routing. | None recorded |
| Gemini 3.5 Flash-Lite | `summarization` | T1 · Yes | `provider_stated` | `high` | https://ai.google.dev/gemini-api/docs/pricing | Economical summarization across large 1M input windows. | Less nuanced synthesis on complex technical reports |
| Gemini 3.5 Flash-Lite | `code_generation` | T1 · No | `conservative_judgment` | `high` | https://ai.google.dev/gemini-api/docs/pricing | Not recommended as a primary code-generation model for complex repos. | Higher error rate on multi-file software engineering |
| Gemini 3.5 Flash-Lite | `rag_qa` | T1 · Yes | `conservative_judgment` | `medium` | https://ai.google.dev/gemini-api/docs/pricing | Good cost efficiency for straightforward RAG lookups. | Explicit cache storage ($1.00/M/hr) must be factored in for long-lived caches |
| Gemini 3.5 Flash-Lite | `agentic_multi_step` | T1 · No | `conservative_judgment` | `high` | https://ai.google.dev/gemini-api/docs/pricing | Intended for lightweight subagents rather than primary multi-step orchestration. | Lower multi-step planning reliability |

### 4.4 Mistral AI (`src/lib/models/providers/mistral.ts` — 3 models, 18 profiles)

| Model | Task Type | Tier & Suitable | Evidence Status | Confidence | Evidence URL(s) | Source Rationale | Trade-offs |
|---|---|---|---|---|---|---|---|
| Mistral Large 4 | `chat` | T3 · Yes | `provider_stated` | `high` | https://docs.mistral.ai/models/mistral-large-4-0 | Flagship multilingual chat across 160+ languages. | None recorded |
| Mistral Large 4 | `classification_extraction` | T3 · Yes | `provider_stated` | `high` | https://docs.mistral.ai/models/mistral-large-4-0 | High precision structured extraction at competitive $0.70/M input. | None recorded |
| Mistral Large 4 | `summarization` | T3 · Yes | `provider_stated` | `high` | https://docs.mistral.ai/models/mistral-large-4-0 | Strong 1M-token synthesis for enterprise documents. | None recorded |
| Mistral Large 4 | `code_generation` | T3 · Yes | `provider_stated` | `high` | https://docs.mistral.ai/models/mistral-large-4-0 | State-of-the-art open-weights agentic coding. *(Qualify: provider marketing claim; no benchmark score stored.)* | None recorded |
| Mistral Large 4 | `rag_qa` | T3 · Yes | `provider_stated` | `high` | https://docs.mistral.ai/models/mistral-large-4-0 | Strong grounded QA with shared-prefix caching via `prompt_cache_key`. | Cache hits are best-effort, not guaranteed |
| Mistral Large 4 | `agentic_multi_step` | T3 · Yes | `provider_stated` | `high` | https://docs.mistral.ai/models/mistral-large-4-0 | Unifies instruction, reasoning, and agentic tool workflows. | None recorded |
| Mistral Small 4 | `chat` | T2 · Yes | `provider_stated` | `high` | https://docs.mistral.ai/models/mistral-small-4-0-26-03 | Balanced low-latency conversational model with configurable reasoning. | None recorded |
| Mistral Small 4 | `classification_extraction` | T2 · Yes | `provider_stated` | `high` | https://docs.mistral.ai/models/mistral-small-4-0-26-03 | Strong cost-performance for structured extraction. | None recorded |
| Mistral Small 4 | `summarization` | T2 · Yes | `provider_stated` | `high` | https://docs.mistral.ai/models/mistral-small-4-0-26-03 | Capable summarization across 256k context. | None recorded |
| Mistral Small 4 | `code_generation` | T2 · Yes | `provider_stated` | `high` | https://docs.mistral.ai/models/mistral-small-4-0-26-03 | Integrates Devstral coding capabilities for everyday development. | Smaller context and lower ceiling than Large 4 |
| Mistral Small 4 | `rag_qa` | T2 · Yes | `conservative_judgment` | `medium` | https://docs.mistral.ai/models/mistral-small-4-0-26-03 | Good grounded QA accuracy at low per-token cost. | Cache-read pricing unverified on public grid |
| Mistral Small 4 | `agentic_multi_step` | T2 · Yes | `conservative_judgment` | `medium` | https://docs.mistral.ai/models/mistral-small-4-0-26-03 | Suitable for bounded multi-step tool workflows. | Less reliable than Large 4 on long-horizon planning |
| Ministral 3 (3B) | `chat` | T1 · Yes | `provider_stated` | `high` | https://docs.mistral.ai/models/ministral-3-3b-25-12 | Ultra-low-cost chat for simple, latency-sensitive interactions. | Limited world knowledge and reasoning depth (3B parameters) |
| Ministral 3 (3B) | `classification_extraction` | T1 · Yes | `provider_stated` | `high` | https://docs.mistral.ai/models/ministral-3-3b-25-12 | Economical for basic classification and simple field extraction. | Lower accuracy on complex nested schemas |
| Ministral 3 (3B) | `summarization` | T1 · Yes | `conservative_judgment` | `medium` | https://docs.mistral.ai/models/ministral-3-3b-25-12 | Suitable for short, straightforward summaries. | Not recommended for dense analytical synthesis |
| Ministral 3 (3B) | `code_generation` | T1 · No | `conservative_judgment` | `high` | https://docs.mistral.ai/models/ministral-3-3b-25-12 | Excluded from production code generation. | High error rate on non-trivial code |
| Ministral 3 (3B) | `rag_qa` | T1 · No | `unverified` | `low` | https://docs.mistral.ai/models/ministral-3-3b-25-12 | RAG faithfulness on complex retrieved context is unverified for 3B edge tier. | Excluded from automatic RAG recommendations |
| Ministral 3 (3B) | `agentic_multi_step` | T1 · No | `conservative_judgment` | `high` | https://docs.mistral.ai/models/ministral-3-3b-25-12 | Not suitable for autonomous multi-step agentic workflows. | Insufficient planning capacity |

### 4.5 DeepSeek (`src/lib/models/providers/deepseek.ts` — 2 models, 12 profiles)

*Note on evidence URL:* All 12 profiles reference DeepSeek's API pricing page (`https://api-docs.deepseek.com/quick_start/pricing/`).

| Model | Task Type | Tier & Suitable | Evidence Status | Confidence | Evidence URL(s) | Source Rationale | Trade-offs |
|---|---|---|---|---|---|---|---|
| DeepSeek V4 Pro | `chat` | T3 · Yes | `provider_stated` | `high` | https://api-docs.deepseek.com/quick_start/pricing/ | Elite-tier reasoning and rich world knowledge. *(Qualify: subjective wording; no benchmark score stored.)* | Text-only input |
| DeepSeek V4 Pro | `classification_extraction` | T3 · Yes | `provider_stated` | `high` | https://api-docs.deepseek.com/quick_start/pricing/ | High accuracy on complex text extraction. | Overkill for simple classification |
| DeepSeek V4 Pro | `summarization` | T3 · Yes | `provider_stated` | `high` | https://api-docs.deepseek.com/quick_start/pricing/ | Strong 1M-context text summarization. | None recorded |
| DeepSeek V4 Pro | `code_generation` | T3 · Yes | `provider_stated` | `high` | https://api-docs.deepseek.com/quick_start/pricing/ | Designed for heavy-duty agentic coding and complex reasoning. | None recorded |
| DeepSeek V4 Pro | `rag_qa` | T3 · Yes | `provider_stated` | `high` | https://api-docs.deepseek.com/quick_start/pricing/ | Strong grounded QA with automatic disk KV cache hits ($0.044/M peak). | None recorded |
| DeepSeek V4 Pro | `agentic_multi_step` | T3 · Yes | `provider_stated` | `high` | https://api-docs.deepseek.com/quick_start/pricing/ | Supports flexible thinking effort and multi-step coding agents. | None recorded |
| DeepSeek V4.1 Flash | `chat` | T2 · Yes | `provider_stated` | `high` | https://api-docs.deepseek.com/quick_start/pricing/ | Fast, capable conversational model at $0.30/M peak input. | None recorded |
| DeepSeek V4.1 Flash | `classification_extraction` | T2 · Yes | `provider_stated` | `high` | https://api-docs.deepseek.com/quick_start/pricing/ | Strong multimodal and text extraction at low cost. | None recorded |
| DeepSeek V4.1 Flash | `summarization` | T2 · Yes | `provider_stated` | `high` | https://api-docs.deepseek.com/quick_start/pricing/ | High-throughput 1M-context summarization. | None recorded |
| DeepSeek V4.1 Flash | `code_generation` | T2 · Yes | `provider_stated` | `medium` | https://api-docs.deepseek.com/quick_start/pricing/ | Supports parallel tool calls and coding workflows. | Lower ceiling than V4 Pro on deep architectural reasoning |
| DeepSeek V4.1 Flash | `rag_qa` | T2 · Yes | `provider_stated` | `high` | https://api-docs.deepseek.com/quick_start/pricing/ | Ultra-low cache-hit cost ($0.006/M peak) for repeated RAG prefixes. | None recorded |
| DeepSeek V4.1 Flash | `agentic_multi_step` | T2 · Yes | `provider_stated` | `medium` | https://api-docs.deepseek.com/quick_start/pricing/ | Built for long-horizon computer-use and parallel tool-call agents. | Lower deep reasoning ceiling than V4 Pro |

### 4.6 Together AI (`src/lib/models/providers/together.ts` — 3 models, 18 profiles)

| Model | Task Type | Tier & Suitable | Evidence Status | Confidence | Evidence URL(s) | Source Rationale | Trade-offs |
|---|---|---|---|---|---|---|---|
| GLM-5.3 | `chat` | T3 · Yes | `provider_stated` | `high` | https://docs.together.ai/docs/inference/recommended-models | High-capability flagship chat and reasoning. | Reasoning traces enabled by default increase output token volume |
| GLM-5.3 | `classification_extraction` | T3 · Yes | `conservative_judgment` | `medium` | https://docs.together.ai/docs/serverless/models | Strong structured extraction at competitive hosted flagship pricing. | None recorded |
| GLM-5.3 | `summarization` | T3 · Yes | `provider_stated` | `high` | https://docs.together.ai/docs/inference/recommended-models | 1M context window supports large document synthesis. | None recorded |
| GLM-5.3 | `code_generation` | T3 · Yes | `provider_stated` | `high` | https://docs.together.ai/docs/inference/recommended-models | Recommended by Together AI for long-horizon coding and cyber reasoning. | None recorded |
| GLM-5.3 | `rag_qa` | T3 · Yes | `conservative_judgment` | `medium` | https://docs.together.ai/docs/serverless/models | High reasoning accuracy over large retrieved contexts. | Cache-write/storage rules remain unverified on Together AI |
| GLM-5.3 | `agentic_multi_step` | T3 · Yes | `provider_stated` | `high` | https://docs.together.ai/docs/inference/recommended-models | Built for complex multi-stage agentic workflows. | None recorded |
| Muse Glimmer 30B | `chat` | T2 · Yes | `provider_stated` | `medium` | https://docs.together.ai/docs/serverless/models | Balanced conversational quality with multimodal support. | Smaller 131k context window than 1M frontier models |
| Muse Glimmer 30B | `classification_extraction` | T2 · Yes | `provider_stated` | `medium` | https://docs.together.ai/docs/serverless/models | Good structured output and text/image extraction. | None recorded |
| Muse Glimmer 30B | `summarization` | T2 · Yes | `conservative_judgment` | `medium` | https://docs.together.ai/docs/serverless/models | Solid summarization within 131k context. | None recorded |
| Muse Glimmer 30B | `code_generation` | T2 · Yes | `conservative_judgment` | `medium` | https://docs.together.ai/docs/serverless/models | Capable for standard scripts and moderate coding tasks. | Lower ceiling than GLM-5.3 or frontier coding models |
| Muse Glimmer 30B | `rag_qa` | T2 · Yes | `conservative_judgment` | `medium` | https://docs.together.ai/docs/serverless/models | Balanced RAG performance with $0.04/M cache-read rate. | None recorded |
| Muse Glimmer 30B | `agentic_multi_step` | T2 · Yes | `provider_stated` | `medium` | https://docs.together.ai/docs/serverless/models | Supports native tool-calling and multi-step reasoning. | 30B capacity has lower ceiling on complex planning |
| Qwen3.5 9B | `chat` | T1 · Yes | `provider_stated` | `high` | https://docs.together.ai/docs/serverless/models | High-throughput economy chat and multilingual support. | 9B parameter ceiling limits complex reasoning |
| Qwen3.5 9B | `classification_extraction` | T1 · Yes | `provider_stated` | `high` | https://docs.together.ai/docs/serverless/models | Efficient for high-volume classification and simple extraction. | None recorded |
| Qwen3.5 9B | `summarization` | T1 · Yes | `conservative_judgment` | `medium` | https://docs.together.ai/docs/serverless/models | Economical summarization for straightforward text. | None recorded |
| Qwen3.5 9B | `code_generation` | T1 · No | `conservative_judgment` | `high` | https://docs.together.ai/docs/serverless/models | Excluded from autonomous production code generation. | 9B model has higher error rate on complex code |
| Qwen3.5 9B | `rag_qa` | T1 · No | `unverified` | `low` | https://docs.together.ai/docs/serverless/models | RAG faithfulness unverified for automatic recommendation. | Excluded from automatic RAG recommendations |
| Qwen3.5 9B | `agentic_multi_step` | T1 · No | `conservative_judgment` | `high` | https://docs.together.ai/docs/serverless/models | Excluded from multi-step agentic orchestration. | Insufficient planning reliability for autonomous loops |

---

## 5. Notable Conservative Judgments & Trade-offs

- **Commercial Tier Independence:** Economy models such as `gpt-6-luna`, `claude-haiku-5-5`, and `gemini-3.5-flash-lite` are promoted to **Tier 2** for `classification_extraction` because providers explicitly optimize and recommend them for high-throughput structured extraction and routing, while being marked **unsuitable (`✗`)** for `code_generation` and `agentic_multi_step` to prevent quality regressions.
- **Unverified Placements:** `ministral-3-3b` and `qwen3.5-9b` are marked `unverified` (`?`) for `rag_qa` and excluded from automatic RAG recommendations due to limited evidence of multi-document faithfulness at 3B/9B scale.
- **Haiku 5.5 Long-Context Trade-off:** Above 100,000 total input tokens, Haiku 5.5's 5x price increase narrows its cost advantage on long-document summarization and RAG.
- **DeepSeek Model-Count Exception:** Direct DeepSeek API documentation lists two active distinct models (`deepseek-v4-pro` and `deepseek-flash`). PennyPerToken documents this 2-model count honestly rather than duplicating retired aliases or inference modes.
