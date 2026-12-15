/**
 * Validation schemas for workload inputs and API payloads.
 * Schema definitions will be added alongside interactive forms in Phase 2.
 */
export type ValidationResult<T> =
  | { success: true; data: T }
  | { success: false; errors: Record<string, string> };
