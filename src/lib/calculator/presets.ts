import type {
  CostEngineWorkloadInput,
  TaskType,
  UserQualityRequirement,
} from "@/types";

export const DEFAULT_REPORT_PRICING_DATE = "2026-12-15";

export const TASK_TYPE_OPTIONS: readonly {
  value: TaskType;
  label: string;
  description: string;
}[] = [
  {
    value: "chat",
    label: "Conversational AI",
    description: "Interactive customer support, assistants, and multi-turn chat.",
  },
  {
    value: "classification_extraction",
    label: "Classification & Extraction",
    description: "Tagging, routing, sentiment, and structured JSON extraction.",
  },
  {
    value: "summarization",
    label: "Summarization",
    description: "Condensing transcripts, reports, emails, and long documents.",
  },
  {
    value: "code_generation",
    label: "Code Generation",
    description: "Writing, refactoring, reviewing, and debugging source code.",
  },
  {
    value: "rag_qa",
    label: "RAG & Question Answering",
    description: "Grounded Q&A over retrieved knowledge bases and PDFs.",
  },
  {
    value: "agentic_multi_step",
    label: "Agentic & Multi-Step",
    description: "Autonomous tool-calling, planning, and multi-step workflows.",
  },
] as const;

export const QUALITY_REQUIREMENT_OPTIONS: readonly {
  value: UserQualityRequirement;
  label: string;
  helper: string;
}[] = [
  {
    value: "must_stay_frontier",
    label: "Must stay frontier",
    helper: "Tier 3 models only. Highest reasoning and coding ceiling.",
  },
  {
    value: "good_enough",
    label: "Good enough",
    helper: "Tier 2+ models. Balanced quality for production workflows.",
  },
  {
    value: "cheapest_that_works",
    label: "Cheapest that works",
    helper: "Tier 1+ models verified suitable for this task.",
  },
] as const;

export const EXAMPLE_INTAKE_TEXT =
  "We run a support chatbot with approximately 40,000 requests per month, long system prompts, and a nightly job that classifies 200,000 tickets.";

/**
 * Representative 2-workload example evaluated through the live deterministic
 * cost engine on the landing page and available via "Load example" in /calculator.
 */
export const EXAMPLE_WORKLOADS: readonly CostEngineWorkloadInput[] = [
  {
    id: "example-support-chat",
    name: "Support chatbot",
    taskType: "chat",
    currentModelId: "gpt-6.3-astra",
    monthlyRequests: 40_000,
    avgInputTokens: 2_400,
    avgOutputTokens: 650,
    qualityRequirement: "good_enough",
    reportPricingDate: DEFAULT_REPORT_PRICING_DATE,
    repeatedInputPrefixPercent: 70,
    cacheHitRatePercent: 85,
    cacheWriteRatePercent: 15,
    cacheTtl: "30m",
    batchEligibleRequestPercent: 0,
    easyRequestPercent: 40,
    easyRequestQualityRequirement: "cheapest_that_works",
    acknowledgeConstantTokens: true,
  },
  {
    id: "example-ticket-tagging",
    name: "Nightly ticket classification",
    taskType: "classification_extraction",
    currentModelId: "gpt-6.2-sol",
    monthlyRequests: 200_000,
    avgInputTokens: 1_200,
    avgOutputTokens: 300,
    qualityRequirement: "good_enough",
    reportPricingDate: DEFAULT_REPORT_PRICING_DATE,
    repeatedInputPrefixPercent: 0,
    batchEligibleRequestPercent: 100,
    easyRequestPercent: 0,
    acknowledgeConstantTokens: true,
  },
];

export function createBlankWorkload(
  idSuffix: string
): CostEngineWorkloadInput {
  return {
    id: `workload-${idSuffix}`,
    name: "New workload",
    taskType: "chat",
    currentModelId: "gpt-6.2-sol",
    monthlyRequests: 50_000,
    avgInputTokens: 1_500,
    avgOutputTokens: 400,
    qualityRequirement: "good_enough",
    reportPricingDate: DEFAULT_REPORT_PRICING_DATE,
    repeatedInputPrefixPercent: 0,
    batchEligibleRequestPercent: 0,
    easyRequestPercent: 0,
    acknowledgeConstantTokens: true,
  };
}
