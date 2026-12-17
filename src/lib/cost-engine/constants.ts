export const TOKENS_PER_MILLION = 1_000_000;
export const MONTHS_PER_YEAR = 12;
export const HYPOTHETICAL_COMMITMENT_DISCOUNT_PERCENT = 20;

export const VALID_TASK_TYPES = new Set([
  "chat",
  "classification_extraction",
  "summarization",
  "code_generation",
  "rag_qa",
  "agentic_multi_step",
]);

export const VALID_QUALITY_REQUIREMENTS = new Set([
  "must_stay_frontier",
  "good_enough",
  "cheapest_that_works",
]);
