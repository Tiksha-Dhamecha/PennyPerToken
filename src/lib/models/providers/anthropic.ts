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
const ANTHROPIC_PRICING_URL =
  "https://platform.claude.com/docs/en/about-claude/pricing";
const ANTHROPIC_CACHING_URL =
  "https://platform.claude.com/docs/en/build-with-claude/prompt-caching";

const ANTHROPIC_SOURCES = [ANTHROPIC_PRICING_URL, ANTHROPIC_CACHING_URL];

const UNSUPPORTED_OFF_PEAK: OffPeakPricing = {
  supportStatus: "unsupported",
  inputPerMillion: null,
  outputPerMillion: null,
  cacheReadPerMillion: null,
  eligibleSchedule: null,
  timezone: null,
  holidayRules: null,
  sourceReferences: [ANTHROPIC_PRICING_URL],
};

function createAnthropicCachePricing(
  cacheRead: number,
  write5m: number,
  write1h: number
): CachePricing {
  return {
    mechanism: "explicit_ephemeral",
    supportStatus: "supported",
    cacheReadPerMillion: cacheRead,
    cacheWritePerMillionByTtl: {
      "5m": write5m,
      "1h": write1h,
    },
    storagePerMillionTokensPerHour: 0,
    minimumCacheableTokens: 512,
    blockSizeTokens: null,
    supportedTtlValues: ["5m", "1h"],
    eligibleServiceTiers: ["standard", "batch"],
    writePricingMode: "replacement_rate",
    batchCompatibility: "combinable_documented",
    notes:
      "Explicit cache_control ephemeral breakpoints; 5m default TTL (refreshed on hit) and 1h TTL available. Combinable with Message Batches API (50% discount).",
    evidenceSources: ANTHROPIC_SOURCES,
  };
}

function createAnthropicBatchPricing(
  input: number,
  output: number,
  cacheRead: number,
  write5m: number,
  write1h: number
): BatchPricing {
  return {
    supportStatus: "supported",
    discountAvailable: true,
    inputPerMillion: input,
    outputPerMillion: output,
    // Derived via Anthropic's documented 50% Message Batches discount on standard cache rates
    cacheReadPerMillion: cacheRead,
    cacheWritePerMillionByTtl: {
      "5m": write5m,
      "1h": write1h,
    },
    cacheStorageRules:
      "Anthropic recommends 1h cache TTL for large batch workloads; 50% batch discount applies to cache read/write usage.",
    completionWindow: "24h",
    sourceReferences: ANTHROPIC_SOURCES,
  };
}

function createStandardAnthropicVersion(params: {
  modelId: string;
  input: number;
  output: number;
  cacheRead: number;
  write5m: number;
  write1h: number;
  batchInput: number;
  batchOutput: number;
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
    sourceUrls: ANTHROPIC_SOURCES,
    serviceTier: "standard",
    regionalPricingConditions: null,
    contextPricingTiers: params.contextPricingTiers ?? [],
    standardPricing: {
      inputPerMillion: params.input,
      outputPerMillion: params.output,
    },
    batchPricing: createAnthropicBatchPricing(
      params.batchInput,
      params.batchOutput,
      params.cacheRead * 0.5,
      params.write5m * 0.5,
      params.write1h * 0.5
    ),
    offPeakPricing: UNSUPPORTED_OFF_PEAK,
    cachePricing: createAnthropicCachePricing(
      params.cacheRead,
      params.write5m,
      params.write1h
    ),
    assumptions: [
      "Combined batch + cache rates are derived using Anthropic's documented 50% Message Batches discount rule.",
    ],
    limitations: [
      "1M context window supported; Haiku 5.5 applies higher rates above 100,000 total input tokens.",
    ],
  };
}

export const ANTHROPIC_MODELS: ModelRecord[] = [
  {
    id: "claude-fable-5-2",
    displayName: "Claude Fable 5.2",
    apiModelId: "claude-fable-5-2",
    aliases: ["claude-fable-5.2", "fable-5.2"],
    provider: "anthropic",
    modelDeveloper: "Anthropic",
    hostingProvider: "Anthropic",
    modelFamily: "Claude 5.2",
    commercialTier: "flagship",
    availabilityStatus: "generally_available",
    contextWindow: 1_000_000,
    maxOutputTokens: 128_000,
    sharedContextWindow: true,
    capabilities: {
      inputModalities: ["text", "image", "pdf"],
      outputModalities: ["text"],
      toolCalling: "supported",
      structuredOutputs: "supported",
      reasoningEffortControl: "supported",
      vision: "supported",
      openWeights: false,
      notes: "Flagship model for heavy-duty reasoning and long-horizon scientific/financial tasks.",
    },
    taskQualityProfiles: buildTaskQualityProfiles({
      chat: {
        qualityTier: 3,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [ANTHROPIC_PRICING_URL],
        rationale: "Maximum depth and nuance for complex conversational advisory.",
        tradeOffs: ["Highest Anthropic per-token cost"],
        assessmentConfidence: "high",
      },
      classification_extraction: {
        qualityTier: 3,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [ANTHROPIC_PRICING_URL],
        rationale: "Exceptional accuracy on complex legal/financial extraction.",
        tradeOffs: ["Cost-prohibitive for simple classification"],
        assessmentConfidence: "high",
      },
      summarization: {
        qualityTier: 3,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [ANTHROPIC_PRICING_URL],
        rationale: "Deep synthesis over 1M-token technical or research corpora.",
        tradeOffs: ["High cost without prompt caching"],
        assessmentConfidence: "high",
      },
      code_generation: {
        qualityTier: 3,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [ANTHROPIC_PRICING_URL],
        rationale: "Frontier software architecture and complex debugging.",
        tradeOffs: ["Slower and costlier than Opus 5.5 for routine coding"],
        assessmentConfidence: "high",
      },
      rag_qa: {
        qualityTier: 3,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [ANTHROPIC_PRICING_URL],
        rationale: "Top-tier citation accuracy and reasoning across conflicting sources.",
        tradeOffs: [],
        assessmentConfidence: "high",
      },
      agentic_multi_step: {
        qualityTier: 3,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [ANTHROPIC_PRICING_URL],
        rationale: "Purpose-built for long-horizon agentic workflows.",
        tradeOffs: ["High cumulative token spend in multi-step loops"],
        assessmentConfidence: "high",
      },
    }),
    pricingVersions: [
      createStandardAnthropicVersion({
        modelId: "claude-fable-5-2",
        input: 8.0,
        output: 40.0,
        cacheRead: 0.2,
        write5m: 10.0,
        write1h: 16.0,
        batchInput: 4.0,
        batchOutput: 20.0,
      }),
    ],
    officialModelUrl: ANTHROPIC_PRICING_URL,
    pricingSourceUrls: ANTHROPIC_SOURCES,
    capabilitySourceUrls: [ANTHROPIC_PRICING_URL],
    notes: ["Flagship Anthropic Claude 5.2 model."],
  },
  {
    id: "claude-opus-5-5",
    displayName: "Claude Opus 5.5",
    apiModelId: "claude-opus-5-5",
    aliases: ["claude-opus-5.5", "opus-5.5"],
    provider: "anthropic",
    modelDeveloper: "Anthropic",
    hostingProvider: "Anthropic",
    modelFamily: "Claude 5.5",
    commercialTier: "advanced",
    availabilityStatus: "generally_available",
    contextWindow: 1_000_000,
    maxOutputTokens: 128_000,
    sharedContextWindow: true,
    capabilities: {
      inputModalities: ["text", "image", "pdf"],
      outputModalities: ["text"],
      toolCalling: "supported",
      structuredOutputs: "supported",
      reasoningEffortControl: "supported",
      vision: "supported",
      openWeights: false,
      notes: "Primary daily driver for long-running agentic coding and complex knowledge work.",
    },
    taskQualityProfiles: buildTaskQualityProfiles({
      chat: {
        qualityTier: 3,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [ANTHROPIC_PRICING_URL],
        rationale: "Frontier conversational quality at half the cost of Fable 5.2.",
        tradeOffs: [],
        assessmentConfidence: "high",
      },
      classification_extraction: {
        qualityTier: 3,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [ANTHROPIC_PRICING_URL],
        rationale: "High precision on nuanced multi-label extraction.",
        tradeOffs: ["Higher cost than Sonnet/Haiku for simple schemas"],
        assessmentConfidence: "high",
      },
      summarization: {
        qualityTier: 3,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [ANTHROPIC_PRICING_URL],
        rationale: "Strong long-document synthesis up to 1M tokens.",
        tradeOffs: [],
        assessmentConfidence: "high",
      },
      code_generation: {
        qualityTier: 3,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [ANTHROPIC_PRICING_URL],
        rationale: "Recommended primary model for long-running agentic coding.",
        tradeOffs: [],
        assessmentConfidence: "high",
      },
      rag_qa: {
        qualityTier: 3,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [ANTHROPIC_PRICING_URL],
        rationale: "High faithfulness on multi-document enterprise RAG.",
        tradeOffs: [],
        assessmentConfidence: "high",
      },
      agentic_multi_step: {
        qualityTier: 3,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [ANTHROPIC_PRICING_URL],
        rationale: "Built for multi-step coding and tool orchestration.",
        tradeOffs: [],
        assessmentConfidence: "high",
      },
    }),
    pricingVersions: [
      createStandardAnthropicVersion({
        modelId: "claude-opus-5-5",
        input: 4.0,
        output: 20.0,
        cacheRead: 0.2,
        write5m: 5.0,
        write1h: 8.0,
        batchInput: 2.0,
        batchOutput: 10.0,
      }),
    ],
    officialModelUrl: ANTHROPIC_PRICING_URL,
    pricingSourceUrls: ANTHROPIC_SOURCES,
    capabilitySourceUrls: [ANTHROPIC_PRICING_URL],
    notes: ["Advanced Anthropic Claude 5.5 tier."],
  },
  {
    id: "claude-sonnet-5-5",
    displayName: "Claude Sonnet 5.5",
    apiModelId: "claude-sonnet-5-5",
    aliases: ["claude-sonnet-5.5", "sonnet-5.5"],
    provider: "anthropic",
    modelDeveloper: "Anthropic",
    hostingProvider: "Anthropic",
    modelFamily: "Claude 5.5",
    commercialTier: "balanced",
    availabilityStatus: "generally_available",
    contextWindow: 1_000_000,
    maxOutputTokens: 128_000,
    sharedContextWindow: true,
    capabilities: {
      inputModalities: ["text", "image", "pdf"],
      outputModalities: ["text"],
      toolCalling: "supported",
      structuredOutputs: "supported",
      reasoningEffortControl: "supported",
      vision: "supported",
      openWeights: false,
      notes: "Balances speed and high intelligence for well-scoped coding and analysis.",
    },
    taskQualityProfiles: buildTaskQualityProfiles({
      chat: {
        qualityTier: 2,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [ANTHROPIC_PRICING_URL],
        rationale: "Fast, articulate conversational quality at balanced pricing.",
        tradeOffs: [],
        assessmentConfidence: "high",
      },
      classification_extraction: {
        qualityTier: 2,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [ANTHROPIC_PRICING_URL],
        rationale: "Strong structured extraction for production data pipelines.",
        tradeOffs: [],
        assessmentConfidence: "high",
      },
      summarization: {
        qualityTier: 2,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [ANTHROPIC_PRICING_URL],
        rationale: "Consistent long-context summarization across 1M tokens.",
        tradeOffs: [],
        assessmentConfidence: "high",
      },
      code_generation: {
        qualityTier: 2,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [ANTHROPIC_PRICING_URL],
        rationale: "High-value model for well-scoped coding and PR generation.",
        tradeOffs: ["Less autonomous than Opus 5.5 on ambiguous repo-wide refactors"],
        assessmentConfidence: "high",
      },
      rag_qa: {
        qualityTier: 2,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [ANTHROPIC_PRICING_URL],
        rationale: "Strong grounded QA performance with low latency.",
        tradeOffs: [],
        assessmentConfidence: "high",
      },
      agentic_multi_step: {
        qualityTier: 2,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [ANTHROPIC_PRICING_URL],
        rationale: "Effective for targeted, well-scoped agent workflows.",
        tradeOffs: ["Lower ceiling than Opus 5.5 on open-ended planning"],
        assessmentConfidence: "medium",
      },
    }),
    pricingVersions: [
      createStandardAnthropicVersion({
        modelId: "claude-sonnet-5-5",
        input: 2.0,
        output: 10.0,
        cacheRead: 0.1,
        write5m: 2.5,
        write1h: 4.0,
        batchInput: 1.0,
        batchOutput: 5.0,
      }),
    ],
    officialModelUrl: ANTHROPIC_PRICING_URL,
    pricingSourceUrls: ANTHROPIC_SOURCES,
    capabilitySourceUrls: [ANTHROPIC_PRICING_URL],
    notes: ["Balanced Anthropic Claude 5.5 tier."],
  },
  {
    id: "claude-haiku-5-5",
    displayName: "Claude Haiku 5.5",
    apiModelId: "claude-haiku-5-5",
    aliases: ["claude-haiku-5.5", "haiku-5.5"],
    provider: "anthropic",
    modelDeveloper: "Anthropic",
    hostingProvider: "Anthropic",
    modelFamily: "Claude 5.5",
    commercialTier: "economy",
    availabilityStatus: "generally_available",
    contextWindow: 1_000_000,
    maxOutputTokens: 128_000,
    sharedContextWindow: true,
    capabilities: {
      inputModalities: ["text", "image", "pdf"],
      outputModalities: ["text"],
      toolCalling: "supported",
      structuredOutputs: "supported",
      reasoningEffortControl: "supported",
      vision: "supported",
      openWeights: false,
      notes: "High-volume, latency-sensitive model; applies long-context pricing above 100,000 total input tokens.",
    },
    taskQualityProfiles: buildTaskQualityProfiles({
      chat: {
        qualityTier: 1,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [ANTHROPIC_PRICING_URL],
        rationale: "Ultra-fast, economical chat for high-volume support.",
        tradeOffs: ["Less nuanced on complex open-ended reasoning"],
        assessmentConfidence: "high",
      },
      classification_extraction: {
        qualityTier: 2,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [ANTHROPIC_PRICING_URL],
        rationale: "Built specifically for high-volume classification, routing, and quick extractions.",
        tradeOffs: [],
        assessmentConfidence: "high",
      },
      summarization: {
        qualityTier: 1,
        suitable: true,
        evidenceStatus: "provider_stated",
        evidenceUrls: [ANTHROPIC_PRICING_URL],
        rationale: "Fast summarization for short-to-medium documents.",
        tradeOffs: ["Costs 5x more per token if total input exceeds 100k tokens"],
        assessmentConfidence: "high",
      },
      code_generation: {
        qualityTier: 1,
        suitable: false,
        evidenceStatus: "conservative_judgment",
        evidenceUrls: [ANTHROPIC_PRICING_URL],
        rationale: "Not recommended for complex code generation; use Sonnet 5.5 or Opus 5.5.",
        tradeOffs: ["Higher bug rate on multi-file edits"],
        assessmentConfidence: "high",
      },
      rag_qa: {
        qualityTier: 1,
        suitable: true,
        evidenceStatus: "conservative_judgment",
        evidenceUrls: [ANTHROPIC_PRICING_URL],
        rationale: "Suitable for simple grounded QA with concise context.",
        tradeOffs: ["Long-context tier (>100k input) narrows cost advantage"],
        assessmentConfidence: "medium",
      },
      agentic_multi_step: {
        qualityTier: 1,
        suitable: false,
        evidenceStatus: "conservative_judgment",
        evidenceUrls: [ANTHROPIC_PRICING_URL],
        rationale: "Best used as a fast subagent rather than primary multi-step orchestrator.",
        tradeOffs: ["Lower planning reliability on long horizons"],
        assessmentConfidence: "high",
      },
    }),
    pricingVersions: [
      createStandardAnthropicVersion({
        modelId: "claude-haiku-5-5",
        input: 0.1,
        output: 0.5,
        cacheRead: 0.01,
        write5m: 0.125,
        write1h: 0.2,
        batchInput: 0.05,
        batchOutput: 0.25,
        contextPricingTiers: [
          {
            tierId: "haiku-short-context",
            minimumInputTokens: 0,
            maximumInputTokens: 100_000,
            boundaryInterpretation: "inclusive_upper_bound",
            standardPricing: {
              inputPerMillion: 0.1,
              outputPerMillion: 0.5,
            },
            cachePricing: createAnthropicCachePricing(0.01, 0.125, 0.2),
            batchPricing: createAnthropicBatchPricing(
              0.05,
              0.25,
              0.005,
              0.0625,
              0.1
            ),
          },
          {
            tierId: "haiku-long-context",
            minimumInputTokens: 100_001,
            maximumInputTokens: 1_000_000,
            boundaryInterpretation: "inclusive_upper_bound",
            standardPricing: {
              inputPerMillion: 0.5,
              outputPerMillion: 2.5,
            },
            cachePricing: createAnthropicCachePricing(0.05, 0.625, 1.0),
            batchPricing: createAnthropicBatchPricing(
              0.25,
              1.25,
              0.025,
              0.3125,
              0.5
            ),
          },
        ],
      }),
    ],
    officialModelUrl: ANTHROPIC_PRICING_URL,
    pricingSourceUrls: ANTHROPIC_SOURCES,
    capabilitySourceUrls: [ANTHROPIC_PRICING_URL],
    notes: [
      "Economy Anthropic Claude 5.5 tier with >100,000 total input token long-context pricing.",
    ],
  },
];
