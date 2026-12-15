import type { ModelSpecification } from "@/types";

/**
 * Contract for the LLM model catalogue service (Phase 2).
 */
export interface ModelCatalogue {
  listModels(): Promise<ModelSpecification[]>;
  getModelById(id: string): Promise<ModelSpecification | null>;
}
