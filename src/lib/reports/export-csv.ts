import type { MultiWorkloadCostReport } from "@/types";
import { PROVIDER_LABELS } from "./presentation";

/**
 * Escapes a single CSV cell per RFC 4180 and neutralizes spreadsheet formula
 * injection (=, +, -, @, tab, CR).
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) {
    return "";
  }
  const str = String(value);
  const needsFormulaGuard = /^[=+\-@\t\r]/.test(str);
  const safeStr = needsFormulaGuard ? `'${str}` : str;
  if (/[",\n\r]/.test(safeStr) || needsFormulaGuard) {
    return `"${safeStr.replace(/"/g, '""')}"`;
  }
  return safeStr;
}

const CSV_HEADERS = [
  "Workload Name",
  "Status",
  "Pricing Date",
  "Current Provider",
  "Current Model",
  "Monthly Requests",
  "Baseline Monthly Cost (USD)",
  "Optimized Monthly Cost (USD)",
  "Estimated Monthly Savings (USD)",
  "Estimated Annual Savings (USD)",
  "Reduction (%)",
  "Recommended Provider",
  "Recommended Model",
  "Applied Strategies",
  "Evidence Status",
];

/**
 * Builds a formula-injection-safe CSV export of workload-level financial results.
 */
export function buildReportCsvExport(report: MultiWorkloadCostReport): string {
  const rows: string[] = [CSV_HEADERS.map(escapeCsvCell).join(",")];

  for (const w of report.workloadReports) {
    const firstTrace = w.baseline.traces[0];
    const rec = w.primaryRecommendation;

    const currentProvider = firstTrace
      ? PROVIDER_LABELS[firstTrace.provider] ?? firstTrace.provider
      : "Unavailable";
    const currentModel = firstTrace?.modelId ?? "Unavailable";
    const monthlyRequests = firstTrace
      ? w.baseline.traces.reduce((acc, t) => acc + t.tokens.monthlyRequests, 0)
      : "";

    const baselineCost =
      w.baseline.currentMonthlyCostUsd !== null
        ? w.baseline.currentMonthlyCostUsd.toFixed(4)
        : "";
    const optimizedCost = rec
      ? rec.optimizedMonthlyCostUsd.toFixed(4)
      : baselineCost;
    const monthlySavings = rec ? rec.monthlySavingsUsd.toFixed(4) : "0.0000";
    const annualSavings = rec ? rec.annualizedSavingsUsd.toFixed(4) : "0.0000";
    const reductionPct = rec ? rec.savingsPercent.toFixed(2) : "0.00";
    const recProvider = rec
      ? PROVIDER_LABELS[rec.targetProvider] ?? rec.targetProvider
      : currentProvider;
    const recModel = rec ? rec.targetDisplayName : currentModel;
    const strategies = rec ? rec.strategiesUsed.join(" + ") : "No change";
    const evidence = rec ? rec.evidenceStatus : "";

    rows.push(
      [
        w.workloadName,
        w.status,
        report.reportPricingDate,
        currentProvider,
        currentModel,
        monthlyRequests,
        baselineCost,
        optimizedCost,
        monthlySavings,
        annualSavings,
        reductionPct,
        recProvider,
        recModel,
        strategies,
        evidence,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }

  return rows.join("\r\n");
}
