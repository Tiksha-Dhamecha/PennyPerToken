import type {
  BatchPricing,
  CachePricing,
  ContextPricingTier,
  ModelRecord,
  OffPeakPricing,
  PricingVersion,
} from "@/types";
import { buildTaskQualityProfiles } from "../quality-tiers";

const CHECKED_AT = "2026-12-15";
const OPENAI_PRICING_URL = "https://developers.openai.com/api/docs/pricing";
const OPENAI_MODELS_URL = "https://developers.openai.com/api/docs/models";
const OPENAI_CACHING_URL =
  "https://developers.openai.com/api/docs/guides/prompt-caching";

const OPENAI_SOURCES = [
  OPENAI_PRICING_URL,
  OPENAI_MODELS_URL,
  OPENAI_CACHING_URL,
];

const UNSUPPORTED_OFF_PEAK: OffPeakPricing = {
  supportStatus: "unsupported",
  inputPerMillion: null,
  outputPerMillion: null,
  cacheReadPerMillion: null,
  eligibleSchedule: null,
  timezone: null,
  holidayRules: null,
  sourceReferences: [OPENAI_PRICING_URL],
};

function createOpenAiCachePricing(
  cacheRead: number,
  write30m: number,
  write12h: number
): CachePricing {
  return {
    mechanism: "automatic_prefix",
    supportStatus: "supported",
    cacheReadPerMillion: cacheRead,
    cacheWritePerMillionByTtl: {
      "30m": write30m,
      "12h": write12h,
    },
    storagePerMillionTokensPerHour: 0,
    minimumCacheableTokens: 1024,
    blockSizeTokens: 128,
    supportedTtlValues: ["30m", "12h"],
    eligibleServiceTiers: ["standard", "batch"],
    writePricingMode: "replacement_rate",
    batchCompatibility: "combinable_documented",
    notes:
      "Minimum 1,024-token prefix (excluding hidden system tokens), aligned in 128-token increments. Cache-write rates are replacement token prices.",
    evidenceSources: [OPENAI_PRICING_URL, OPENAI_CACHING_URL],
  };
}

function createOpenAiBatchPricing(
  input: number,
  output: number,
  cacheRead: number,
  write30m: number | null,
  write12h: number | null
): BatchPricing {
  return {
    supportStatus: "supported",
    discountAvailable: true,
    inputPerMillion: input,
    outputPerMillion: output,
    cacheReadPerMillion: cacheRead,
    cacheWritePerMillionByTtl: {
      "30m": write30m,
      "12h": write12h,
    },
    cacheStorageRules: "No separate hourly storage fee documented.",
    completionWindow: "24h",
    sourceReferences: [OPENAI_PRICING_URL],
  };
}

function createOpenAi272kContextTiers(params: {
  prefix: string;
  input: number;
  output: number;
  cacheRead: number;
  write30m: number;
  write12h: number;
  batchInput: number;
  batchOutput: number;
  batchCacheRead: number;
  batchWrite30m: number;
  batchWrite12h: number;
}): ContextPricingTier[] {
  return [
    {
      tierId: `${params.prefix}-short-context`,
      minimumInputTokens: 0,
      maximumInputTokens: 272_000,
      boundaryInterpretation: "inclusive_upper_bound",
      standardPricing: {
        inputPerMillion: params.input,
        outputPerMillion: params.output,
      },
      cachePricing: createOpenAiCachePricing(
        params.cacheRead,
        params.write30m,
        params.write12h
      ),
      batchPricing: createOpenAiBatchPricing(
        params.batchInput,
        params.batchOutput,
        params.batchCacheRead,
        params.batchWrite30m,
        params.batchWrite12h
      ),
    },
    {
      tierId: `${params.prefix}-long-context`,
      minimumInputTokens: 272_001,
      maximumInputTokens: 1_050_000,
      boundaryInterpretation: "inclusive_upper_bound",
      standardPricing: {
        inputPerMillion: params.input * 2,
        outputPerMillion: params.output * 1.5,
      },
      cachePricing: createOpenAiCachePricing(
        params.cacheRead * 2,
        params.write30m * 2,
        params.write12h * 2
      ),
      batchPricing: createOpenAiBatchPricing(
        params.batchInput * 2,
        params.batchOutput * 1.5,
        params.batchCacheRead * 2,
        null,
        null
      ),
    },
  ];
}

function createOpenAiPricingVersion(params: {
  modelId: string;
  input: number;
  output: number;
  cacheRead: number;
  write30m: number;
  write12h: number;
  batchInput: number;
  batchOutput: number;
  batchCacheRead: number;
  batchWrite30m: number | null;
  batchWrite12h: number | null;
  contextPricingTiers?: ContextPricingTier[];
}): PricingVersion {
  return {
    pricingVersionId: `${params.modelId}-standard-2026-12-15`,
    modelId: params.modelId,
    currency: "USD",
    pricingUnit: "per_1m_tokens",
    checkedAt: CHECKED_AT,
    effectiveFrom: "2026-12-15",
    effectiveUntil: null,
    isPromotional: false,
    sourceUrls: OPENAI_SOURCES,
    serviceTier: "standard",
    regionalPricingConditions: null,
    contextPricingTiers: params.contextPricingTiers ?? [],
    standardPricing: {
      inputPerMillion: params.input,
      outputPerMillion: params.output,
    },
    batchPricing: createOpenAiBatchPricing(
      params.batchInput,
      params.batchOutput,
      params.batchCacheRead,
      params.batchWrite30m,
      params.batchWrite12h
    ),
    offPeakPricing: UNSUPPORTED_OFF_PEAK,
    cachePricing: createOpenAiCachePricing(
      params.cacheRead,
      params.write30m,
      params.write12h
    ),
    assumptions: [
      "Standard prices represent short-context standard service tier rates.",
    ],
    limitations: [
      "Flex, fast, and priority service tiers are excluded from standard baseline calculations.",
    ],
  };
}

export const OPENAI_MODELS: ModelRecord[] = [
  {
    id: "gpt-6.3-astra",
    displayName: "GPT-6.3 Astra",
    apiModelId: "gpt-6.3-astra",
    aliases: ["gpt-6.3-astra-latest", "astra"],
    provider: "openai",
    modelDeveloper: "OpenAI",
    hostingProvider: "OpenAI",
    modelFamily: "GPT-6",
    commercialTier: "flagship",
    availabilityStatus: "generally_available",
    contextWindow: 1_050_000,
    maxOutputTokens: 128_000,
    capabilities: {
      inputModalities: ["text", "image", "audio", "video"],
      outputModalities: ["text", "audio"],
      toolCalling: "supported",
      structuredOutputs: "supported",
      reasoningEffortControl: "supported",
      vision: "supported",
      openWeights: false,
      notes: "Flagship multimodal reasoning and coding model.",
    },
    taskQualityProfiles: buildTaskQualityProfiles({
      chat: {
        qualityTier: 3,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [OPENAI_MODELS_URL],
        rationale: "Flagship general intelligence; highest quality but expensive for routine chat.",
        tradeOffs: ["Highest per-token cost in OpenAI lineup"],
        assessmentConfidence: "high",
      },
      classification_extraction: {
        qualityTier: 3,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [OPENAI_MODELS_URL],
        rationale: "Maximum schema adherence on complex/ambiguous extraction.",
        tradeOffs: ["Overkill for high-volume simple classification"],
        assessmentConfidence: "high",
      },
      summarization: {
        qualityTier: 3,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [OPENAI_MODELS_URL],
        rationale: "Strong long-context synthesis across 1.05M tokens.",
        tradeOffs: ["High cost for long-document input volumes"],
        assessmentConfidence: "high",
      },
      code_generation: {
        qualityTier: 3,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [OPENAI_MODELS_URL],
        rationale: "Flagship model for complex software engineering and architecture.",
        tradeOffs: ["Higher latency and cost than GPT-6.2 Sol"],
        assessmentConfidence: "high",
      },
      rag_qa: {
        qualityTier: 3,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [OPENAI_MODELS_URL],
        rationale: "High precision in multi-document grounded synthesis.",
        tradeOffs: ["Expensive without prompt caching"],
        assessmentConfidence: "high",
      },
      agentic_multi_step: {
        qualityTier: 3,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [OPENAI_MODELS_URL],
        rationale: "Designed for demanding multi-step planning, tool use, and computer use.",
        tradeOffs: ["Token consumption scales rapidly in multi-turn loops"],
        assessmentConfidence: "high",
      },
    }),
    pricingVersions: [
      createOpenAiPricingVersion({
        modelId: "gpt-6.3-astra",
        input: 8.0,
        output: 40.0,
        cacheRead: 0.4,
        write30m: 10.0,
        write12h: 20.0,
        batchInput: 4.0,
        batchOutput: 20.0,
        batchCacheRead: 0.2,
        batchWrite30m: 5.0,
        batchWrite12h: 10.0,
        contextPricingTiers: createOpenAi272kContextTiers({
          prefix: "astra",
          input: 8.0,
          output: 40.0,
          cacheRead: 0.4,
          write30m: 10.0,
          write12h: 20.0,
          batchInput: 4.0,
          batchOutput: 20.0,
          batchCacheRead: 0.2,
          batchWrite30m: 5.0,
          batchWrite12h: 10.0,
        }),
      }),
    ],
    officialModelUrl: OPENAI_MODELS_URL,
    pricingSourceUrls: [OPENAI_PRICING_URL, OPENAI_CACHING_URL],
    capabilitySourceUrls: [OPENAI_MODELS_URL],
    notes: ["Flagship OpenAI GPT-6 tier."],
  },
  {
    id: "gpt-6.2-sol",
    displayName: "GPT-6.2 Sol",
    apiModelId: "gpt-6.2-sol",
    aliases: ["gpt-6.2-sol-latest", "sol"],
    provider: "openai",
    modelDeveloper: "OpenAI",
    hostingProvider: "OpenAI",
    modelFamily: "GPT-6",
    commercialTier: "balanced",
    availabilityStatus: "generally_available",
    contextWindow: 1_050_000,
    maxOutputTokens: 128_000,
    capabilities: {
      inputModalities: ["text", "image"],
      outputModalities: ["text"],
      toolCalling: "supported",
      structuredOutputs: "supported",
      reasoningEffortControl: "supported",
      vision: "supported",
      openWeights: false,
      notes: "Balanced mid-tier model for everyday coding and multi-step workflows.",
    },
    taskQualityProfiles: buildTaskQualityProfiles({
      chat: {
        qualityTier: 2,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [OPENAI_MODELS_URL],
        rationale: "Strong conversational quality at 25% of Astra cost.",
        tradeOffs: ["Less nuance on extreme edge cases than Astra"],
        assessmentConfidence: "high",
      },
      classification_extraction: {
        qualityTier: 2,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [OPENAI_MODELS_URL],
        rationale: "Reliable structured output generation for medium-complexity schemas.",
        tradeOffs: ["More expensive than Luna for simple tagging"],
        assessmentConfidence: "high",
      },
      summarization: {
        qualityTier: 2,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [OPENAI_MODELS_URL],
        rationale: "Good balance of coherence and cost for multi-page summaries.",
        tradeOffs: [],
        assessmentConfidence: "high",
      },
      code_generation: {
        qualityTier: 2,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [OPENAI_MODELS_URL],
        rationale: "Tailored for everyday coding and refactoring workflows.",
        tradeOffs: ["May require more iterations on novel systems architecture"],
        assessmentConfidence: "high",
      },
      rag_qa: {
        qualityTier: 2,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [OPENAI_MODELS_URL],
        rationale: "Strong retrieval synthesis with 1.05M context window.",
        tradeOffs: [],
        assessmentConfidence: "high",
      },
      agentic_multi_step: {
        qualityTier: 2,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [OPENAI_MODELS_URL],
        rationale: "Capable of standard multi-step tool orchestration.",
        tradeOffs: ["Lower ceiling than Astra on long-horizon planning"],
        assessmentConfidence: "medium",
      },
    }),
    pricingVersions: [
      createOpenAiPricingVersion({
        modelId: "gpt-6.2-sol",
        input: 2.0,
        output: 10.0,
        cacheRead: 0.1,
        write30m: 2.5,
        write12h: 5.0,
        batchInput: 1.0,
        batchOutput: 5.0,
        batchCacheRead: 0.05,
        batchWrite30m: 1.25,
        batchWrite12h: 2.5,
        contextPricingTiers: createOpenAi272kContextTiers({
          prefix: "sol",
          input: 2.0,
          output: 10.0,
          cacheRead: 0.1,
          write30m: 2.5,
          write12h: 5.0,
          batchInput: 1.0,
          batchOutput: 5.0,
          batchCacheRead: 0.05,
          batchWrite30m: 1.25,
          batchWrite12h: 2.5,
        }),
      }),
    ],
    officialModelUrl: OPENAI_MODELS_URL,
    pricingSourceUrls: [OPENAI_PRICING_URL, OPENAI_CACHING_URL],
    capabilitySourceUrls: [OPENAI_MODELS_URL],
    notes: ["Balanced OpenAI GPT-6 tier."],
  },
  {
    id: "gpt-6.1-terra",
    displayName: "GPT-6.1 Terra",
    apiModelId: "gpt-6.1-terra",
    aliases: ["gpt-6.1-terra-latest", "terra"],
    provider: "openai",
    modelDeveloper: "OpenAI",
    hostingProvider: "OpenAI",
    modelFamily: "GPT-6",
    commercialTier: "efficient",
    availabilityStatus: "generally_available",
    contextWindow: 1_050_000,
    maxOutputTokens: 128_000,
    capabilities: {
      inputModalities: ["text", "image"],
      outputModalities: ["text"],
      toolCalling: "supported",
      structuredOutputs: "supported",
      reasoningEffortControl: "supported",
      vision: "supported",
      openWeights: false,
      notes: "Specialized efficient model for visual reasoning and computer-use automation.",
    },
    taskQualityProfiles: buildTaskQualityProfiles({
      chat: {
        qualityTier: 2,
        suitable: true,
        evidenceStatus: "conservative_judgment",
        evidenceUrls: [OPENAI_MODELS_URL],
        rationale: "Capable conversational assistant at efficient pricing.",
        tradeOffs: ["Optimized primarily for visual/computer-use rather than open-ended prose"],
        assessmentConfidence: "medium",
      },
      classification_extraction: {
        qualityTier: 2,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [OPENAI_MODELS_URL],
        rationale: "Strong visual and text extraction including diagrams and technical drawings.",
        tradeOffs: [],
        assessmentConfidence: "high",
      },
      summarization: {
        qualityTier: 2,
        suitable: true,
        evidenceStatus: "conservative_judgment",
        evidenceUrls: [OPENAI_MODELS_URL],
        rationale: "Solid summarization quality for structured and visual documents.",
        tradeOffs: [],
        assessmentConfidence: "medium",
      },
      code_generation: {
        qualityTier: 1,
        suitable: true,
        evidenceStatus: "conservative_judgment",
        evidenceUrls: [OPENAI_MODELS_URL],
        rationale: "Suitable for targeted scripts and UI code fixes.",
        tradeOffs: ["Not intended as primary complex code generator"],
        assessmentConfidence: "medium",
      },
      rag_qa: {
        qualityTier: 2,
        suitable: true,
        evidenceStatus: "conservative_judgment",
        evidenceUrls: [OPENAI_MODELS_URL],
        rationale: "Effective for multimodal RAG involving PDFs and diagrams.",
        tradeOffs: [],
        assessmentConfidence: "medium",
      },
      agentic_multi_step: {
        qualityTier: 2,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [OPENAI_MODELS_URL],
        rationale: "Specifically tuned for computer-use and UI automation workflows.",
        tradeOffs: ["Narrower general reasoning depth than Sol or Astra"],
        assessmentConfidence: "high",
      },
    }),
    pricingVersions: [
      createOpenAiPricingVersion({
        modelId: "gpt-6.1-terra",
        input: 1.0,
        output: 5.0,
        cacheRead: 0.05,
        write30m: 1.25,
        write12h: 2.5,
        batchInput: 0.5,
        batchOutput: 2.5,
        batchCacheRead: 0.025,
        batchWrite30m: 0.625,
        batchWrite12h: 1.25,
        contextPricingTiers: createOpenAi272kContextTiers({
          prefix: "terra",
          input: 1.0,
          output: 5.0,
          cacheRead: 0.05,
          write30m: 1.25,
          write12h: 2.5,
          batchInput: 0.5,
          batchOutput: 2.5,
          batchCacheRead: 0.025,
          batchWrite30m: 0.625,
          batchWrite12h: 1.25,
        }),
      }),
    ],
    officialModelUrl: OPENAI_MODELS_URL,
    pricingSourceUrls: [OPENAI_PRICING_URL, OPENAI_CACHING_URL],
    capabilitySourceUrls: [OPENAI_MODELS_URL],
    notes: ["Efficient OpenAI GPT-6 tier."],
  },
  {
    id: "gpt-6-luna",
    displayName: "GPT-6 Luna",
    apiModelId: "gpt-6-luna",
    aliases: ["gpt-6-luna-latest", "luna"],
    provider: "openai",
    modelDeveloper: "OpenAI",
    hostingProvider: "OpenAI",
    modelFamily: "GPT-6",
    commercialTier: "economy",
    availabilityStatus: "generally_available",
    contextWindow: 1_050_000,
    maxOutputTokens: 128_000,
    capabilities: {
      inputModalities: ["text", "image"],
      outputModalities: ["text"],
      toolCalling: "supported",
      structuredOutputs: "supported",
      reasoningEffortControl: "supported",
      vision: "supported",
      openWeights: false,
      notes: "Fastest, lowest-cost GPT-6 model for high-volume routine tasks.",
    },
    taskQualityProfiles: buildTaskQualityProfiles({
      chat: {
        qualityTier: 1,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [OPENAI_MODELS_URL],
        rationale: "Fast, economical chat for simple support and routing.",
        tradeOffs: ["Shallower reasoning on complex queries"],
        assessmentConfidence: "high",
      },
      classification_extraction: {
        qualityTier: 2,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [OPENAI_MODELS_URL],
        rationale: "High-throughput structured extraction and classification at economy cost.",
        tradeOffs: ["May need few-shot examples for nuanced schemas"],
        assessmentConfidence: "high",
      },
      summarization: {
        qualityTier: 1,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [OPENAI_MODELS_URL],
        rationale: "Effective for short-to-medium routine summaries.",
        tradeOffs: ["Less synthesis depth on dense technical reports"],
        assessmentConfidence: "high",
      },
      code_generation: {
        qualityTier: 1,
        suitable: false,
        evidenceStatus: "conservative_judgment",
        evidenceUrls: [OPENAI_MODELS_URL],
        rationale: "Not recommended for autonomous production code generation.",
        tradeOffs: ["Higher error rate on multi-file coding tasks"],
        assessmentConfidence: "high",
      },
      rag_qa: {
        qualityTier: 1,
        suitable: true,
        evidenceStatus: "conservative_judgment",
        evidenceUrls: [OPENAI_MODELS_URL],
        rationale: "Suitable for straightforward fact lookup over clean retrieved chunks.",
        tradeOffs: ["Higher hallucination risk on conflicting sources"],
        assessmentConfidence: "medium",
      },
      agentic_multi_step: {
        qualityTier: 1,
        suitable: false,
        evidenceStatus: "conservative_judgment",
        evidenceUrls: [OPENAI_MODELS_URL],
        rationale: "Excluded from complex multi-step agentic orchestration.",
        tradeOffs: ["Higher risk of tool-call loops and planning drift"],
        assessmentConfidence: "high",
      },
    }),
    pricingVersions: [
      createOpenAiPricingVersion({
        modelId: "gpt-6-luna",
        input: 0.1,
        output: 0.5,
        cacheRead: 0.01,
        write30m: 0.125,
        write12h: 0.25,
        batchInput: 0.05,
        batchOutput: 0.25,
        batchCacheRead: 0.005,
        batchWrite30m: 0.0625,
        batchWrite12h: 0.125,
        contextPricingTiers: createOpenAi272kContextTiers({
          prefix: "luna",
          input: 0.1,
          output: 0.5,
          cacheRead: 0.01,
          write30m: 0.125,
          write12h: 0.25,
          batchInput: 0.05,
          batchOutput: 0.25,
          batchCacheRead: 0.005,
          batchWrite30m: 0.0625,
          batchWrite12h: 0.125,
        }),
      }),
    ],
    officialModelUrl: OPENAI_MODELS_URL,
    pricingSourceUrls: [OPENAI_PRICING_URL, OPENAI_CACHING_URL],
    capabilitySourceUrls: [OPENAI_MODELS_URL],
    notes: ["Economy OpenAI GPT-6 tier."],
  },
];
