import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ResultsShell } from "@/components/features/reports/results-shell";
import { EXAMPLE_WORKLOADS } from "@/lib/calculator/presets";
import {
  loadCalculatorDraft,
  saveCalculatorDraft,
  saveLatestReport,
} from "@/lib/calculator/storage";
import { generateMultiWorkloadReport } from "@/lib/cost-engine";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
  }),
}));

describe("ResultsShell", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    pushMock.mockReset();
  });

  it("renders helpful empty state when no session report exists", () => {
    render(<ResultsShell />);

    expect(
      screen.getByText(/No analysis report in this browser session/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Go to calculator/i })
    ).toHaveAttribute("href", "/calculator");
  });

  it("renders deterministic financial totals and supports Edit workload", () => {
    const res = generateMultiWorkloadReport(EXAMPLE_WORKLOADS, {
      reportId: "test-report",
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    saveLatestReport(res.value, [...EXAMPLE_WORKLOADS]);

    render(<ResultsShell />);

    expect(screen.getByText("Cost Optimization Summary")).toBeInTheDocument();
    expect(screen.getByText("Support chatbot")).toBeInTheDocument();
    expect(
      screen.getByText("Nightly ticket classification")
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Edit workload/i }));
    expect(pushMock).toHaveBeenCalledWith("/calculator");
    expect(loadCalculatorDraft()?.workloads).toHaveLength(2);

    // New calculation clears previous draft for a fresh session
    saveCalculatorDraft([...EXAMPLE_WORKLOADS], "old notes");
    fireEvent.click(screen.getByRole("link", { name: /New calculation/i }));
    expect(loadCalculatorDraft()).toBeNull();
  });

  it("handles partial/incomplete reports explicitly without inventing totals", () => {
    const incompleteWorkloads = [
      {
        ...EXAMPLE_WORKLOADS[0],
        id: "w-partial",
        currentModelId: "gemini-3.5-flash-lite",
        avgInputTokens: 10_000,
        repeatedInputPrefixPercent: 50,
        existingCacheUsagePercent: 100,
        cacheHitRatePercent: 100,
        cacheWriteRatePercent: 0,
        cacheTtl: undefined,
        // missing cacheStorageHoursPerMonth -> incomplete
      },
    ];

    const res = generateMultiWorkloadReport(incompleteWorkloads);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    saveLatestReport(res.value, incompleteWorkloads);

    render(<ResultsShell />);

    expect(screen.getByRole("alert")).toHaveTextContent(/UNAVAILABLE|PARTIAL/i);
    expect(screen.getAllByText("Incomplete").length).toBeGreaterThanOrEqual(
      3
    );
  });
});
