import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ResultsShell } from "@/components/features/reports/results-shell";
import { generateMultiWorkloadReport } from "@/lib/cost-engine";
import { saveLatestReport } from "@/lib/calculator/storage";
import type { CostEngineWorkloadInput } from "@/types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/results",
}));

const SAMPLE_WORKLOAD: CostEngineWorkloadInput = {
  id: "w-phase-4c",
  name: "Customer Support Assistant",
  taskType: "chat",
  currentModelId: "gpt-6.2-sol",
  monthlyRequests: 100_000,
  avgInputTokens: 1_500,
  avgOutputTokens: 500,
  qualityRequirement: "good_enough",
  reportPricingDate: "2026-12-16",
  repeatedInputPrefixPercent: 40,
  cacheHitRatePercent: 80,
  cacheWriteRatePercent: 20,
  cacheTtl: "30m",
  batchEligibleRequestPercent: 50,
  acknowledgeConstantTokens: true,
};

describe("Phase 4C Results Dashboard Components", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
  });

  it("renders corrupted session recovery view when sessionStorage JSON is malformed", () => {
    window.sessionStorage.setItem(
      "pennypertoken:latest-report:v1",
      "{not-valid-json"
    );

    render(<ResultsShell />);
    expect(
      screen.getByText(/Stored report could not be read/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Return to calculator/i })
    ).toBeInTheDocument();
  });

  it("renders full dashboard sections and toggles explainability accordions", () => {
    const result = generateMultiWorkloadReport([SAMPLE_WORKLOAD], {
      includeHypotheticalCommitmentDiscount: false,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    saveLatestReport(result.value, [SAMPLE_WORKLOAD]);

    render(<ResultsShell />);

    expect(
      screen.getByRole("heading", { name: /Cost Optimization Summary/i })
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(/Current monthly spend/i).length
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Estimated annual savings/i)).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: /Savings contribution waterfall/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", {
        name: /Hypothetical commitment discount simulation/i,
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: /Social sharing card preview/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Download JSON/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Download CSV/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Copy summary/i })
    ).toBeInTheDocument();

    // Expand Scenario Comparison
    const compareBtn = screen.getByRole("button", {
      name: /Compare optimization scenarios/i,
    });
    fireEvent.click(compareBtn);
    expect(compareBtn).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/Engine ranking/i)).toBeInTheDocument();

    // Expand Calculation Details
    const calcBtn = screen.getByRole("button", {
      name: /How we calculated this/i,
    });
    fireEvent.click(calcBtn);
    expect(calcBtn).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByText(/Baseline calculation traces/i)
    ).toBeInTheDocument();

    // Expand Pricing and Sources
    const sourcesBtn = screen.getByRole("button", {
      name: /Pricing and sources/i,
    });
    fireEvent.click(sourcesBtn);
    expect(sourcesBtn).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByRole("link", { name: /Read full pricing methodology/i })
    ).toBeInTheDocument();
  });

  it("handles zero-savings frontier workloads honestly without fake savings", () => {
    const frontierWorkload: CostEngineWorkloadInput = {
      ...SAMPLE_WORKLOAD,
      id: "w-frontier",
      name: "Strict Frontier Job",
      currentModelId: "gpt-6-luna",
      qualityRequirement: "must_stay_frontier",
      repeatedInputPrefixPercent: 0,
      batchEligibleRequestPercent: 0,
      easyRequestPercent: 0,
    };

    const result = generateMultiWorkloadReport([frontierWorkload], {
      includeHypotheticalCommitmentDiscount: false,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    saveLatestReport(result.value, [frontierWorkload]);

    render(<ResultsShell />);
    expect(screen.getByText("Strict Frontier Job")).toBeInTheDocument();
    expect(
      screen.getAllByText(/No additional savings/i).length
    ).toBeGreaterThanOrEqual(1);
  });
});
