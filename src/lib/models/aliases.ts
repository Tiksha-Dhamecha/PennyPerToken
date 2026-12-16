import type { ModelRecord } from "@/types";

export interface CatalogueValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Validates that canonical model IDs, API model IDs, and aliases have no
 * duplicates or cross-model collisions.
 */
export function validateCatalogueIntegrity(
  models: readonly ModelRecord[]
): CatalogueValidationResult {
  const errors: string[] = [];
  const seenIds = new Set<string>();
  const aliasToModelId = new Map<string, string>();

  for (const model of models) {
    const idKey = model.id.trim().toLowerCase();
    if (!idKey) {
      errors.push(`Model "${model.displayName}" has an empty id.`);
      continue;
    }
    if (seenIds.has(idKey)) {
      errors.push(`Duplicate canonical model id "${model.id}".`);
    }
    seenIds.add(idKey);

    const keys = [model.id, model.apiModelId, ...model.aliases];
    for (const rawKey of keys) {
      const normalized = rawKey.trim().toLowerCase();
      if (!normalized) {
        continue;
      }
      const existing = aliasToModelId.get(normalized);
      if (existing && existing !== model.id) {
        errors.push(
          `Alias/identifier collision on "${rawKey}" between "${existing}" and "${model.id}".`
        );
      } else {
        aliasToModelId.set(normalized, model.id);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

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
