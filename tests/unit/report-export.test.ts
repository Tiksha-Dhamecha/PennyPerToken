import { describe, expect, it } from "vitest";
import { generateMultiWorkloadReport } from "@/lib/cost-engine";
import { buildReportCsvExport, escapeCsvCell } from "@/lib/reports/export-csv";
import {
  buildReportJsonExport,
  getReportExportFilename,
} from "@/lib/reports/export-json";
import { buildShareCardData, renderShareCardSvg } from "@/lib/reports/share-card";
import type { CostEngineWorkloadInput } from "@/types";

function makeSampleReport(workloadName = "Confidential Internal Bot") {
  const workloads: CostEngineWorkloadInput[] = [
    {
      id: "w-1",
      name: workloadName,
      taskType: "chat",
      currentModelId: "gpt-6.2-sol",
      monthlyRequests: 100_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 500,
      qualityRequirement: "good_enough",
      reportPricingDate: "2026-12-16",
      acknowledgeConstantTokens: true,
    },
  ];
  const result = generateMultiWorkloadReport(workloads, {
    includeHypotheticalCommitmentDiscount: false,
  });
  if (!result.ok) {
    throw new Error(result.error.message);
  }
  return result.value;
}

describe("report export utilities", () => {
  it("neutralizes spreadsheet formula injection in CSV cells", () => {
    expect(escapeCsvCell("=CMD|'/C calc'!A0")).toBe("\"'=CMD|'/C calc'!A0\"");
    expect(escapeCsvCell("+SUM(A1:A2)")).toBe("\"'+SUM(A1:A2)\"");
    expect(escapeCsvCell("-100")).toBe("\"'-100\"");
    expect(escapeCsvCell("@import")).toBe("\"'@import\"");
    expect(escapeCsvCell('Hello, "World"')).toBe('"Hello, ""World"""');
    expect(escapeCsvCell("Normal")).toBe("Normal");
    expect(escapeCsvCell(null)).toBe("");
  });

  it("exports valid CSV with sanitized workload names", () => {
    const report = makeSampleReport("=EVIL_NAME");
    const csv = buildReportCsvExport(report);
    const lines = csv.split("\r\n");

    expect(lines.length).toBe(2);
    expect(lines[0]).toContain("Workload Name");
    expect(lines[0]).toContain("Baseline Monthly Cost (USD)");
    expect(lines[1]).toContain("\"'=EVIL_NAME\"");
  });

  it("exports structured JSON with schema version and sanitized filenames", () => {
    const report = makeSampleReport("Support Bot");
    const jsonStr = buildReportJsonExport(report);
    const parsed = JSON.parse(jsonStr);

    expect(parsed.schemaVersion).toBe("1.0");
    expect(parsed.exportedBy).toBe("PennyPerToken");
    expect(parsed.reportPricingDate).toBe("2026-12-16");
    expect(parsed.workloads).toHaveLength(1);
    expect(parsed.hypotheticalCommitmentSimulation).not.toBeNull();

    expect(getReportExportFilename(report, "json")).toBe(
      "pennypertoken-report-2026-12-16.json"
    );
    expect(getReportExportFilename(report, "csv")).toBe(
      "pennypertoken-report-2026-12-16.csv"
    );
    expect(getReportExportFilename(report, "png")).toBe(
      "pennypertoken-report-2026-12-16.png"
    );
  });

  it("builds non-sensitive 1200x630 share card SVG and scales large figures", () => {
    const report = makeSampleReport("Secret Banking Copilot");
    const data = buildShareCardData(report);

    expect(data.brandName).toBe("PennyPerToken");
    expect(data.pricingDate).toBe("2026-12-16");
    expect(data.subtitle).not.toContain("Secret Banking Copilot");
    expect(data.subtitle).not.toContain("gpt-6.2-sol");

    const svg = renderShareCardSvg(data);
    expect(svg).toContain('width="1200"');
    expect(svg).toContain('height="630"');
    expect(svg).toContain("ESTIMATED SAVINGS");
    expect(svg).not.toContain("Secret Banking Copilot");
    // Two-column non-overlapping footer: left subtitle at x=80, right tagline/URL at x=1120
    expect(svg).toContain('x="80" y="544"');
    expect(svg).toContain('x="1120" y="544" text-anchor="end"');
    expect(svg).toContain('x="1120" y="570" text-anchor="end"');
    expect(svg).toContain("1 LLM workload · Official pricing (2026-12-16)");

    const bigSvg = renderShareCardSvg({
      ...data,
      workloadCount: 12,
      subtitle: "12 LLM workloads · Official pricing (2026-12-16)",
      estimatedAnnualSavingsLabel: "$123,456,789",
    });
    expect(bigSvg).toContain('font-size="104"');
    expect(bigSvg).toContain("12 LLM workloads · Official pricing (2026-12-16)");

    const hugeSvg = renderShareCardSvg({
      ...data,
      estimatedAnnualSavingsLabel: "$123,456,789,012",
    });
    expect(hugeSvg).toContain('font-size="70"');
  });
});
