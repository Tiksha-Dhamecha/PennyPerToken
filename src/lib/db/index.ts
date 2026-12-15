import type { CostReport } from "@/types";

/**
 * Contract for report persistence and retrieval (Phase 3+).
 */
export interface ReportRepository {
  getReportById(id: string): Promise<CostReport | null>;
  saveReport(report: CostReport): Promise<void>;
}
