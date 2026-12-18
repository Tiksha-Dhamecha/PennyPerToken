import type { WorkloadProfile } from "@/types";

export * from "./assumptions";
export * from "./config";
export * from "./errors";
export * from "./extraction";
export * from "./groq-provider";
export * from "./normalization";
export * from "./prompts";
export * from "./provider";
export * from "./schema";

/**
 * Legacy Phase 1 contract preserved for backward compatibility.
 */
export interface WorkloadIntakeService {
  parseDescription(input: string): Promise<Partial<WorkloadProfile>>;
}
