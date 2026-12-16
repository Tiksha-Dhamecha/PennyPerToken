import type { ModelSpecification } from "@/types";
import {
  getAllModels,
  getModelById as getCatalogueModelById,
  toLegacyModelSpecification,
} from "./catalogue";

export * from "./aliases";
export * from "./catalogue";
export * from "./pricing";
export * from "./quality-tiers";

/**
 * Contract for the LLM model catalogue service (Phase 1 compatibility).
 */
export interface ModelCatalogue {
  listModels(): Promise<ModelSpecification[]>;
  getModelById(id: string): Promise<ModelSpecification | null>;
}

/**
 * Default Phase 1-compatible catalogue adapter backed by the Phase 2 static catalogue.
 */
export const defaultModelCatalogue: ModelCatalogue = {
  async listModels(): Promise<ModelSpecification[]> {
    return getAllModels()
      .map((model) => toLegacyModelSpecification(model))
      .filter((spec): spec is ModelSpecification => spec !== null);
  },
  async getModelById(id: string): Promise<ModelSpecification | null> {
    const model = getCatalogueModelById(id);
    return model ? toLegacyModelSpecification(model) : null;
  },
};
