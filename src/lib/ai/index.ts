import type { WorkloadProfile } from "@/types";

/**
 * Contract for AI-assisted workload intake and parsing services (Phase 3+).
 */
export interface WorkloadIntakeService {
  parseDescription(input: string): Promise<Partial<WorkloadProfile>>;
}
