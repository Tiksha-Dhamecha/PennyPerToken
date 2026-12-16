import type { ModelRecord } from "@/types";

/**
 * Resolves a model ID, exact API model ID, or known alias (case-insensitive)
 * to its canonical ModelRecord, or null if not found.
 */
export function resolveModelAliasFromList(
  query: string,
  models: readonly ModelRecord[]
): ModelRecord | null {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return null;
  }

  for (const model of models) {
    if (
      model.id.toLowerCase() === normalized ||
      model.apiModelId.toLowerCase() === normalized
    ) {
      return model;
    }

    for (const alias of model.aliases) {
      if (alias.toLowerCase() === normalized) {
        return model;
      }
    }
  }

  return null;
}
