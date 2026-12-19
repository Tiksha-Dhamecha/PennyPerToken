import type { MultiWorkloadCostReport } from "@/types";
import { selectCommitmentSimulation } from "./selectors";

export function getReportExportFilename(
  report: MultiWorkloadCostReport,
  extension: "json" | "csv" | "png"
): string {
  const safeDate = (report.reportPricingDate || "snapshot").replace(
    /[^0-9-]/g,
    ""
  );
  return `pennypertoken-report-${safeDate}.${extension}`;
}

/**
 * Produces a deterministic, structured JSON export of the financial report
 * and pricing snapshot (excludes raw AI prompts, keys, and credentials).
 */
export function buildReportJsonExport(report: MultiWorkloadCostReport): string {
  const commitment = selectCommitmentSimulation(report);
  const payload = {
    schemaVersion: "1.0",
    exportedBy: "PennyPerToken",
    disclaimer:
      "Estimated savings calculated using verified provider pricing snapshots. Validate recommendations on representative workloads prior to migration.",
    reportId: report.reportId,
    generatedAt: report.generatedAt,
    reportPricingDate: report.reportPricingDate,
    completenessStatus: report.completenessStatus,
    totals: report.totals,
    incompleteOrUnavailableWorkloads: report.incompleteOrUnavailableWorkloads,
    workloads: report.workloadReports.map((w) => ({
      workloadId: w.workloadId,
      workloadName: w.workloadName,
      status: w.status,
      baseline: w.baseline,
      primaryRecommendation: w.primaryRecommendation,
      rankedScenarioCount: w.rankedScenarios.length,
      conditionalOrUnavailableCount: w.conditionalOrUnavailableScenarios.length,
      noQualifyingSavingsReason: w.noQualifyingSavingsReason,
    })),
    hypotheticalCommitmentSimulation: commitment,
  };

  return JSON.stringify(payload, null, 2);
}
